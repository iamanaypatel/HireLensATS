import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsReport,
} from "@/lib/recruiter/verify-recruiter";
import { PipelineStageSchema } from "@/types/recruiter";
import type { AnalysisReport, PipelineEvent } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const BulkStageSchema = z.object({
  report_ids: z.array(z.string().uuid()).min(1).max(200),
  to_stage: PipelineStageSchema,
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = BulkStageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload." },
      { status: 400 }
    );
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { report_ids, to_stage, note } = parsed.data;
  const uniqueIds = Array.from(new Set(report_ids));

  const authorizedReports = [];
  for (const reportId of uniqueIds) {
    const check = await verifyRecruiterOwnsReport(
      auth.supabase,
      auth.userId,
      reportId
    );
    if (!check.ok) {
      return NextResponse.json(
        { error: check.error },
        { status: check.status }
      );
    }
    authorizedReports.push(check.report);
  }

  const updatedReports: AnalysisReport[] = [];
  const eventsToInsert: Array<{
    analysis_report_id: string;
    actor_id: string;
    from_stage: AnalysisReport["stage"];
    to_stage: AnalysisReport["stage"];
    note: string | null;
  }> = [];

  for (const rep of authorizedReports) {
    if (rep.stage === to_stage) continue;

    const { data: updated } = await auth.supabase
      .from("analysis_reports")
      .update({ stage: to_stage })
      .eq("id", rep.id)
      .select("*")
      .single();

    if (updated) {
      updatedReports.push(updated);
      eventsToInsert.push({
        analysis_report_id: rep.id,
        actor_id: auth.userId,
        from_stage: rep.stage,
        to_stage,
        note: note || "Bulk stage update",
      });
    }
  }

  let createdEvents: PipelineEvent[] = [];
  if (eventsToInsert.length > 0) {
    const { data } = await auth.supabase
      .from("pipeline_events")
      .insert(eventsToInsert)
      .select("*");
    createdEvents = data ?? [];
  }

  return NextResponse.json(
    {
      updated_count: updatedReports.length,
      updated_reports: updatedReports,
      events: createdEvents,
    },
    { status: 200 }
  );
}
