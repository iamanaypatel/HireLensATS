import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsReport,
} from "@/lib/recruiter/verify-recruiter";
import { PipelineStageSchema } from "@/types/recruiter";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid report ID.");

const StagePatchSchema = z.object({
  to_stage: PipelineStageSchema,
  note: z.string().trim().max(500).optional(),
});

export async function PATCH(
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
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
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

  const parsed = StagePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid stage." },
      { status: 400 }
    );
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const owns = await verifyRecruiterOwnsReport(
    auth.supabase,
    auth.userId,
    parsedId.data
  );
  if (!owns.ok) {
    return NextResponse.json({ error: owns.error }, { status: owns.status });
  }

  const fromStage = owns.report.stage;
  const { to_stage, note } = parsed.data;

  const { data: updated, error: updateErr } = await auth.supabase
    .from("analysis_reports")
    .update({ stage: to_stage })
    .eq("id", owns.report.id)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: updateErr?.message ?? "Failed to update candidate stage." },
      { status: 500 }
    );
  }

  let event = null;
  if (fromStage !== to_stage || note) {
    const { data: createdEvent } = await auth.supabase
      .from("pipeline_events")
      .insert({
        analysis_report_id: owns.report.id,
        actor_id: auth.userId,
        from_stage: fromStage,
        to_stage,
        note: note || null,
      })
      .select("*")
      .single();
    event = createdEvent ?? null;
  }

  return NextResponse.json({ report: updated, event }, { status: 200 });
}
