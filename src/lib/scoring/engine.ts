import "server-only";

import type { ParsedResume } from "@/types/resume";
import { computeDeterministicBreakdown } from "@/lib/scoring/deterministic";
import { evaluateSemanticRubric } from "@/lib/scoring/semantic-rubric";
import { cosineSimilarity, similarityToPercent } from "@/lib/scoring/embeddings";

export interface ScoringWeights {
  weight_skills: number;
  weight_experience: number;
  weight_projects: number;
  weight_education: number;
}

export interface ScoringJobInput extends ScoringWeights {
  id: string;
  title: string;
  description: string;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  min_experience_years: number;
  education_requirement: string | null;
  auto_shortlist_cutoff: number;
}

export interface DimensionSubScores {
  skills_score: number;
  experience_score: number;
  projects_score: number;
  education_score: number;
  formatting_score: number;
}

export interface HybridScoreOutput extends DimensionSubScores {
  overall_ats_score: number;
  deterministic_score: number;
  semantic_score: number;
  matched_skills: string[];
  missing_skills: string[];
  strengths: string[];
  red_flags: string[];
  ai_summary: string;
  is_auto_shortlisted: boolean;
  stage: "new" | "shortlisted";
  vector_similarity_pct: number | null;
}

function clamp100(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
}

/**
 * Pure deterministic overall score calculation shared between full scoring
 * and instant zero-AI rescoring (`POST /api/jobs/[id]/rescore`).
 */
export function calculateWeightedOverallScore(
  subScores: DimensionSubScores,
  weights: ScoringWeights | null
): number {
  if (!weights) {
    // General ATS Audit balanced defaults: 30 / 30 / 20 / 10 / 10
    return clamp100(
      subScores.skills_score * 0.3 +
        subScores.experience_score * 0.3 +
        subScores.projects_score * 0.2 +
        subScores.education_score * 0.1 +
        subScores.formatting_score * 0.1
    );
  }

  const totalWeight =
    weights.weight_skills +
    weights.weight_experience +
    weights.weight_projects +
    weights.weight_education;

  const denom = totalWeight > 0 ? totalWeight : 100;

  return clamp100(
    (subScores.skills_score * weights.weight_skills +
      subScores.experience_score * weights.weight_experience +
      subScores.projects_score * weights.weight_projects +
      subScores.education_score * weights.weight_education) /
      denom
  );
}

/**
 * Orchestrates Deterministic (40%) + Semantic AI & Vector Similarity (60%) hybrid scoring.
 */
export async function scoreResumeHybrid(options: {
  parsedResume: ParsedResume;
  rawText: string | null;
  job: ScoringJobInput | null;
  customJdText?: string | null;
  resumeEmbedding?: number[] | null;
  targetEmbedding?: number[] | null;
}): Promise<HybridScoreOutput> {
  const { parsedResume, rawText, job, customJdText, resumeEmbedding, targetEmbedding } =
    options;

  // 1. Deterministic rule-based baseline
  const det = computeDeterministicBreakdown(
    parsedResume,
    rawText,
    job
      ? {
          must_have_skills: job.must_have_skills,
          nice_to_have_skills: job.nice_to_have_skills,
          min_experience_years: Number(job.min_experience_years),
          education_requirement: job.education_requirement,
          weight_skills: job.weight_skills,
          weight_experience: job.weight_experience,
          weight_projects: job.weight_projects,
          weight_education: job.weight_education,
        }
      : null
  );

  // 2. Semantic rubric evaluation via Gemini structured JSON
  const rubric = await evaluateSemanticRubric({
    parsedResume,
    job: job
      ? {
          title: job.title,
          description: job.description,
          must_have_skills: job.must_have_skills,
          nice_to_have_skills: job.nice_to_have_skills,
          min_experience_years: Number(job.min_experience_years),
          education_requirement: job.education_requirement,
        }
      : null,
    customJdText,
  });

  // 3. Vector cosine similarity (gracefully optional if embedding API failed)
  let vectorSimilarityPct: number | null = null;
  if (
    resumeEmbedding &&
    targetEmbedding &&
    resumeEmbedding.length === targetEmbedding.length &&
    resumeEmbedding.length > 0
  ) {
    vectorSimilarityPct = similarityToPercent(
      cosineSimilarity(resumeEmbedding, targetEmbedding)
    );
  }

  // Blend semantic rubric + vector similarity cleanly
  const semanticSkills =
    vectorSimilarityPct !== null
      ? clamp100(rubric.skills_score * 0.75 + vectorSimilarityPct * 0.25)
      : rubric.skills_score;

  const semanticExperience =
    vectorSimilarityPct !== null
      ? clamp100(rubric.experience_score * 0.8 + vectorSimilarityPct * 0.2)
      : rubric.experience_score;

  // 4. Blend Deterministic (40%) + Semantic (60%) per dimension
  const skills_score = clamp100(det.skills_score * 0.4 + semanticSkills * 0.6);
  const experience_score = clamp100(
    det.experience_score * 0.4 + semanticExperience * 0.6
  );
  const projects_score = clamp100(
    det.projects_score * 0.4 + rubric.projects_score * 0.6
  );
  const education_score = clamp100(
    det.education_score * 0.4 + rubric.education_score * 0.6
  );
  const formatting_score = det.formatting_score;

  const weights: ScoringWeights | null = job
    ? {
        weight_skills: job.weight_skills,
        weight_experience: job.weight_experience,
        weight_projects: job.weight_projects,
        weight_education: job.weight_education,
      }
    : null;

  const rubricComposite = calculateWeightedOverallScore(
    {
      skills_score: rubric.skills_score,
      experience_score: rubric.experience_score,
      projects_score: rubric.projects_score,
      education_score: rubric.education_score,
      formatting_score,
    },
    weights
  );

  const semantic_score =
    vectorSimilarityPct !== null
      ? clamp100(rubricComposite * 0.7 + vectorSimilarityPct * 0.3)
      : rubricComposite;

  const overall_ats_score = calculateWeightedOverallScore(
    {
      skills_score,
      experience_score,
      projects_score,
      education_score,
      formatting_score,
    },
    weights
  );

  const is_auto_shortlisted = job
    ? overall_ats_score >= Number(job.auto_shortlist_cutoff)
    : false;

  // Choose matched / missing skills cleanly across all 3 modes
  let matched_skills: string[];
  let missing_skills: string[];

  if (job) {
    matched_skills = [
      ...det.skill_match.matched_must_have,
      ...det.skill_match.matched_nice_to_have,
    ];
    missing_skills = [
      ...det.skill_match.missing_must_have,
      ...det.skill_match.missing_nice_to_have,
    ];
  } else if (customJdText?.trim()) {
    matched_skills = rubric.extracted_jd_matched_skills ?? parsedResume.hard_skills.slice(0, 12);
    missing_skills = rubric.extracted_jd_missing_skills ?? [];
  } else {
    matched_skills = parsedResume.hard_skills.slice(0, 15);
    missing_skills = [];
  }

  return {
    overall_ats_score,
    deterministic_score: det.deterministic_score,
    semantic_score,
    skills_score,
    experience_score,
    projects_score,
    education_score,
    formatting_score,
    matched_skills,
    missing_skills,
    strengths: rubric.strengths,
    red_flags: rubric.red_flags,
    ai_summary: rubric.ai_summary,
    is_auto_shortlisted,
    stage: is_auto_shortlisted ? "shortlisted" : "new",
    vector_similarity_pct: vectorSimilarityPct,
  };
}
