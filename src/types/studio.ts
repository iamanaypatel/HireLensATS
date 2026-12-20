import { z } from "zod";

export const BulletRewriteSchema = z.object({
  id: z.string(),
  section: z.enum(["experience", "projects"]),
  source_title: z.string(),
  original: z.string(),
  rewritten: z.string(),
  reason: z.string(),
  suggested_keywords: z.array(z.string()).default([]),
  metric_placeholder_hint: z.string().nullable().optional(),
});

export type BulletRewrite = z.infer<typeof BulletRewriteSchema>;

export const KeywordPlacementSchema = z.object({
  keyword: z.string(),
  where_to_add: z.string(),
  sample_phrase: z.string(),
});

export type KeywordPlacement = z.infer<typeof KeywordPlacementSchema>;

export const BulletRewritesPayloadSchema = z.object({
  bullet_rewrites: z.array(BulletRewriteSchema).min(1).max(12),
  keyword_placement: z.array(KeywordPlacementSchema).default([]),
  generated_at: z.string().optional(),
});

export type BulletRewritesPayload = z.infer<typeof BulletRewritesPayloadSchema>;

export const InterviewCategorySchema = z.enum([
  "project_deep_dive",
  "technical_core",
  "gap_defense",
  "behavioral_star",
]);

export type InterviewCategory = z.infer<typeof InterviewCategorySchema>;

export const InterviewQuestionSchema = z.object({
  id: z.string(),
  category: InterviewCategorySchema,
  difficulty: z.enum(["easy", "medium", "hard"]),
  question: z.string(),
  what_they_look_for: z.string(),
  suggested_answer_outline: z.string(),
  related_skill: z.string(),
});

export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;

export const InterviewPrepPayloadSchema = z.object({
  questions: z.array(InterviewQuestionSchema).min(1).max(15),
  generated_at: z.string().optional(),
});

export type InterviewPrepPayload = z.infer<typeof InterviewPrepPayloadSchema>;

export const INTERVIEW_CATEGORY_LABELS: Record<InterviewCategory, string> = {
  project_deep_dive: "Project Deep-Dive",
  technical_core: "Technical",
  gap_defense: "Gap Defense",
  behavioral_star: "Behavioral",
};

/**
 * Safely extracts cached bullet rewrites from `analysis_reports.bullet_rewrites`.
 * Empty arrays (schema default) return null so the UI knows generation hasn't run yet.
 */
export function parseCachedRewrites(raw: unknown): BulletRewritesPayload | null {
  if (!raw || Array.isArray(raw)) return null;
  const parsed = BulletRewritesPayloadSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Safely extracts cached interview prep questions from `analysis_reports.interview_questions`.
 */
export function parseCachedInterviewPrep(
  raw: unknown
): InterviewPrepPayload | null {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    const arrCheck = z.array(InterviewQuestionSchema).safeParse(raw);
    return arrCheck.success ? { questions: arrCheck.data } : null;
  }
  const parsed = InterviewPrepPayloadSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
