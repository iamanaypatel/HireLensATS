import { NextRequest, NextResponse } from "next/server";
import {
  ALLOWED_RESUME_MIME_TYPES,
  formatBytes,
  getResumeExtension,
  MIN_TEXT_LAYER_CHARS,
  sanitizeFileName,
} from "@/types/resume";
import {
  MAX_GUEST_FILE_SIZE_BYTES,
  MAX_GUEST_JD_CHARS,
  MAX_GUEST_SCANS,
  type GuestAnalyzeResult,
} from "@/types/guest";
import {
  attachGuestCookie,
  checkGuestQuota,
  recordGuestScan,
} from "@/lib/security/guest-quota";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { extractTextFromResumeBytes } from "@/lib/parsing/extract-text";
import {
  parseResumeTextWithGemini,
  parseScannedPdfWithGemini,
} from "@/lib/parsing/gemini-parser";
import {
  buildResumeEmbeddingText,
  generateEmbedding,
} from "@/lib/scoring/embeddings";
import { scoreResumeHybrid } from "@/lib/scoring/engine";
import { generateGuestTeaserRewrites } from "@/lib/studio/guest-preview";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_RESUME_MIME_TYPES);

function errorWithCookie(
  body: Record<string, unknown>,
  status: number,
  guestToken: string,
  used: number
): NextResponse {
  const res = NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  attachGuestCookie(res, guestToken, used);
  return res;
}

