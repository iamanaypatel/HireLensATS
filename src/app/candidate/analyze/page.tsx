import type { Metadata } from "next";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { SingleAnalyzeClient } from "@/components/candidate/SingleAnalyzeClient";

export const metadata: Metadata = {
  title: "Analyze Resume",
};

export default async function CandidateAnalyzePage() {
  const user = await requireRoleProfile("candidate");

  return <SingleAnalyzeClient userId={user.id} />;
}
