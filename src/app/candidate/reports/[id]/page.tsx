import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import { loadAuthorizedReport } from "@/lib/studio/load-authorized-report";
import { ParsedResumeSchema } from "@/types/resume";
import {
  parseCachedInterviewPrep,
  parseCachedRewrites,
} from "@/types/studio";
import { ReportStudioClient } from "@/components/candidate/ReportStudioClient";

export const metadata: Metadata = {
  title: "AI Resume Studio",
};

const UuidSchema = z.string().uuid();

export default async function CandidateReportStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRoleProfile("candidate");
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) {
    notFound();
  }

  const bundleResult = await loadAuthorizedReport(id, {
    requireResumeOwner: true,
  });

  if (!bundleResult.ok) {
    notFound();
  }

  const { report, resume, job } = bundleResult.data;
  const parsedCheck = ParsedResumeSchema.safeParse(resume.parsed_json);

  return (
    <ReportStudioClient
      report={report}
      resumeFileName={resume.file_name}
      resumeCreatedAt={resume.created_at}
      parsedResume={parsedCheck.success ? parsedCheck.data : null}
      jobTitle={job?.title ?? null}
      initialRewrites={parseCachedRewrites(report.bullet_rewrites)}
      initialInterviewPrep={parseCachedInterviewPrep(
        report.interview_questions
      )}
    />
  );
}
