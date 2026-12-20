import JSZip from "jszip";
import {
  MAX_BATCH_FILES,
  MAX_RESUME_FILE_SIZE_BYTES,
  getCanonicalMimeType,
  getResumeExtension,
} from "@/types/resume";

export interface SkippedZipEntry {
  name: string;
  reason: string;
}

export interface ZipExtractionResult {
  files: File[];
  skipped: SkippedZipEntry[];
  totalEntriesInspected: number;
}

function isIgnoredSystemPath(entryName: string): boolean {
  const segments = entryName.split(/[/\\]/).filter(Boolean);
  return segments.some(
    (segment) =>
      segment === "__MACOSX" ||
      segment === "Thumbs.db" ||
      segment === "desktop.ini" ||
      segment.startsWith(".")
  );
}

/**
 * Unpacks a .zip archive entirely in the browser using JSZip.
 * Filters strictly to .pdf and .docx resumes, skips macOS metadata / dotfiles,
 * enforces a per-file size cap (default 5 MB) and batch file count cap.
 */
export async function extractResumesFromZip(
  zipFile: File,
  options?: {
    maxFiles?: number;
    maxFileSizeBytes?: number;
  }
): Promise<ZipExtractionResult> {
  const maxFiles = options?.maxFiles ?? MAX_BATCH_FILES;
  const maxFileSizeBytes =
    options?.maxFileSizeBytes ?? MAX_RESUME_FILE_SIZE_BYTES;

  const arrayBuffer = await zipFile.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const files: File[] = [];
  const skipped: SkippedZipEntry[] = [];
  let totalEntriesInspected = 0;

  const entries = Object.values(zip.files);

  for (const entry of entries) {
    if (entry.dir) continue;
    totalEntriesInspected += 1;

    if (isIgnoredSystemPath(entry.name)) {
      skipped.push({ name: entry.name, reason: "System or hidden file" });
      continue;
    }

    const baseName = entry.name.split(/[/\\]/).pop() ?? entry.name;
    const ext = getResumeExtension(baseName);
    const mimeType = getCanonicalMimeType(baseName);

    if (!ext || !mimeType) {
      skipped.push({
        name: baseName,
        reason: "Unsupported format (only .pdf and .docx allowed)",
      });
      continue;
    }

    if (files.length >= maxFiles) {
      skipped.push({
        name: baseName,
        reason: `Batch limit exceeded (max ${maxFiles} resumes)`,
      });
      continue;
    }

    // Best-effort guard against ZIP bombs before inflating full bytes.
    const internalData = (
      entry as unknown as { _data?: { uncompressedSize?: number } }
    )._data;
    if (
      typeof internalData?.uncompressedSize === "number" &&
      internalData.uncompressedSize > maxFileSizeBytes
    ) {
      skipped.push({
        name: baseName,
        reason: "Exceeds 5 MB per-file limit",
      });
      continue;
    }

    const blob = await entry.async("blob");
    if (blob.size === 0) {
      skipped.push({ name: baseName, reason: "Empty file (0 bytes)" });
      continue;
    }

    if (blob.size > maxFileSizeBytes) {
      skipped.push({
        name: baseName,
        reason: "Exceeds 5 MB per-file limit",
      });
      continue;
    }

    files.push(
      new File([blob], baseName, {
        type: mimeType,
        lastModified: entry.date ? entry.date.getTime() : Date.now(),
      })
    );
  }

  return { files, skipped, totalEntriesInspected };
}
