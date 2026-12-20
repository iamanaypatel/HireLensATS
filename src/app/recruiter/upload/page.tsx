import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { BulkUploadClient } from "@/components/recruiter/BulkUploadClient";

export const metadata: Metadata = {
  title: "Bulk Upload",
};

export default async function RecruiterUploadPage({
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
    <BulkUploadClient
      recruiterId={user.id}
      initialJobs={jobs ?? []}
      defaultJobId={params.jobId ?? null}
    />
  );
}
