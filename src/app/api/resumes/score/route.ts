import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  RATE_LIMITS,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { ParsedResumeSchema } from "@/types/resume";
import {
  buildJobEmbeddingText,
  buildResumeEmbeddingText,
  formatVectorForPg,
  generateEmbedding,
  parsePgVector,
} from "@/lib/scoring/embeddings";
import { scoreResumeHybrid, type ScoringJobInput } from "@/lib/scoring/engine";
import type { ProcessingStatus } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const ScoreRequestSchema = z.object({
  resume_id: z.string().uuid("Invalid resume_id UUID."),
  job_id: z.string().uuid("Invalid job_id UUID.").nullable().optional(),
  custom_jd_text: z.string().max(15000).nullable().optional(),
});

async function syncBatchProgress(
  admin: ReturnType<typeof createAdminClient>,
  batchId: string
) {
  const { data: rows } = await admin
    .from("resumes")
    .select("processing_status")
    .eq("batch_id", batchId);

  if (!rows) return;

  let completed = 0;
  let failed = 0;
  let active = 0;

  for (const row of rows) {
    if (row.processing_status === "completed") completed += 1;
    else if (row.processing_status === "failed") failed += 1;
    else active += 1;
  }

  const nextStatus: ProcessingStatus =
    active > 0
      ? "scoring"
      : rows.length > 0 && failed === rows.length
        ? "failed"
        : "completed";

  await admin
    .from("batch_uploads")
    .update({
      processed_files: completed,
      failed_files: failed,
      status: nextStatus,
    })
    .eq("id", batchId);
}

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

  const parsedBody = ScoreRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { resume_id, job_id, custom_jd_text } = parsedBody.data;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rate = checkRateLimit("resumes_score", user.id, RATE_LIMITS.scorePerMinute);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "resume scoring");
  }

  // 1. Load resume via caller's RLS-scoped client to enforce ownership.
  const { data: resume, error: resumeError } = await supabase
    .from("resumes")
    .select(
      "id, owner_id, job_id, batch_id, raw_text, parsed_json, embedding, processing_status"
    )
    .eq("id", resume_id)
    .maybeSingle();

  if (resumeError) {
    return NextResponse.json(
      { error: "Failed to load resume record." },
      { status: 500 }
    );
  }

  if (!resume) {
    return NextResponse.json(
      { error: "Resume not found or access denied." },
      { status: 404 }
    );
  }

  let authorized = resume.owner_id === user.id;
  if (!authorized && resume.job_id) {
    const { data: parentJob } = await supabase
      .from("jobs")
      .select("recruiter_id")
      .eq("id", resume.job_id)
      .maybeSingle();
    authorized = parentJob?.recruiter_id === user.id;
  }

  if (!authorized) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const parsedValidation = ParsedResumeSchema.safeParse(resume.parsed_json);
  if (!parsedValidation.success) {
    return NextResponse.json(
      { error: "Resume must be parsed before running ATS scoring." },
      { status: 400 }
    );
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured on the server. Add it to .env.local or Vercel environment variables.",
      },
      { status: 503 }
    );
  }

  const targetJobId = job_id ?? resume.job_id ?? null;
  let jobRow: ScoringJobInput | null = null;
  let jobEmbeddingRaw: string | number[] | null = null;

  if (targetJobId) {
    const { data: job, error: jobErr } = await supabase
      .from("jobs")
      .select(
        "id, recruiter_id, title, description, must_have_skills, nice_to_have_skills, min_experience_years, education_requirement, weight_skills, weight_experience, weight_projects, weight_education, auto_shortlist_cutoff, jd_embedding"
      )
      .eq("id", targetJobId)
      .maybeSingle();

    if (jobErr || !job) {
      return NextResponse.json(
        { error: "Target job not found or access denied." },
        { status: 404 }
      );
    }

    if (job.recruiter_id !== user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    jobRow = {
      id: job.id,
      title: job.title,
      description: job.description,
      must_have_skills: job.must_have_skills,
      nice_to_have_skills: job.nice_to_have_skills,
      min_experience_years: Number(job.min_experience_years),
      education_requirement: job.education_requirement,
      weight_skills: job.weight_skills,
      weight_experience: job.weight_experience,
      weight_projects: job.weight_projects,
      weight_education: job.weight_education,
      auto_shortlist_cutoff: Number(job.auto_shortlist_cutoff),
    };
    jobEmbeddingRaw = job.jd_embedding;
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Supabase service-role credentials are missing.",
      },
      { status: 503 }
    );
  }

  // Mark resume as scoring
  await admin
    .from("resumes")
    .update({ processing_status: "scoring", error_message: null })
    .eq("id", resume.id);

  try {
    const parsedResume = parsedValidation.data;
    let embeddingWarning: string | undefined;

    // 2. Ensure resume embedding (graceful fallback on transient error)
    let resumeEmbedding = parsePgVector(resume.embedding);
    if (!resumeEmbedding) {
      try {
        const resEmbedText = buildResumeEmbeddingText(
          parsedResume,
          resume.raw_text
        );
        if (resEmbedText.trim()) {
          resumeEmbedding = await generateEmbedding(resEmbedText);
          await admin
            .from("resumes")
            .update({ embedding: formatVectorForPg(resumeEmbedding) })
            .eq("id", resume.id);
        }
      } catch (embedErr) {
        embeddingWarning =
          embedErr instanceof Error
            ? `Embedding skipped (fallback active): ${embedErr.message.slice(0, 120)}`
            : "Embedding API unavailable; fell back to deterministic + rubric scoring.";
      }
    }

    // 3. Ensure target embedding (job jd_embedding or custom_jd_text)
    let targetEmbedding: number[] | null = null;
    if (jobRow) {
      targetEmbedding = parsePgVector(jobEmbeddingRaw);
      if (!targetEmbedding) {
        try {
          const jdEmbedText = buildJobEmbeddingText(jobRow);
          targetEmbedding = await generateEmbedding(jdEmbedText);
          await admin
            .from("jobs")
            .update({ jd_embedding: formatVectorForPg(targetEmbedding) })
            .eq("id", jobRow.id);
        } catch (jdEmbedErr) {
          if (!embeddingWarning) {
            embeddingWarning =
              jdEmbedErr instanceof Error
                ? `Job embedding skipped: ${jdEmbedErr.message.slice(0, 120)}`
                : "Job embedding unavailable; fell back to deterministic + rubric scoring.";
          }
        }
      }
    } else if (custom_jd_text?.trim() && resumeEmbedding) {
      try {
        targetEmbedding = await generateEmbedding(custom_jd_text.trim());
      } catch {
        if (!embeddingWarning) {
          embeddingWarning =
            "Target JD embedding unavailable; fell back to deterministic + rubric scoring.";
        }
      }
    }

    // 4. Execute Hybrid Scoring Engine
    const score = await scoreResumeHybrid({
      parsedResume,
      rawText: resume.raw_text,
      job: jobRow,
      customJdText: custom_jd_text ?? null,
      resumeEmbedding,
      targetEmbedding,
    });

    // 5. Upsert manually into analysis_reports (no unique index required)
    const existingQuery = admin
      .from("analysis_reports")
      .select("id, stage")
      .eq("resume_id", resume.id)
      .order("created_at", { ascending: false })
      .limit(1);

    const { data: existingReport } = targetJobId
      ? await existingQuery.eq("job_id", targetJobId).maybeSingle()
      : await existingQuery.is("job_id", null).maybeSingle();

    const reportPayload = {
      resume_id: resume.id,
      job_id: targetJobId,
      overall_ats_score: score.overall_ats_score,
      deterministic_score: score.deterministic_score,
      semantic_score: score.semantic_score,
      skills_score: score.skills_score,
      experience_score: score.experience_score,
      projects_score: score.projects_score,
      education_score: score.education_score,
      formatting_score: score.formatting_score,
      matched_skills: score.matched_skills,
      missing_skills: score.missing_skills,
      strengths: score.strengths,
      red_flags: score.red_flags,
      ai_summary: score.ai_summary,
      is_auto_shortlisted: score.is_auto_shortlisted,
      stage:
        existingReport &&
        existingReport.stage !== "new" &&
        existingReport.stage !== "shortlisted"
          ? existingReport.stage
          : score.stage,
    };

    const { data: savedReport, error: saveError } = existingReport
      ? await admin
          .from("analysis_reports")
          .update(reportPayload)
          .eq("id", existingReport.id)
          .select("*")
          .single()
      : await admin
          .from("analysis_reports")
          .insert(reportPayload)
          .select("*")
          .single();

    if (saveError || !savedReport) {
      throw new Error(saveError?.message ?? "Failed to save analysis report.");
    }

    await admin
      .from("resumes")
      .update({ processing_status: "completed", error_message: null })
      .eq("id", resume.id);

    if (resume.batch_id) {
      await syncBatchProgress(admin, resume.batch_id);
    }

    return NextResponse.json(
      {
        report: savedReport,
        vector_similarity_pct: score.vector_similarity_pct,
        vector_similarity_used: score.vector_similarity_pct !== null,
        embedding_warning: embeddingWarning,
      },
      { status: 200 }
    );
  } catch (err) {
    const safeMessage =
      err instanceof Error
        ? err.message.slice(0, 500)
        : "Unexpected error while scoring resume.";

    await admin
      .from("resumes")
      .update({
        processing_status: "failed",
        error_message: safeMessage,
      })
      .eq("id", resume.id);

    if (resume.batch_id) {
      await syncBatchProgress(admin, resume.batch_id);
    }

    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
