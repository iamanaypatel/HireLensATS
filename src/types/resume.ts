import { z } from "zod";

export const MAX_RESUME_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_BATCH_FILES = 100; // Supports 50+ resumes, capped at 100 per batch
export const RECOMMENDED_BATCH_FILES = 50;
export const DEFAULT_QUEUE_CONCURRENCY = 3;
export const MAX_RESUME_TEXT_CHARS = 32_000;
export const MIN_TEXT_LAYER_CHARS = 80;

export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".docx"] as const;

export const ALLOWED_RESUME_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const ALLOWED_ZIP_MIME_TYPES = [
  "application/zip",
  "application/x-zip-compressed",
] as const;

export const ResumeLinksSchema = z.object({
  linkedin: z.string().nullable().optional(),
  github: z.string().nullable().optional(),
  portfolio: z.string().nullable().optional(),
});

export const ResumeExperienceSchema = z.object({
  company: z.string().nullable().default(null),
  role: z.string().nullable().default(null),
  start_date: z.string().nullable().default(null),
  end_date: z.string().nullable().default(null),
  duration_months: z.number().min(0).max(600).nullable().default(null),
  highlights: z.array(z.string()).default([]),
});

export const ResumeEducationSchema = z.object({
  institution: z.string().nullable().default(null),
  degree: z.string().nullable().default(null),
  field: z.string().nullable().default(null),
  start_year: z.string().nullable().default(null),
  end_year: z.string().nullable().default(null),
  grade: z.string().nullable().default(null),
});

export const ResumeProjectSchema = z.object({
  title: z.string().nullable().default(null),
  tech_stack: z.array(z.string()).default([]),
  description: z.string().nullable().default(null),
  highlights: z.array(z.string()).default([]),
  url: z.string().nullable().optional(),
});

export const ParsedResumeSchema = z.object({
  full_name: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  links: ResumeLinksSchema.default({}),
  summary: z.string().nullable().default(null),
  total_experience_years: z.number().min(0).max(80).nullable().default(null),
  hard_skills: z.array(z.string()).default([]),
  soft_skills: z.array(z.string()).default([]),
  experience: z.array(ResumeExperienceSchema).default([]),
  education: z.array(ResumeEducationSchema).default([]),
  projects: z.array(ResumeProjectSchema).default([]),
  certifications: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  parse_confidence: z.enum(["high", "medium", "low"]).default("medium"),
  extraction_method: z
    .enum(["text_layer", "gemini_ocr_fallback"])
    .default("text_layer"),
  formatting_warnings: z.array(z.string()).default([]),
});

export type ParsedResume = z.infer<typeof ParsedResumeSchema>;

export const GeminiResumeExtractionSchema = ParsedResumeSchema.omit({
  extraction_method: true,
});

export const GeminiOcrResumeSchema = GeminiResumeExtractionSchema.extend({
  raw_text: z.string().default(""),
});

/**
 * Clean JSON Schema subset accepted by Gemini Interactions API `response_format`.
 * Avoids dialect keywords ($schema, additionalProperties) rejected by some validators.
 */
export const GEMINI_RESUME_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    full_name: { type: ["string", "null"] },
    email: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    location: { type: ["string", "null"] },
    links: {
      type: "object",
      properties: {
        linkedin: { type: ["string", "null"] },
        github: { type: ["string", "null"] },
        portfolio: { type: ["string", "null"] },
      },
    },
    summary: { type: ["string", "null"] },
    total_experience_years: { type: ["number", "null"] },
    hard_skills: {
      type: "array",
      items: { type: "string" },
    },
    soft_skills: {
      type: "array",
      items: { type: "string" },
    },
    experience: {
      type: "array",
      items: {
        type: "object",
        properties: {
          company: { type: ["string", "null"] },
          role: { type: ["string", "null"] },
          start_date: { type: ["string", "null"] },
          end_date: { type: ["string", "null"] },
          duration_months: { type: ["number", "null"] },
          highlights: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: [
          "company",
          "role",
          "start_date",
          "end_date",
          "duration_months",
          "highlights",
        ],
      },
    },
    education: {
      type: "array",
      items: {
        type: "object",
        properties: {
          institution: { type: ["string", "null"] },
          degree: { type: ["string", "null"] },
          field: { type: ["string", "null"] },
          start_year: { type: ["string", "null"] },
          end_year: { type: ["string", "null"] },
          grade: { type: ["string", "null"] },
        },
        required: [
          "institution",
          "degree",
          "field",
          "start_year",
          "end_year",
          "grade",
        ],
      },
    },
    projects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: ["string", "null"] },
          tech_stack: {
            type: "array",
            items: { type: "string" },
          },
          description: { type: ["string", "null"] },
          highlights: {
            type: "array",
            items: { type: "string" },
          },
          url: { type: ["string", "null"] },
        },
        required: ["title", "tech_stack", "description", "highlights"],
      },
    },
    certifications: {
      type: "array",
      items: { type: "string" },
    },
    languages: {
      type: "array",
      items: { type: "string" },
    },
    parse_confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
    },
    formatting_warnings: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: [
    "full_name",
    "email",
    "phone",
    "location",
    "links",
    "summary",
    "total_experience_years",
    "hard_skills",
    "soft_skills",
    "experience",
    "education",
    "projects",
    "certifications",
    "languages",
    "parse_confidence",
    "formatting_warnings",
  ],
};

export const GEMINI_OCR_RESUME_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    raw_text: { type: "string" },
    ...(GEMINI_RESUME_JSON_SCHEMA.properties as Record<string, unknown>),
  },
  required: [
    "raw_text",
    ...(GEMINI_RESUME_JSON_SCHEMA.required as string[]),
  ],
};

export function getResumeExtension(fileName: string): ".pdf" | ".docx" | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return ".pdf";
  if (lower.endsWith(".docx")) return ".docx";
  return null;
}

export function getCanonicalMimeType(fileName: string): string | null {
  const ext = getResumeExtension(fileName);
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".docx") {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return null;
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "resume";
  const ext = getResumeExtension(base) ?? "";
  const stem = ext ? base.slice(0, -ext.length) : base;
  const cleanedStem = stem
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, 80);

  return `${cleanedStem || "resume"}${ext}`;
}

export function buildStoragePath(
  userId: string,
  batchIdOrSingle: string,
  fileUuid: string,
  originalFileName: string
): string {
  const safeName = sanitizeFileName(originalFileName);
  return `${userId}/${batchIdOrSingle}/${fileUuid}_${safeName}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
