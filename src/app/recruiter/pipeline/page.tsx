import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { PipelineWorkspace } from "@/components/recruiter/PipelineWorkspace";

export const metadata: Metadata = {
  title: "Hiring Pipeline",
};

export default async function RecruiterPipelinePage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>;
}) {
  const user = await requireRoleProfile("recruiter");
  const params = await searchParams;
  const supabase = await createClient();

  const { data: jobs } = await supabase
    .from("jobs")
    .select("*")
    .eq("recruiter_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <PipelineWorkspace
      initialJobs={jobs ?? []}
      defaultJobId={params.jobId ?? null}
    />
  );
}
