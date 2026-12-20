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

export async function DELETE(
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

  // Verify ownership through RLS-scoped client first.
  const { data: resume, error: lookupError } = await supabase
    .from("resumes")
    .select("id, owner_id, job_id, file_path")
    .eq("id", validatedId.data)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json(
      { error: "Failed to verify resume record." },
      { status: 500 }
    );
  }

  if (!resume) {
    return NextResponse.json(
      { error: "Resume not found or access denied." },
      { status: 404 }
    );
  }

  let authorized = resume.owner_id === user.id;
  if (!authorized && resume.job_id) {
    const { data: parentJob } = await supabase
      .from("jobs")
      .select("recruiter_id")
      .eq("id", resume.job_id)
      .maybeSingle();
    authorized = parentJob?.recruiter_id === user.id;
  }

  if (!authorized) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  // Remove binary from private Storage (skip synthetic demo paths safely).
  let storageWarning: string | undefined;
  const isDemoSeedFile = resume.file_path.startsWith("demo/");

  if (!isDemoSeedFile) {
    try {
      const admin = createAdminClient();
      const { error: removeError } = await admin.storage
        .from("resumes")
        .remove([resume.file_path]);
      if (removeError) {
        storageWarning = removeError.message;
      }
    } catch {
      const { error: removeError } = await supabase.storage
        .from("resumes")
        .remove([resume.file_path]);
      if (removeError) {
        storageWarning = removeError.message;
      }
    }
  }

  // Delete DB row (cascades cleanly to analysis_reports & pipeline_events).
  const { error: deleteError } = await supabase
    .from("resumes")
    .delete()
    .eq("id", resume.id);

  if (deleteError) {
    return NextResponse.json(
      { error: `Failed to delete resume: ${deleteError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      deleted: true,
      resumeId: resume.id,
      storageWarning,
    },
    { status: 200 }
  );
}
