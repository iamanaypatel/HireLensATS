import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { loadAuthorizedReport } from "@/lib/studio/load-authorized-report";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid report ID.");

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
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const result = await loadAuthorizedReport(parsedId.data);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json(
    {
      report: result.data.report,
      resume: {
        id: result.data.resume.id,
        file_name: result.data.resume.file_name,
        parsed_json: result.data.resume.parsed_json,
        created_at: result.data.resume.created_at,
      },
      job: result.data.job ? { id: result.data.job.id, title: result.data.job.title } : null,
    },
    { status: 200 }
  );
}
