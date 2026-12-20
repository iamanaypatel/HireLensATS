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

  return <CandidateReportsClient resumes={resumes ?? []} />;
}
