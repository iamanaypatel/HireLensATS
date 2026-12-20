import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  buildJobEmbeddingText,
  formatVectorForPg,
  generateEmbedding,
} from "@/lib/scoring/embeddings";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid job ID.");

export async function POST(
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

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select(
      "id, recruiter_id, title, description, must_have_skills, nice_to_have_skills, min_experience_years, education_requirement"
    )
    .eq("id", parsedId.data)
    .maybeSingle();

  if (jobError) {
    return NextResponse.json(
      { error: "Failed to load job record." },
      { status: 500 }
    );
  }

  if (!job) {
    return NextResponse.json(
      { error: "Job not found or access denied." },
      { status: 404 }
    );
  }

  if (job.recruiter_id !== user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured. Job saved without embedding vector.",
      },
      { status: 503 }
    );
  }

  try {
    const embeddingText = buildJobEmbeddingText({
      title: job.title,
      description: job.description,
      must_have_skills: job.must_have_skills,
      nice_to_have_skills: job.nice_to_have_skills,
      min_experience_years: Number(job.min_experience_years),
      education_requirement: job.education_requirement,
    });

    const vector = await generateEmbedding(embeddingText);
    const pgVector = formatVectorForPg(vector);

    const { error: updateError } = await supabase
      .from("jobs")
      .update({ jd_embedding: pgVector })
      .eq("id", job.id)
      .eq("recruiter_id", user.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return NextResponse.json(
      { jobId: job.id, embedded: true, dimensions: vector.length },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate job description embedding.",
      },
      { status: 500 }
    );
  }
}
