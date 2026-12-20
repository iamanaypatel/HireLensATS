import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export const runtime = "nodejs";

const UuidSchema = z.string().uuid("Invalid resume ID.");

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const validatedId = UuidSchema.safeParse(id);
  if (!validatedId.success) {
    return NextResponse.json({ error: "Invalid resume ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // Fetch metadata without embedding vector; RLS enforces owner or job-owner access.
  const { data: resume, error: resumeError } = await supabase
    .from("resumes")
    .select(
      "id, owner_id, job_id, batch_id, file_name, file_path, file_size_bytes, file_hash_sha256, raw_text, parsed_json, processing_status, error_message, created_at, updated_at"
    )
    .eq("id", validatedId.data)
    .maybeSingle();

  if (resumeError) {
    return NextResponse.json(
      { error: "Failed to load resume record." },
      { status: 500 }
    );
  }

  if (!resume) {
    return NextResponse.json(
      { error: "Resume not found or access denied." },
      { status: 404 }
    );
  }

  // Load latest analysis_report for this resume (if scored).
  const { data: report } = await supabase
    .from("analysis_reports")
    .select("*")
    .eq("resume_id", resume.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let signedUrl: string | null = null;
  try {
    const admin = createAdminClient();
    const { data: signedData } = await admin.storage
      .from("resumes")
      .createSignedUrl(resume.file_path, 3600);
    signedUrl = signedData?.signedUrl ?? null;
  } catch {
    // Fall back to caller-scoped signed URL if admin key is unavailable.
    const { data: signedData } = await supabase.storage
      .from("resumes")
      .createSignedUrl(resume.file_path, 3600);
    signedUrl = signedData?.signedUrl ?? null;
  }

  return NextResponse.json(
    {
      resume,
      report: report ?? null,
      signedUrl,
    },
    { status: 200 }
  );
}
