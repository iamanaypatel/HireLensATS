import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsJob,
} from "@/lib/recruiter/verify-recruiter";
import type { AnalysisReport, PipelineStage } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid job ID.");

const BulkShortlistSchema = z
  .object({
    mode: z.enum(["cutoff", "top_n"]),
    cutoff_score: z.number().min(0).max(100).optional(),
    top_n: z.number().int().min(1).max(500).optional(),
    reject_below: z.boolean().optional().default(false),
  })
  .refine(
    (d) =>
      (d.mode === "cutoff" && typeof d.cutoff_score === "number") ||
      (d.mode === "top_n" && typeof d.top_n === "number"),
    { message: "Provide cutoff_score for cutoff mode or top_n for top_n mode." }
  );

export async function POST(
  request: Request,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = BulkShortlistSchema.safeParse(body);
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

  const owns = await verifyRecruiterOwnsJob(
    auth.supabase,
    auth.userId,
    parsedId.data
  );
  if (!owns.ok) {
    return NextResponse.json({ error: owns.error }, { status: owns.status });
  }

  const { mode, cutoff_score, top_n, reject_below } = parsed.data;

  if (mode === "cutoff" && typeof cutoff_score === "number") {
    await auth.supabase
      .from("jobs")
      .update({ auto_shortlist_cutoff: cutoff_score })
      .eq("id", owns.jobId)
      .eq("recruiter_id", auth.userId);
  }

  const { data: reports, error: reportsError } = await auth.supabase
    .from("analysis_reports")
    .select("*")
    .eq("job_id", owns.jobId)
    .order("overall_ats_score", { ascending: false, nullsFirst: false });

  if (reportsError) {
    return NextResponse.json(
      { error: "Failed to load job reports." },
      { status: 500 }
    );
  }

  const allReports = reports ?? [];
  const qualifyingIds = new Set<string>();

  if (mode === "cutoff" && typeof cutoff_score === "number") {
    for (const r of allReports) {
      if (Number(r.overall_ats_score ?? -1) >= cutoff_score) {
        qualifyingIds.add(r.id);
      }
    }
  } else if (mode === "top_n" && typeof top_n === "number") {
    for (const r of allReports.slice(0, top_n)) {
      qualifyingIds.add(r.id);
    }
  }

  let shortlisted_count = 0;
  let rejected_count = 0;
  const updated_reports: AnalysisReport[] = [];
  const eventsToInsert: Array<{
    analysis_report_id: string;
    actor_id: string;
    from_stage: PipelineStage;
    to_stage: PipelineStage;
    note: string;
  }> = [];

  const reasonNote =
    mode === "cutoff"
      ? `Auto-shortlist rule: score ≥ ${cutoff_score}`
      : `Auto-shortlist rule: Top ${top_n} candidates`;

  for (const r of allReports) {
    const qualifies = qualifyingIds.has(r.id);
    let nextStage: PipelineStage = r.stage;
    let nextAutoShortlisted = r.is_auto_shortlisted;

    if (qualifies) {
      nextAutoShortlisted = true;
      if (r.stage === "new" || r.stage === "rejected") {
        nextStage = "shortlisted";
        shortlisted_count += 1;
      } else if (r.stage === "shortlisted") {
        shortlisted_count += 1;
      }
    } else {
      nextAutoShortlisted = false;
      if (reject_below && r.stage === "new") {
        nextStage = "rejected";
        rejected_count += 1;
      }
    }

    if (
      nextStage !== r.stage ||
      nextAutoShortlisted !== r.is_auto_shortlisted
    ) {
      const { data: updated } = await auth.supabase
        .from("analysis_reports")
        .update({
          stage: nextStage,
          is_auto_shortlisted: nextAutoShortlisted,
        })
        .eq("id", r.id)
        .select("*")
        .single();

      if (updated) {
        updated_reports.push(updated);
      }

      if (nextStage !== r.stage) {
        eventsToInsert.push({
          analysis_report_id: r.id,
          actor_id: auth.userId,
          from_stage: r.stage,
          to_stage: nextStage,
          note:
            nextStage === "shortlisted"
              ? reasonNote
              : `${reasonNote} (below threshold)`,
        });
      }
    } else {
      updated_reports.push(r);
    }
  }

  if (eventsToInsert.length > 0) {
    await auth.supabase.from("pipeline_events").insert(eventsToInsert);
  }

  return NextResponse.json(
    {
      shortlisted_count,
      rejected_count,
      updated_reports,
    },
    { status: 200 }
  );
}
