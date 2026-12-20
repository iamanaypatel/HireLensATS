export const MAX_GUEST_SCANS = 2;
export const MAX_GUEST_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (stays under Vercel Hobby 4.5 MB body limit)
export const MAX_GUEST_JD_CHARS = 4_000;

export interface GuestQuotaPayload {
  max_scans: number;
  used: number;
  remaining: number;
}

export interface GuestRewritePreviewItem {
  section: "experience" | "projects";
  source_title: string;
  original: string;
  rewritten: string;
  reason: string;
  metric_placeholder_hint: string | null;
}

export interface GuestAnalyzeResult {
  file_name: string;
  mode: "General ATS Audit" | "JD Match Analysis";
  overall_ats_score: number;
  deterministic_score: number;
  semantic_score: number;
  skills_score: number;
  experience_score: number;
  projects_score: number;
  education_score: number;
  formatting_score: number;
  matched_skills: string[];
  missing_skills: string[];
  strengths: string[];
  red_flags: string[];
  ai_summary: string;
  formatting_warnings: string[];
  sample_rewrite_preview: GuestRewritePreviewItem[];
  analyzed_at: string;
}

export interface GuestAnalyzeResponse {
  quota: GuestQuotaPayload;
  result: GuestAnalyzeResult;
}
