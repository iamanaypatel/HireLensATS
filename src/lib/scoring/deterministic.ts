import type { ParsedResume } from "@/types/resume";
import { matchSkills, type SkillMatchResult } from "@/lib/scoring/skill-normalizer";

export interface DeterministicJobCriteria {
  must_have_skills: string[];
  nice_to_have_skills?: string[];
  min_experience_years: number;
  education_requirement?: string | null;
  weight_skills?: number;
  weight_experience?: number;
  weight_projects?: number;
  weight_education?: number;
}

export interface DeterministicScoreResult {
  deterministic_score: number;
  skills_score: number;
  experience_score: number;
  projects_score: number;
  education_score: number;
  formatting_score: number;
  skill_match: SkillMatchResult;
  resolved_experience_years: number;
}

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
}

function resolveExperienceYears(parsed: ParsedResume): number {
  if (
    typeof parsed.total_experience_years === "number" &&
    Number.isFinite(parsed.total_experience_years) &&
    parsed.total_experience_years >= 0
  ) {
    return parsed.total_experience_years;
  }

  let totalMonths = 0;
  for (const exp of parsed.experience) {
    if (
      typeof exp.duration_months === "number" &&
      Number.isFinite(exp.duration_months) &&
      exp.duration_months > 0
    ) {
      totalMonths += exp.duration_months;
    }
  }
  return Math.round((totalMonths / 12) * 10) / 10;
}

function computeSkillsScore(
  parsed: ParsedResume,
  skillMatch: SkillMatchResult
): number {
  if (skillMatch.exact_skill_ratio !== null) {
    return clampScore(skillMatch.exact_skill_ratio * 100);
  }

  // General ATS mode: evaluate technical skill breadth & specificity.
  const count = parsed.hard_skills.length;
  if (count >= 12) return 96;
  if (count >= 9) return 88;
  if (count >= 6) return 76;
  if (count >= 4) return 62;
  if (count >= 2) return 44;
  if (count === 1) return 28;
  return 15;
}

function computeExperienceScore(
  parsed: ParsedResume,
  resolvedYears: number,
  minYearsRequired: number | null
): number {
  if (minYearsRequired === null || minYearsRequired <= 0) {
    // Fresher or general audit mode
    if (resolvedYears >= 3) return 96;
    if (resolvedYears >= 1) return 90;
    if (resolvedYears > 0) return 84;
    if (parsed.experience.length > 0) return 78;
    if (parsed.projects.length >= 2) return 70;
    if (parsed.projects.length === 1) return 60;
    return 48;
  }

  if (resolvedYears >= minYearsRequired) {
    return 100;
  }

  const ratio = resolvedYears / minYearsRequired;
  // Gentle proportional curve with sensible floor when role requires experience.
  return clampScore(18 + ratio * 74);
}

function detectEducationRank(text: string): number {
  const lower = text.toLowerCase();
  if (/\b(ph\.?d|doctorate|d\.?phil)\b/.test(lower)) return 5;
  if (/\b(master|m\.?s\.?|m\.?sc|m\.?tech|m\.?e\.?|mba|mca|post\s?grad)\b/.test(lower)) {
    return 4;
  }
  if (/\b(bachelor|b\.?s\.?|b\.?sc|b\.?tech|b\.?e\.?|bca|b\.?a\.?|undergrad)\b/.test(lower)) {
    return 3;
  }
  if (/\b(associate|diploma|polytechnic)\b/.test(lower)) return 2;
  if (/\b(high school|secondary|ged|bootcamp|certificate)\b/.test(lower)) return 1;
  return 0;
}

const EDUCATION_FIELD_KEYWORDS = [
  "computer science",
  "software",
  "engineering",
  "information technology",
  "data science",
  "mathematics",
  "statistics",
  "physics",
  "electronics",
  "electrical",
  "finance",
  "economics",
  "business",
  "design",
];

