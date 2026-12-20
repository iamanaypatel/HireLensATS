import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { JobsManager } from "@/components/recruiter/JobsManager";

export const metadata: Metadata = {
  title: "Jobs",
};

export default async function RecruiterJobsPage() {
  const user = await requireRoleProfile("recruiter");
  const supabase = await createClient();

  const { data: jobs } = await supabase
    .from("jobs")
    .select("*")
    .eq("recruiter_id", user.id)
    .order("created_at", { ascending: false });

  return <JobsManager recruiterId={user.id} initialJobs={jobs ?? []} />;
}
