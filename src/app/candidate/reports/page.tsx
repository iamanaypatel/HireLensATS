import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { CandidateReportsClient } from "@/components/candidate/CandidateReportsClient";

export const metadata: Metadata = {
  title: "Past Reports",
};

export default async function CandidateReportsPage() {
  const user = await requireRoleProfile("candidate");
  const supabase = await createClient();

  const { data: resumes } = await supabase
    .from("resumes")
    .select(
      "id, file_name, file_size_bytes, processing_status, error_message, parsed_json, created_at"
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const resumeList = resumes ?? [];
  const scoreMap = new Map<string, number>();

  if (resumeList.length > 0) {
    const ids = resumeList.map((r) => r.id);
    const { data: reports } = await supabase
      .from("analysis_reports")
      .select("resume_id, overall_ats_score, created_at")
      .in("resume_id", ids)
      .order("created_at", { ascending: false });

    for (const r of reports ?? []) {
      if (
        !scoreMap.has(r.resume_id) &&
        typeof r.overall_ats_score === "number"
      ) {
        scoreMap.set(r.resume_id, r.overall_ats_score);
      }
    }
  }

  return (
    <CandidateReportsClient
      resumes={resumeList.map((r) => ({
        ...r,
        latest_score: scoreMap.get(r.id) ?? null,
      }))}
    />
  );
}
