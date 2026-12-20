import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { calculateWeightedOverallScore } from "@/lib/scoring/engine";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid job ID.");

const RescoreBodySchema = z
  .object({
    weight_skills: z.number().int().min(0).max(100),
    weight_experience: z.number().int().min(0).max(100),
    weight_projects: z.number().int().min(0).max(100),
    weight_education: z.number().int().min(0).max(100),
    auto_shortlist_cutoff: z.number().min(0).max(100),
  })
  .refine(
    (data) =>
      data.weight_skills +
        data.weight_experience +
        data.weight_projects +
        data.weight_education ===
      100,
    { message: "The four scoring weights must sum to exactly 100." }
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

  const parsedBody = RescoreBodySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message ?? "Invalid weights." },
      { status: 400 }
    );
  }

  const weights = parsedBody.data;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: existingJob, error: jobLookupError } = await supabase
    .from("jobs")
    .select("id, recruiter_id")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (jobLookupError) {
    return NextResponse.json(
      { error: "Failed to verify job." },
      { status: 500 }
    );
  }

  if (!existingJob) {
    return NextResponse.json(
      { error: "Job not found or access denied." },
      { status: 404 }
    );
  }

  if (existingJob.recruiter_id !== user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  // 1. Persist new scoring weights & auto-shortlist cutoff on the job
  const { data: updatedJob, error: updateJobError } = await supabase
    .from("jobs")
    .update({
      weight_skills: weights.weight_skills,
      weight_experience: weights.weight_experience,
      weight_projects: weights.weight_projects,
      weight_education: weights.weight_education,
      auto_shortlist_cutoff: weights.auto_shortlist_cutoff,
    })
    .eq("id", existingJob.id)
    .eq("recruiter_id", user.id)
    .select("*")
    .single();

  if (updateJobError || !updatedJob) {
    return NextResponse.json(
      { error: updateJobError?.message ?? "Failed to update job weights." },
      { status: 500 }
    );
  }

  // 2. Instantly recalculate stored analysis_reports using sub-scores (NO Gemini calls)
  const { data: reports, error: reportsError } = await supabase
    .from("analysis_reports")
    .select(
      "id, skills_score, experience_score, projects_score, education_score, formatting_score, stage"
    )
    .eq("job_id", existingJob.id);

  if (reportsError) {
    return NextResponse.json(
      { error: "Job weights saved, but failed to load reports for recalculation." },
      { status: 500 }
    );
  }

  let updatedCount = 0;
  let shortlistedCount = 0;

  for (const report of reports ?? []) {
    const overall_ats_score = calculateWeightedOverallScore(
      {
        skills_score: Number(report.skills_score ?? 0),
        experience_score: Number(report.experience_score ?? 0),
        projects_score: Number(report.projects_score ?? 0),
        education_score: Number(report.education_score ?? 0),
        formatting_score: Number(report.formatting_score ?? 0),
      },
      {
        weight_skills: weights.weight_skills,
        weight_experience: weights.weight_experience,
        weight_projects: weights.weight_projects,
        weight_education: weights.weight_education,
      }
    );

    const is_auto_shortlisted =
      overall_ats_score >= weights.auto_shortlist_cutoff;
    if (is_auto_shortlisted) shortlistedCount += 1;

    // Preserve manual pipeline decisions (interview/offer/rejected/hired).
    const nextStage =
      report.stage === "new" || report.stage === "shortlisted"
        ? is_auto_shortlisted
          ? "shortlisted"
          : "new"
        : report.stage;

    const { error: repUpdateErr } = await supabase
      .from("analysis_reports")
      .update({
        overall_ats_score,
        is_auto_shortlisted,
        stage: nextStage,
      })
      .eq("id", report.id);

    if (!repUpdateErr) {
      updatedCount += 1;
    }
  }

  return NextResponse.json(
    {
      job: updatedJob,
      updatedCount,
      shortlistedCount,
    },
    { status: 200 }
  );
}
