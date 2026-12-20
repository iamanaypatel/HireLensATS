import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  RATE_LIMITS,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { ParsedResumeSchema } from "@/types/resume";
import { parseCachedRewrites } from "@/types/studio";
import { loadAuthorizedReport } from "@/lib/studio/load-authorized-report";
import { generateBulletRewrites } from "@/lib/studio/gemini-studio";
import type { Json } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid report ID.");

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
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "true";

  const authResult = await loadAuthorizedReport(parsedId.data, {
    requireResumeOwner: true,
  });
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { report, resume, job } = authResult.data;

  // Return cached DB result unless ?force=true (protects free-tier Gemini quota).
  if (!force) {
    const cached = parseCachedRewrites(report.bullet_rewrites);
    if (cached) {
      return NextResponse.json({ data: cached, cached: true }, { status: 200 });
    }
  }

  const rate = checkRateLimit("studio_rewrite", authResult.data.userId, RATE_LIMITS.studioPerMinute);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "AI bullet rewrites");
  }

  const parsedResumeCheck = ParsedResumeSchema.safeParse(resume.parsed_json);
  if (!parsedResumeCheck.success) {
    return NextResponse.json(
      { error: "Resume must be parsed before generating bullet rewrites." },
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

  try {
    const generated = await generateBulletRewrites({
      parsedResume: parsedResumeCheck.data,
      missingSkills: report.missing_skills ?? [],
      matchedSkills: report.matched_skills ?? [],
      jobContext: job
        ? {
            title: job.title,
            description: job.description,
            must_have_skills: job.must_have_skills,
          }
        : null,
    });

    const supabase = await createClient();
    const { error: updateError } = await supabase
      .from("analysis_reports")
      .update({
        bullet_rewrites: generated as unknown as Json,
      })
      .eq("id", report.id);

    if (updateError) {
      throw new Error(`Failed to save bullet rewrites: ${updateError.message}`);
    }

    return NextResponse.json(
      { data: generated, cached: false },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate AI bullet rewrites.",
      },
      { status: 500 }
    );
  }
}
