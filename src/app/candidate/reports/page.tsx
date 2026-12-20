import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import {
  parseCachedInterviewPrep,
  parseCachedRewrites,
} from "@/types/studio";
import {
  CandidateReportsClient,
  type CandidateReportHistoryItem,
} from "@/components/candidate/CandidateReportsClient";

export const metadata: Metadata = {
  title: "Past Reports",
};

export default async function CandidateReportsPage() {
  const user = await requireRoleProfile("candidate");
  const supabase = await createClient();

  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, file_name, processing_status")
    .eq("owner_id", user.id);

  const resumeList = resumes ?? [];
  const resumeMap = new Map(resumeList.map((r) => [r.id, r]));
  const resumeIds = resumeList.map((r) => r.id);

  const items: CandidateReportHistoryItem[] = [];

  if (resumeIds.length > 0) {
    const { data: reports } = await supabase
      .from("analysis_reports")
      .select(
        "id, resume_id, job_id, overall_ats_score, deterministic_score, semantic_score, missing_skills, bullet_rewrites, interview_questions, created_at"
      )
      .in("resume_id", resumeIds)
      .order("created_at", { ascending: false })
      .limit(100);

    const jobIds = Array.from(
      new Set(
        (reports ?? [])
          .map((r) => r.job_id)
          .filter((id): id is string => Boolean(id))
      )
    );
    const jobTitleMap = new Map<string, string>();
    if (jobIds.length > 0) {
      const { data: jobs } = await supabase
        .from("jobs")
        .select("id, title")
        .in("id", jobIds);
      for (const j of jobs ?? []) {
        jobTitleMap.set(j.id, j.title);
      }
    }

    for (const r of reports ?? []) {
      const linkedResume = resumeMap.get(r.resume_id);
      if (!linkedResume) continue;
      const isJdMatch =
        Boolean(r.job_id) || (r.missing_skills?.length ?? 0) > 0;
      items.push({
        id: r.id,
        resume_id: r.resume_id,
        file_name: linkedResume.file_name,
        overall_ats_score: r.overall_ats_score,
        deterministic_score: r.deterministic_score,
        semantic_score: r.semantic_score,
        audit_type: isJdMatch ? "JD Match" : "General Audit",
        job_title: r.job_id ? (jobTitleMap.get(r.job_id) ?? null) : null,
        status: linkedResume.processing_status,
        has_rewrites: Boolean(parseCachedRewrites(r.bullet_rewrites)),
        has_interview_prep: Boolean(
          parseCachedInterviewPrep(r.interview_questions)
        ),
        created_at: r.created_at,
      });
    }
  }

  return <CandidateReportsClient reports={items} />;
}
