import { z } from "zod";
import type { AnalysisReport, PipelineEvent, PipelineStage } from "@/types/database";
import type { ParsedResume } from "@/types/resume";

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  "new",
  "shortlisted",
  "interview",
  "offer",
  "rejected",
  "hired",
] as const;

export const PipelineStageSchema = z.enum([
  "new",
  "shortlisted",
  "interview",
  "offer",
  "rejected",
  "hired",
]);

export const STAGE_META: Record<
  PipelineStage,
  {
    label: string;
    badgeVariant: "secondary" | "success" | "default" | "warning" | "destructive" | "outline";
    headerBorder: string;
    dotColor: string;
  }
> = {
  new: {
    label: "New",
    badgeVariant: "secondary",
    headerBorder: "border-t-slate-400",
    dotColor: "bg-slate-400",
  },
  shortlisted: {
    label: "Shortlisted",
    badgeVariant: "success",
    headerBorder: "border-t-emerald-500",
    dotColor: "bg-emerald-500",
  },
  interview: {
    label: "Interview",
    badgeVariant: "default",
    headerBorder: "border-t-indigo-500",
    dotColor: "bg-indigo-500",
  },
  offer: {
    label: "Offer",
    badgeVariant: "warning",
    headerBorder: "border-t-amber-500",
    dotColor: "bg-amber-500",
  },
  rejected: {
    label: "Rejected",
    badgeVariant: "destructive",
    headerBorder: "border-t-rose-500",
    dotColor: "bg-rose-500",
  },
  hired: {
    label: "Hired",
    badgeVariant: "success",
    headerBorder: "border-t-emerald-700",
    dotColor: "bg-emerald-700",
  },
};

export interface PipelineCandidate {
  report: AnalysisReport;
  resume: {
    id: string;
    file_name: string;
    file_path: string;
    parsed_json: ParsedResume | null;
    created_at: string;
    processing_status: string;
  };
  events?: PipelineEvent[];
}

export const GeneratedJdSchema = z.object({
  description: z.string().min(20),
  must_have_skills: z.array(z.string()).min(1).max(20),
  nice_to_have_skills: z.array(z.string()).max(15),
  min_experience_years: z.number().min(0).max(30),
  education_requirement: z.string(),
  recommended_weights: z.object({
    skills: z.number().int().min(0).max(100),
    experience: z.number().int().min(0).max(100),
    projects: z.number().int().min(0).max(100),
    education: z.number().int().min(0).max(100),
  }),
});

export type GeneratedJd = z.infer<typeof GeneratedJdSchema>;

export function getAnonymousLabel(indexZeroBased: number): string {
  return `Candidate #${String(indexZeroBased + 1).padStart(2, "0")}`;
}

export function getCandidateDisplayName(
  candidate: PipelineCandidate,
  indexZeroBased: number,
  blindMode: boolean
): string {
  if (blindMode) {
    return getAnonymousLabel(indexZeroBased);
  }
  return (
    candidate.resume.parsed_json?.full_name?.trim() ||
    candidate.resume.file_name.replace(/\.(pdf|docx)$/i, "")
  );
}

export function getCandidateExpYears(candidate: PipelineCandidate): number {
  const explicit = candidate.resume.parsed_json?.total_experience_years;
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit >= 0) {
    return explicit;
  }
  const exps = candidate.resume.parsed_json?.experience ?? [];
  let months = 0;
  for (const e of exps) {
    if (typeof e.duration_months === "number" && e.duration_months > 0) {
      months += e.duration_months;
    }
  }
  return Math.round((months / 12) * 10) / 10;
}

/** Strict RFC-4180 CSV escaping with basic spreadsheet formula-injection guard. */
function escapeCsvCell(raw: string | number | null | undefined, guardFormula = false): string {
  if (raw === null || raw === undefined) return "";
  let str = String(raw);
  if (guardFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCandidatesCsv(
  rows: Array<{ candidate: PipelineCandidate; rank: number }>,
  blindMode: boolean
): string {
  const headers = [
    "Rank",
    "Name/ID",
    "Email",
    "Overall Score",
    "Deterministic",
    "Semantic",
    "Skills Score",
    "Exp Years",
    "Stage",
    "Matched Skills",
    "Missing Skills",
    "Notes",
  ];

  const lines = [headers.map((h) => escapeCsvCell(h)).join(",")];

  for (const { candidate, rank } of rows) {
    const nameOrId = blindMode
      ? getAnonymousLabel(rank - 1)
      : candidate.resume.parsed_json?.full_name?.trim() || candidate.resume.file_name;
    const email = blindMode
      ? "Hidden (Blind Mode)"
      : candidate.resume.parsed_json?.email ?? "";
    const expYears = getCandidateExpYears(candidate);

    const cells = [
      escapeCsvCell(rank),
      escapeCsvCell(nameOrId, true),
      escapeCsvCell(email, true),
      escapeCsvCell(
        candidate.report.overall_ats_score !== null
          ? Number(candidate.report.overall_ats_score).toFixed(1)
          : ""
      ),
      escapeCsvCell(
        candidate.report.deterministic_score !== null
          ? Number(candidate.report.deterministic_score).toFixed(1)
          : ""
      ),
      escapeCsvCell(
        candidate.report.semantic_score !== null
          ? Number(candidate.report.semantic_score).toFixed(1)
          : ""
      ),
      escapeCsvCell(
        candidate.report.skills_score !== null
          ? Number(candidate.report.skills_score).toFixed(1)
          : ""
      ),
      escapeCsvCell(expYears),
      escapeCsvCell(STAGE_META[candidate.report.stage]?.label ?? candidate.report.stage),
      escapeCsvCell(candidate.report.matched_skills.join("; "), true),
      escapeCsvCell(candidate.report.missing_skills.join("; "), true),
      escapeCsvCell(
        blindMode
          ? (candidate.report.recruiter_notes ?? "").replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[redacted]")
          : candidate.report.recruiter_notes ?? "",
        true
      ),
    ];

    lines.push(cells.join(","));
  }

  return lines.join("\r\n");
}
