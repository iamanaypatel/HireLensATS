import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsReport,
} from "@/lib/recruiter/verify-recruiter";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid report ID.");

const NotesSchema = z.object({
  recruiter_notes: z.string().max(4000),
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

  const parsed = NotesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid notes payload." },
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

  const { data: updated, error: updateErr } = await auth.supabase
    .from("analysis_reports")
    .update({ recruiter_notes: parsed.data.recruiter_notes.trim() || null })
    .eq("id", owns.report.id)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: updateErr?.message ?? "Failed to save recruiter notes." },
      { status: 500 }
    );
  }

  return NextResponse.json({ report: updated }, { status: 200 });
}
