import "server-only";

import mammoth from "mammoth";
import { extractText } from "unpdf";
import { getResumeExtension } from "@/types/resume";

export interface ExtractedDocumentText {
  text: string;
  fileType: "pdf" | "docx";
  totalPages?: number;
  extractionError?: string;
}

/**
 * Normalizes line breaks, removes null bytes (rejected by Postgres text columns),
 * and trims redundant blank lines while preserving section structure.
 */
export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts raw text from PDF (via serverless-safe `unpdf`) or DOCX (via `mammoth`).
 * Always clones the Uint8Array passed to PDF.js so the caller's bytes stay intact
 * in case Gemini OCR fallback is needed.
 */
export async function extractTextFromResumeBytes(
  bytes: Uint8Array,
  fileName: string
): Promise<ExtractedDocumentText> {
  const ext = getResumeExtension(fileName);
  if (!ext) {
    throw new Error(`Unsupported resume file extension for "${fileName}".`);
  }

  if (ext === ".docx") {
    const result = await mammoth.extractRawText({
      buffer: Buffer.from(bytes),
    });
    return {
      text: cleanExtractedText(result.value ?? ""),
      fileType: "docx",
    };
  }

  try {
    // Pass a defensive copy so PDF.js worker transfer cannot detach `bytes`.
    const pdfCopy = new Uint8Array(bytes);
    const result = await extractText(pdfCopy, { mergePages: true });
    const merged = Array.isArray(result.text)
      ? result.text.join("\n\n")
      : result.text;

    return {
      text: cleanExtractedText(merged ?? ""),
      fileType: "pdf",
      totalPages: result.totalPages,
    };
  } catch (err) {
    // Caller may fall back to Gemini multimodal OCR when PDF text layer fails.
    return {
      text: "",
      fileType: "pdf",
      extractionError:
        err instanceof Error ? err.message : "PDF text-layer extraction failed.",
    };
  }
}
