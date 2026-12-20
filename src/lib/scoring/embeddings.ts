import "server-only";

import {
  createGeminiClient,
  isRetryableGeminiError,
} from "@/lib/ai/gemini-fallback";
import type { ParsedResume } from "@/types/resume";

export const EMBEDDING_DIMENSIONS = 768;
const MAX_EMBEDDING_CHARS = 12_000;

// Uses `gemini-embedding-001` (current replacement for legacy `text-embedding-004` in @google/genai v3)
// configured to 768 dimensions to match `vector(768)` in 001_initial_schema.sql.
function getEmbeddingModel(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const cleaned = text.trim().slice(0, MAX_EMBEDDING_CHARS);
  if (!cleaned) {
    throw new Error("Cannot generate embedding for empty text.");
  }

  const ai = createGeminiClient();
  const model = getEmbeddingModel();

  // Keep embeddings on a single model so vector spaces match stored pgvector rows;
  // retry once on transient 503/429 errors without stalling serverless routes.
  let response;
  try {
    response = await ai.models.embedContent({
      model,
      contents: cleaned,
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });
  } catch (err) {
    if (!isRetryableGeminiError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 450));
    response = await ai.models.embedContent({
      model,
      contents: cleaned,
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });
  }

  const values = response.embeddings?.[0]?.values;
  if (!values || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional embedding, received ${values?.length ?? 0}.`
    );
  }

  return values.map((v) => (Number.isFinite(v) ? v : 0));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function similarityToPercent(similarity: number): number {
  const clamped = Math.max(0, Math.min(1, similarity));
  return Math.round(clamped * 10000) / 100;
}

export function formatVectorForPg(vector: number[]): string {
  return `[${vector.map((v) => (Number.isFinite(v) ? v.toFixed(6) : "0")).join(",")}]`;
}

export function parsePgVector(
  value: string | number[] | null | undefined
): number[] | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    return value.length === EMBEDDING_DIMENSIONS ? value : null;
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length === EMBEDDING_DIMENSIONS &&
      parsed.every((n) => typeof n === "number" && Number.isFinite(n))
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildJobEmbeddingText(job: {
  title: string;
  description: string;
  must_have_skills: string[];
  nice_to_have_skills?: string[];
  min_experience_years: number;
  education_requirement?: string | null;
}): string {
  const parts: string[] = [
    `Job Title: ${job.title}`,
    job.min_experience_years > 0
      ? `Minimum Experience: ${job.min_experience_years} years`
      : "Minimum Experience: Entry level / Fresher",
  ];
  if (job.education_requirement) {
    parts.push(`Education Requirement: ${job.education_requirement}`);
  }
  if (job.must_have_skills.length > 0) {
    parts.push(`Must-Have Skills: ${job.must_have_skills.join(", ")}`);
  }
  if (job.nice_to_have_skills && job.nice_to_have_skills.length > 0) {
    parts.push(`Nice-to-Have Skills: ${job.nice_to_have_skills.join(", ")}`);
  }
  if (job.description.trim()) {
    parts.push(`Description:\n${job.description.trim()}`);
  }
  return parts.join("\n");
}

export function buildResumeEmbeddingText(
  parsed: ParsedResume,
  rawText?: string | null
): string {
  const parts: string[] = [];
  if (parsed.summary) {
    parts.push(`Summary: ${parsed.summary}`);
  }
  if (parsed.hard_skills.length > 0) {
    parts.push(`Technical Skills: ${parsed.hard_skills.join(", ")}`);
  }
  if (parsed.soft_skills.length > 0) {
    parts.push(`Soft Skills: ${parsed.soft_skills.join(", ")}`);
  }
  if (parsed.experience.length > 0) {
    const expLines = parsed.experience.map((e) => {
      const header = [e.role, e.company].filter(Boolean).join(" at ");
      const bullets = e.highlights.slice(0, 5).join(" ");
      return `${header}: ${bullets}`.trim();
    });
    parts.push(`Experience:\n${expLines.join("\n")}`);
  }
  if (parsed.projects.length > 0) {
    const projLines = parsed.projects.map((p) => {
      const tech = p.tech_stack.length > 0 ? `(${p.tech_stack.join(", ")})` : "";
      return `${p.title ?? "Project"} ${tech}: ${p.description ?? ""} ${p.highlights.slice(0, 3).join(" ")}`.trim();
    });
    parts.push(`Projects:\n${projLines.join("\n")}`);
  }
  if (parsed.education.length > 0) {
    const eduLines = parsed.education.map((e) =>
      [e.degree, e.field, e.institution].filter(Boolean).join(" - ")
    );
    parts.push(`Education: ${eduLines.join("; ")}`);
  }
  if (parsed.certifications.length > 0) {
    parts.push(`Certifications: ${parsed.certifications.join(", ")}`);
  }

  const structured = parts.join("\n").trim();
  if (structured.length >= 60) {
    return structured;
  }
  return (rawText ?? structured).trim();
}
