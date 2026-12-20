import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  RATE_LIMITS,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  MIN_TEXT_LAYER_CHARS,
  getResumeExtension,
  type ParsedResume,
} from "@/types/resume";
import { extractTextFromResumeBytes } from "@/lib/parsing/extract-text";
import {
  parseResumeTextWithGemini,
  parseScannedPdfWithGemini,
} from "@/lib/parsing/gemini-parser";
import type { ProcessingStatus } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const ParseRequestSchema = z.object({
  resumeId: z.string().uuid("Invalid resumeId UUID."),
});

interface BatchSummary {
  id: string;
  total_files: number;
  processed_files: number;
  failed_files: number;
  status: ProcessingStatus;
}

async function syncBatchProgress(
  admin: ReturnType<typeof createAdminClient>,
  batchId: string
): Promise<BatchSummary | null> {
  const { data: rows, error } = await admin
    .from("resumes")
    .select("processing_status")
    .eq("batch_id", batchId);

  if (error || !rows) {
    return null;
  }

  let completedCount = 0;
  let failedCount = 0;
  let activeCount = 0;

  for (const row of rows) {
    if (row.processing_status === "completed") completedCount += 1;
    else if (row.processing_status === "failed") failedCount += 1;
    else activeCount += 1;
  }

  const totalFiles = rows.length;
  const nextStatus: ProcessingStatus =
    activeCount > 0
      ? "parsing"
      : totalFiles > 0 && failedCount === totalFiles
        ? "failed"
        : "completed";

  const { data: updated } = await admin
    .from("batch_uploads")
    .update({
      processed_files: completedCount,
      failed_files: failedCount,
      status: nextStatus,
    })
    .eq("id", batchId)
    .select("id, total_files, processed_files, failed_files, status")
    .maybeSingle();

  return updated ?? null;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsedBody = ParseRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { resumeId } = parsedBody.data;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rate = checkRateLimit("resumes_parse", user.id, RATE_LIMITS.parsePerMinute);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "resume parsing");
  }

  // Verify access through the caller's RLS-scoped Supabase client first.
  const { data: resume, error: resumeError } = await supabase
    .from("resumes")
    .select(
      "id, owner_id, job_id, batch_id, file_name, file_path, file_size_bytes, processing_status"
    )
    .eq("id", resumeId)
    .maybeSingle();

  if (resumeError) {
    return NextResponse.json(
      { error: "Unable to verify resume record." },
      { status: 500 }
    );
  }

  if (!resume) {
    return NextResponse.json(
      { error: "Resume not found or access denied." },
      { status: 404 }
    );
  }

  let isAuthorized = resume.owner_id === user.id;
  if (!isAuthorized && resume.job_id) {
    const { data: job } = await supabase
      .from("jobs")
      .select("recruiter_id")
      .eq("id", resume.job_id)
      .maybeSingle();
    isAuthorized = job?.recruiter_id === user.id;
  }

  if (!isAuthorized) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const ext = getResumeExtension(resume.file_name);
  if (!ext) {
    return NextResponse.json(
      { error: "Unsupported file format. Only .pdf and .docx are supported." },
      { status: 400 }
    );
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured on the server. Add it to .env.local or Vercel environment variables.",
      },
      { status: 503 }
    );
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Supabase service-role credentials are missing.",
      },
      { status: 503 }
    );
  }

  // Mark resume as parsing before downloading bytes.
  await admin
    .from("resumes")
    .update({
      processing_status: "parsing",
      error_message: null,
    })
    .eq("id", resume.id);

  if (resume.batch_id) {
    await admin
      .from("batch_uploads")
      .update({ status: "parsing" })
      .eq("id", resume.batch_id);
  }

  try {
    if (resume.file_size_bytes > MAX_RESUME_FILE_SIZE_BYTES) {
      throw new Error("Resume exceeds the 5 MB maximum file size limit.");
    }

    const { data: blob, error: downloadError } = await admin.storage
      .from("resumes")
      .download(resume.file_path);

    if (downloadError || !blob) {
      throw new Error(
        downloadError?.message || "Failed to download resume from storage."
      );
    }

    const arrayBuffer = await blob.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error("Uploaded resume file is empty (0 bytes).");
    }
    if (arrayBuffer.byteLength > MAX_RESUME_FILE_SIZE_BYTES + 1024) {
      throw new Error("Downloaded resume exceeds the 5 MB size limit.");
    }

    const bytes = new Uint8Array(arrayBuffer);
    const extracted = await extractTextFromResumeBytes(bytes, resume.file_name);

    let rawText: string;
    let parsed: ParsedResume;

    if (
      extracted.fileType === "pdf" &&
      extracted.text.length < MIN_TEXT_LAYER_CHARS
    ) {
      const extraWarnings: string[] = [];
      if (extracted.extractionError) {
        extraWarnings.push(
          "PDF text-layer reader encountered an issue; used Gemini OCR fallback."
        );
      }
      const ocrResult = await parseScannedPdfWithGemini(bytes, extraWarnings);
      rawText = ocrResult.rawText;
      parsed = ocrResult.parsed;
    } else if (extracted.fileType === "docx" && extracted.text.length === 0) {
      throw new Error(
        "No readable text was found in this DOCX file. It may be corrupted or contain only embedded images."
      );
    } else {
      const textResult = await parseResumeTextWithGemini(extracted.text);
      rawText = textResult.rawText;
      parsed = textResult.parsed;
    }

    const { error: updateError } = await admin
      .from("resumes")
      .update({
        raw_text: rawText,
        parsed_json: parsed,
        processing_status: "completed",
        error_message: null,
      })
      .eq("id", resume.id);

    if (updateError) {
      throw new Error(
        `Failed to save parsed resume: ${updateError.message}`
      );
    }

    const batch = resume.batch_id
      ? await syncBatchProgress(admin, resume.batch_id)
      : null;

    return NextResponse.json(
      {
        resumeId: resume.id,
        status: "completed",
        parsed,
        batch,
      },
      { status: 200 }
    );
  } catch (err) {
    const safeMessage =
      err instanceof Error
        ? err.message.slice(0, 500)
        : "Unexpected error while parsing resume.";

    await admin
      .from("resumes")
      .update({
        processing_status: "failed",
        error_message: safeMessage,
      })
      .eq("id", resume.id);

    const batch = resume.batch_id
      ? await syncBatchProgress(admin, resume.batch_id)
      : null;

    return NextResponse.json(
      {
        resumeId: resume.id,
        status: "failed",
        error: safeMessage,
        batch,
      },
      { status: 500 }
    );
  }
}