function computeEducationScore(
  parsed: ParsedResume,
  requirement: string | null | undefined
): number {
  const combinedCandidateEdu = parsed.education
    .map((e) => `${e.degree ?? ""} ${e.field ?? ""} ${e.institution ?? ""}`)
    .join(" ")
    .toLowerCase();

  let highestCandidateRank = 0;
  for (const edu of parsed.education) {
    const rank = detectEducationRank(`${edu.degree ?? ""} ${edu.field ?? ""}`);
    if (rank > highestCandidateRank) highestCandidateRank = rank;
  }

  const trimmedReq = requirement?.trim() ?? "";
  if (!trimmedReq) {
    if (highestCandidateRank >= 3) return 92;
    if (highestCandidateRank >= 2) return 76;
    if (parsed.education.length > 0) return 68;
    return 52;
  }

  if (parsed.education.length === 0) {
    return 35;
  }

  const requiredRank = detectEducationRank(trimmedReq);
  const reqLower = trimmedReq.toLowerCase();
  const requiredFields = EDUCATION_FIELD_KEYWORDS.filter((kw) =>
    reqLower.includes(kw)
  );
  const fieldMatches =
    requiredFields.length === 0 ||
    requiredFields.some((kw) => combinedCandidateEdu.includes(kw));

  if (requiredRank === 0) {
    return fieldMatches ? 92 : 68;
  }

  if (highestCandidateRank >= requiredRank) {
    return fieldMatches ? 100 : 82;
  }

  if (highestCandidateRank === requiredRank - 1) {
    return fieldMatches ? 64 : 52;
  }

  return 38;
}

function computeProjectsScore(parsed: ParsedResume): number {
  if (parsed.projects.length === 0) return 35;

  let points = 40 + Math.min(3, parsed.projects.length) * 12;
  const hasTechStacks = parsed.projects.some((p) => p.tech_stack.length >= 2);
  const hasHighlights = parsed.projects.some(
    (p) => p.highlights.length >= 1 || (p.description?.length ?? 0) >= 60
  );
  const hasLinks = parsed.projects.some((p) => Boolean(p.url));

  if (hasTechStacks) points += 12;
  if (hasHighlights) points += 8;
  if (hasLinks) points += 4;

  return clampScore(points);
}

function computeFormattingScore(
  parsed: ParsedResume,
  rawText: string | null
): number {
  let score = 100;
  const textLen = (rawText ?? "").trim().length;

  if (parsed.extraction_method === "gemini_ocr_fallback") {
    score -= 18;
  }

  if (!parsed.email) score -= 10;
  if (!parsed.phone) score -= 6;

  if (textLen < 100) score -= 20;
  else if (textLen < 300) score -= 10;

  if (parsed.hard_skills.length === 0) score -= 15;
  if (parsed.experience.length === 0) {
    score -= parsed.projects.length > 0 ? 5 : 12;
  }
  if (parsed.education.length === 0) score -= 8;

  // Penalize extra unique formatting hazards not already captured above.
  const genericWarnings = parsed.formatting_warnings.filter((w) => {
    const lower = w.toLowerCase();
    return (
      !lower.includes("missing email") &&
      !lower.includes("missing phone") &&
      !lower.includes("scanned image pdf") &&
      !lower.includes("very short")
    );
  });
  score -= Math.min(12, genericWarnings.length * 3);

  return clampScore(score);
}

export function computeDeterministicBreakdown(
  parsed: ParsedResume,
  rawText: string | null,
  job: DeterministicJobCriteria | null
): DeterministicScoreResult {
  const skill_match = matchSkills({
    resumeSkills: parsed.hard_skills,
    resumeText: rawText,
    mustHaveSkills: job?.must_have_skills ?? [],
    niceToHaveSkills: job?.nice_to_have_skills ?? [],
  });

  const resolved_experience_years = resolveExperienceYears(parsed);
  const skills_score = computeSkillsScore(parsed, skill_match);
  const experience_score = computeExperienceScore(
    parsed,
    resolved_experience_years,
    job ? Number(job.min_experience_years) : null
  );
  const projects_score = computeProjectsScore(parsed);
  const education_score = computeEducationScore(
    parsed,
    job?.education_requirement
  );
  const formatting_score = computeFormattingScore(parsed, rawText);

  let deterministic_score: number;
  if (job) {
    const wSkills = job.weight_skills ?? 40;
    const wExp = job.weight_experience ?? 30;
    const wProj = job.weight_projects ?? 20;
    const wEdu = job.weight_education ?? 10;
    const totalW = wSkills + wExp + wProj + wEdu || 100;

    deterministic_score = clampScore(
      (skills_score * wSkills +
        experience_score * wExp +
        projects_score * wProj +
        education_score * wEdu) /
        totalW
    );
  } else {
    deterministic_score = clampScore(
      skills_score * 0.3 +
        experience_score * 0.3 +
        projects_score * 0.2 +
        education_score * 0.1 +
        formatting_score * 0.1
    );
  }

  return {
    deterministic_score,
    skills_score,
    experience_score,
    projects_score,
    education_score,
    formatting_score,
    skill_match,
    resolved_experience_years,
  };
}
