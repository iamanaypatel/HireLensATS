import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AnalysisReport } from "@/types/database";

export interface AuthorizedReportBundle {
  userId: string;
  report: AnalysisReport;
  resume: {
    id: string;
    owner_id: string;
    file_name: string;
    parsed_json: unknown;
    created_at: string;
  };
  job: {
    id: string;
    title: string;
    description: string;
    must_have_skills: string[];
  } | null;
}

export async function loadAuthorizedReport(
  reportId: string,
  options?: { requireResumeOwner?: boolean }
): Promise<
  | { ok: true; data: AuthorizedReportBundle }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  const { data: report, error: reportError } = await supabase
    .from("analysis_reports")
    .select("*")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError) {
    return { ok: false, status: 500, error: "Failed to load report." };
  }

  if (!report) {
    return {
      ok: false,
      status: 404,
      error: "Report not found or access denied.",
    };
  }

  const { data: resume, error: resumeError } = await supabase
    .from("resumes")
    .select("id, owner_id, file_name, parsed_json, created_at")
    .eq("id", report.resume_id)
    .maybeSingle();

  if (resumeError || !resume) {
    return {
      ok: false,
      status: 404,
      error: "Linked resume not found or access denied.",
    };
  }

  if (options?.requireResumeOwner && resume.owner_id !== user.id) {
    return { ok: false, status: 403, error: "Forbidden." };
  }

  let job: AuthorizedReportBundle["job"] = null;
  if (report.job_id) {
    const { data: jobRow } = await supabase
      .from("jobs")
      .select("id, title, description, must_have_skills")
      .eq("id", report.job_id)
      .maybeSingle();
    if (jobRow) {
      job = jobRow;
    }
  }

  return {
    ok: true,
    data: {
      userId: user.id,
      report,
      resume,
      job,
    },
  };
}