export async function POST(req: NextRequest) {
  // 1. Check guest quota FIRST (token hash OR salted IP hash) before reading bytes.
  const quota = await checkGuestQuota(req);

  const rl = checkRateLimit("guest_analyze", quota.ipHash, 10);
  if (!rl.allowed) {
    const res = rateLimitExceededResponse(rl, "guest resume scans");
    attachGuestCookie(res, quota.guestToken, quota.used);
    return res;
  }

  if (!quota.allowed) {
    return errorWithCookie(
      {
        error: "guest_limit_reached",
        message:
          "You've used your 2 free guest scans. Sign up free to continue.",
        max_scans: MAX_GUEST_SCANS,
        used: quota.used,
        remaining: 0,
      },
      429,
      quota.guestToken,
      quota.used
    );
  }

  // 2. Reject oversized request payloads early (keeps under Vercel Hobby 4.5 MB limit).
  const contentLength = Number.parseInt(
    req.headers.get("content-length") ?? "0",
    10
  );
  if (Number.isFinite(contentLength) && contentLength > 4.4 * 1024 * 1024) {
    return errorWithCookie(
      {
        error: "file_too_large",
        message: `File exceeds the ${formatBytes(MAX_GUEST_FILE_SIZE_BYTES)} guest upload limit. Compress your PDF or sign up for larger files.`,
      },
      413,
      quota.guestToken,
      quota.used
    );
  }

  // 3. Parse FormData strictly in memory (never written to disk or Supabase Storage).
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return errorWithCookie(
      {
        error: "invalid_form_data",
        message: "Could not read upload form data. Please attach a PDF or DOCX file.",
      },
      400,
      quota.guestToken,
      quota.used
    );
  }

  const rawFile = formData.get("file");
  if (!(rawFile instanceof File)) {
    return errorWithCookie(
      {
        error: "missing_file",
        message: "Please upload a .pdf or .docx resume file.",
      },
      400,
      quota.guestToken,
      quota.used
    );
  }

  const ext = getResumeExtension(rawFile.name);
  if (!ext) {
    return errorWithCookie(
      {
        error: "unsupported_file_type",
        message: "Only .pdf and .docx resumes are supported.",
      },
      400,
      quota.guestToken,
      quota.used
    );
  }

  // Guard against explicitly spoofed/wrong MIME types while allowing blank browser MIME.
  const declaredMime = rawFile.type.trim().toLowerCase();
  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    !ALLOWED_MIME_SET.has(declaredMime)
  ) {
    return errorWithCookie(
      {
        error: "unsupported_mime_type",
        message: "File content type does not match a valid PDF or DOCX document.",
      },
      400,
      quota.guestToken,
      quota.used
    );
  }

  if (rawFile.size <= 0) {
    return errorWithCookie(
      {
        error: "empty_file",
        message: "The uploaded file is empty (0 bytes).",
      },
      400,
      quota.guestToken,
      quota.used
    );
  }

  if (rawFile.size > MAX_GUEST_FILE_SIZE_BYTES) {
    return errorWithCookie(
      {
        error: "file_too_large",
        message: `File exceeds the ${formatBytes(MAX_GUEST_FILE_SIZE_BYTES)} limit (${formatBytes(rawFile.size)} uploaded).`,
      },
      413,
      quota.guestToken,
      quota.used
    );
  }

  const rawJd = formData.get("target_jd");
  const targetJd =
    typeof rawJd === "string"
      ? rawJd.trim().slice(0, MAX_GUEST_JD_CHARS)
      : "";
  const safeFileName = sanitizeFileName(rawFile.name);

  try {
    // 4. Extract text & parse structured JSON in memory.
    const bytes = new Uint8Array(await rawFile.arrayBuffer());
    const extracted = await extractTextFromResumeBytes(bytes, safeFileName);
    const extraWarnings: string[] = [];

    if (extracted.extractionError) {
      extraWarnings.push(
        `Text-layer extraction fell back to OCR: ${extracted.extractionError}`
      );
    }

    let rawText = extracted.text;
    let parsedResume;

    if (extracted.fileType === "pdf" && rawText.length < MIN_TEXT_LAYER_CHARS) {
      const ocr = await parseScannedPdfWithGemini(bytes, extraWarnings);
      rawText = ocr.rawText;
      parsedResume = ocr.parsed;
    } else {
      if (rawText.length < 20) {
        return errorWithCookie(
          {
            error: "unreadable_document",
            message:
              "We couldn't extract readable text from this file. Please try a text-based PDF or DOCX (this did not use a free scan).",
          },
          400,
          quota.guestToken,
          quota.used
        );
      }
      const parsedOut = await parseResumeTextWithGemini(rawText, extraWarnings);
      rawText = parsedOut.rawText;
      parsedResume = parsedOut.parsed;
    }

    // 5. Optional semantic embeddings when a target JD is supplied (non-fatal fallback).
    let resumeEmbedding: number[] | null = null;
    let targetEmbedding: number[] | null = null;

    if (targetJd.length > 0) {
      try {
        const resumeEmbedText = buildResumeEmbeddingText(parsedResume, rawText);
        [resumeEmbedding, targetEmbedding] = await Promise.all([
          generateEmbedding(resumeEmbedText),
          generateEmbedding(targetJd),
        ]);
      } catch {
        // Proceed smoothly with deterministic + semantic rubric scoring.
      }
    }

    // 6. Hybrid ATS scoring (reusing exact Phase 3 engine with anti-injection delimiters).
    const scoreOutput = await scoreResumeHybrid({
      parsedResume,
      rawText,
      job: null,
      customJdText: targetJd || null,
      resumeEmbedding,
      targetEmbedding,
    });

    // 7. Generate 1–2 XYZ-formula teaser bullet rewrites (non-fatal).
    const sampleRewritePreview = await generateGuestTeaserRewrites({
      parsedResume,
      missingSkills: scoreOutput.missing_skills,
    });

    // 8. Record scan ONLY after complete success (failed/corrupt files never burn quota).
    await recordGuestScan(quota.guestToken, quota.ipHash);
    const updatedUsed = quota.used + 1;
    const updatedRemaining = Math.max(0, MAX_GUEST_SCANS - updatedUsed);

    const result: GuestAnalyzeResult = {
      file_name: safeFileName,
      mode: targetJd.length > 0 ? "JD Match Analysis" : "General ATS Audit",
      overall_ats_score: scoreOutput.overall_ats_score,
      deterministic_score: scoreOutput.deterministic_score,
      semantic_score: scoreOutput.semantic_score,
      skills_score: scoreOutput.skills_score,
      experience_score: scoreOutput.experience_score,
      projects_score: scoreOutput.projects_score,
      education_score: scoreOutput.education_score,
      formatting_score: scoreOutput.formatting_score,
      matched_skills: scoreOutput.matched_skills,
      missing_skills: scoreOutput.missing_skills,
      strengths: scoreOutput.strengths,
      red_flags: scoreOutput.red_flags,
      ai_summary: scoreOutput.ai_summary,
      formatting_warnings: parsedResume.formatting_warnings,
      sample_rewrite_preview: sampleRewritePreview,
      analyzed_at: new Date().toISOString(),
    };

    const response = NextResponse.json(
      {
        quota: {
          max_scans: MAX_GUEST_SCANS,
          used: updatedUsed,
          remaining: updatedRemaining,
        },
        result,
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
    attachGuestCookie(response, quota.guestToken, updatedUsed);
    return response;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to analyze your resume. Please try another file.";

    // Map corrupt DOCX/ZIP errors cleanly to 400 so user understands & keeps quota.
    const isCorruptDoc =
      /end of central directory|corrupt|invalid zip|password|encrypted|not a valid/i.test(
        message
      );

    return errorWithCookie(
      {
        error: isCorruptDoc ? "corrupt_document" : "analysis_failed",
        message: isCorruptDoc
          ? "This file appears corrupt, encrypted, or unreadable. No free scan was used — please try a standard PDF or DOCX."
          : `${message} (No free scan was used.)`,
      },
      isCorruptDoc ? 400 : 500,
      quota.guestToken,
      quota.used
    );
  }
}
