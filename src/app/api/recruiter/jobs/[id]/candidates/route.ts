import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsJob,
} from "@/lib/recruiter/verify-recruiter";
import type { PipelineEvent } from "@/types/database";
import { ParsedResumeSchema } from "@/types/resume";
import type { PipelineCandidate } from "@/types/recruiter";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid job ID.");

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const owns = await verifyRecruiterOwnsJob(
    auth.supabase,
    auth.userId,
    parsedId.data
  );
  if (!owns.ok) {
    return NextResponse.json({ error: owns.error }, { status: owns.status });
  }

  const { data: reports, error: reportsError } = await auth.supabase
    .from("analysis_reports")
    .select("*")
    .eq("job_id", owns.jobId)
    .order("overall_ats_score", { ascending: false, nullsFirst: false });

  if (reportsError) {
    return NextResponse.json(
      { error: "Failed to load candidates for this job." },
      { status: 500 }
    );
  }

  const reportList = reports ?? [];
  if (reportList.length === 0) {
    return NextResponse.json({ candidates: [] }, { status: 200 });
  }

  const resumeIds = Array.from(new Set(reportList.map((r) => r.resume_id)));
  const reportIds = reportList.map((r) => r.id);

  const [resumesRes, eventsRes] = await Promise.all([
    auth.supabase
      .from("resumes")
      .select("id, file_name, file_path, parsed_json, created_at, processing_status")
      .in("id", resumeIds),
    auth.supabase
      .from("pipeline_events")
      .select("*")
      .in("analysis_report_id", reportIds)
      .order("created_at", { ascending: false }),
  ]);

  if (resumesRes.error) {
    return NextResponse.json(
      { error: "Failed to load linked resume records." },
      { status: 500 }
    );
  }

  const resumeMap = new Map(
    (resumesRes.data ?? []).map((r) => {
      const parsedCheck = ParsedResumeSchema.safeParse(r.parsed_json);
      return [
        r.id,
        {
          id: r.id,
          file_name: r.file_name,
          file_path: r.file_path,
          parsed_json: parsedCheck.success ? parsedCheck.data : null,
          created_at: r.created_at,
          processing_status: r.processing_status,
        },
      ];
    })
  );

  const eventsMap = new Map<string, PipelineEvent[]>();
  for (const ev of eventsRes.data ?? []) {
    const existing = eventsMap.get(ev.analysis_report_id) ?? [];
    existing.push(ev);
    eventsMap.set(ev.analysis_report_id, existing);
  }

  const candidates: PipelineCandidate[] = [];
  for (const report of reportList) {
    const resume = resumeMap.get(report.resume_id);
    if (!resume) continue;
    candidates.push({
      report,
      resume,
      events: eventsMap.get(report.id) ?? [],
    });
  }

  return NextResponse.json({ candidates }, { status: 200 });
}
