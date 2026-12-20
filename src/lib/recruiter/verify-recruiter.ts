import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { PipelineStage } from "@/types/database";

export type RecruiterAuthResult =
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; userId: string }
  | { ok: false; status: number; error: string };

export async function requireRecruiterApi(): Promise<RecruiterAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role =
    profile?.role ??
    (user.user_metadata?.role === "recruiter" ? "recruiter" : "candidate");

  if (role !== "recruiter") {
    return { ok: false, status: 403, error: "Recruiter role required." };
  }

  return { ok: true, supabase, userId: user.id };
}

export async function verifyRecruiterOwnsJob(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  jobId: string
): Promise<
  | { ok: true; jobId: string }
  | { ok: false; status: number; error: string }
> {
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, recruiter_id")
    .eq("id", jobId)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: "Failed to verify job ownership." };
  }
  if (!job) {
    return { ok: false, status: 404, error: "Job not found or access denied." };
  }
  if (job.recruiter_id !== userId) {
    return { ok: false, status: 403, error: "Forbidden." };
  }
  return { ok: true, jobId: job.id };
}

export async function verifyRecruiterOwnsReport(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  reportId: string
): Promise<
  | {
      ok: true;
      report: { id: string; job_id: string | null; stage: PipelineStage };
    }
  | { ok: false; status: number; error: string }
> {
  const { data: report, error } = await supabase
    .from("analysis_reports")
    .select("id, job_id, resume_id, stage")
    .eq("id", reportId)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: "Failed to load report." };
  }
  if (!report) {
    return { ok: false, status: 404, error: "Report not found or access denied." };
  }

  if (report.job_id) {
    const jobCheck = await verifyRecruiterOwnsJob(supabase, userId, report.job_id);
    if (!jobCheck.ok) return jobCheck;
    return { ok: true, report };
  }

  // Fallback for reports attached to recruiter-owned resume with null job_id
  const { data: resume } = await supabase
    .from("resumes")
    .select("owner_id")
    .eq("id", report.resume_id)
    .maybeSingle();

  if (!resume || resume.owner_id !== userId) {
    return { ok: false, status: 403, error: "Forbidden." };
  }

  return { ok: true, report };
}
