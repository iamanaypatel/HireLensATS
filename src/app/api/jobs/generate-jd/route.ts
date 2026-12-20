import { NextResponse } from "next/server";
import { z } from "zod";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  RATE_LIMITS,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { requireRecruiterApi } from "@/lib/recruiter/verify-recruiter";
import { generateJobDescription } from "@/lib/recruiter/generate-jd";

export const runtime = "nodejs";
export const maxDuration = 60;

const GenerateJdRequestSchema = z.object({
  title: z.string().trim().min(2, "Job title is required.").max(120),
  experience_level: z.string().trim().max(60).optional(),
  rough_keywords: z.string().trim().max(500).optional(),
  company_name: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = checkRateLimit("jd_generate", auth.userId, RATE_LIMITS.jdGenPerMinute);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "AI JD generation");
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

  const parsed = GenerateJdRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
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
    const generated = await generateJobDescription(parsed.data);
    return NextResponse.json(generated, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate job description.",
      },
      { status: 500 }
    );
  }
}
