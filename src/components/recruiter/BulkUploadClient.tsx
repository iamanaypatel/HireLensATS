"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CopyX,
  Eye,
  FileArchive,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AnalysisReport, Job } from "@/types/database";
import {
  DEFAULT_QUEUE_CONCURRENCY,
  MAX_BATCH_FILES,
  MAX_RESUME_FILE_SIZE_BYTES,
  buildStoragePath,
  formatBytes,
  getCanonicalMimeType,
  getResumeExtension,
  sanitizeFileName,
  type ParsedResume,
} from "@/types/resume";
import { computeFileSha256 } from "@/lib/upload/hash";
import {
  extractResumesFromZip,
  type SkippedZipEntry,
} from "@/lib/upload/zip-extractor";
import { runParseQueue } from "@/lib/upload/queue";
import { CreateJobDialog } from "@/components/recruiter/CreateJobDialog";
import { ResumeDetailSheet } from "@/components/resumes/ResumeDetailSheet";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type UploadItemStatus =
  | "ready"
  | "duplicate"
  | "too_large"
  | "unsupported"
  | "uploading"
  | "queued"
  | "parsing"
  | "scoring"
  | "completed"
  | "failed";

interface UploadItem {
  localId: string;
  file: File;
  fileName: string;
  fileSize: number;
  fileType: "PDF" | "DOCX" | "ZIP" | "OTHER";
  hash: string | null;
  status: UploadItemStatus;
  reason?: string;
  resumeId?: string;
  parsed?: ParsedResume;
  report?: AnalysisReport;
  embeddingWarning?: string;
  sourceZip?: string;
}

interface ExistingJobResume {
  id: string;
  file_name: string;
  file_size_bytes: number;
  file_hash_sha256: string | null;
  processing_status: string;
  created_at: string;
  report?: {
    overall_ats_score: number | null;
    is_auto_shortlisted: boolean;
  } | null;
}

interface BulkUploadClientProps {
  recruiterId: string;
  initialJobs: Job[];
  defaultJobId?: string | null;
}

function StatusPill({
  status,
  reason,
}: {
  status: UploadItemStatus;
  reason?: string;
}) {
  switch (status) {
    case "ready":
      return <Badge variant="default">Ready</Badge>;
    case "uploading":
      return (
        <Badge variant="default">
          <Loader2 className="h-3 w-3 animate-spin" />
          Uploading
        </Badge>
      );
    case "queued":
      return <Badge variant="secondary">Queued</Badge>;
    case "parsing":
      return (
        <Badge variant="warning">
          <Loader2 className="h-3 w-3 animate-spin" />
          Parsing
        </Badge>
      );
    case "scoring":
      return (
        <Badge variant="default">
          <Sparkles className="h-3 w-3 animate-pulse" />
          Scoring
        </Badge>
      );
    case "completed":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          Completed
        </Badge>
      );
    case "duplicate":
      return (
        <Badge variant="warning" title={reason}>
          <CopyX className="h-3 w-3" />
          Duplicate
        </Badge>
      );
    case "too_large":
    case "unsupported":
    case "failed":
      return (
        <Badge variant="destructive" title={reason}>
          <XCircle className="h-3 w-3" />
          {status === "too_large"
            ? "Too Large"
            : status === "unsupported"
              ? "Unsupported"
              : "Failed"}
        </Badge>
      );
  }
}

export function BulkUploadClient({
  recruiterId,
  initialJobs,
  defaultJobId,
}: BulkUploadClientProps) {
  const [jobs, setJobs] = React.useState<Job[]>(initialJobs);
  const [selectedJobId, setSelectedJobId] = React.useState<string>(() => {
    if (defaultJobId && initialJobs.some((j) => j.id === defaultJobId)) {
      return defaultJobId;
    }
    return initialJobs[0]?.id ?? "";
  });

  const [existingHashes, setExistingHashes] = React.useState<Set<string>>(
    () => new Set()
  );
  const [existingResumes, setExistingResumes] = React.useState<
    ExistingJobResume[]
  >([]);
  const [loadingHashes, setLoadingHashes] = React.useState(false);

  const [items, setItems] = React.useState<UploadItem[]>([]);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [zipSkipped, setZipSkipped] = React.useState<SkippedZipEntry[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [preparing, setPreparing] = React.useState(false);
  const [running, setRunning] = React.useState(false);
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const [batchId, setBatchId] = React.useState<string | null>(null);
  const [inspectResumeId, setInspectResumeId] = React.useState<string | null>(
    null
  );
  const [inspectOpen, setInspectOpen] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const toggleExpand = (localId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(localId)) next.delete(localId);
      else next.add(localId);
      return next;
    });
  };

  const refreshExistingResumes = React.useCallback(async (jobId: string) => {
    if (!jobId) {
      setExistingHashes(new Set());
      setExistingResumes([]);
      return;
    }
    setLoadingHashes(true);
    try {
      const supabase = createClient();
      const [resumesRes, reportsRes] = await Promise.all([
        supabase
          .from("resumes")
          .select(
            "id, file_name, file_size_bytes, file_hash_sha256, processing_status, created_at"
          )
          .eq("job_id", jobId)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("analysis_reports")
          .select("resume_id, overall_ats_score, is_auto_shortlisted")
          .eq("job_id", jobId),
      ]);

      if (resumesRes.error) {
        throw new Error(resumesRes.error.message);
      }

      const reportMap = new Map<
        string,
        { overall_ats_score: number | null; is_auto_shortlisted: boolean }
      >();
      for (const r of reportsRes.data ?? []) {
        reportMap.set(r.resume_id, {
          overall_ats_score: r.overall_ats_score,
          is_auto_shortlisted: r.is_auto_shortlisted,
        });
      }

      const rows = (resumesRes.data ?? []).map((row) => ({
        ...row,
        report: reportMap.get(row.id) ?? null,
      }));
      setExistingResumes(rows);

      const hashes = new Set<string>();
      for (const row of rows) {
        if (row.file_hash_sha256) hashes.add(row.file_hash_sha256);
      }
      setExistingHashes(hashes);
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? err.message
          : "Failed to load existing resumes for duplicate detection."
      );
    } finally {
      setLoadingHashes(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshExistingResumes(selectedJobId);
  }, [selectedJobId, refreshExistingResumes]);

  React.useEffect(() => {
    setItems((prev) => {
      if (prev.length === 0) return prev;
      const seen = new Set<string>(existingHashes);
      let changed = false;

      const next = prev.map((item) => {
        if (item.status !== "ready" && item.status !== "duplicate") {
          return item;
        }
        if (!item.hash) return item;
        if (seen.has(item.hash)) {
          if (item.status !== "duplicate") {
            changed = true;
            return {
              ...item,
              status: "duplicate" as const,
              reason: existingHashes.has(item.hash)
                ? "Already uploaded to this job"
                : "Duplicate within selected batch",
            };
          }
          return item;
        }
        seen.add(item.hash);
        if (item.status === "duplicate") {
          changed = true;
          return { ...item, status: "ready" as const, reason: undefined };
        }
        return item;
      });

      return changed ? next : prev;
    });
  }, [existingHashes]);

  async function handleFilesSelected(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setBannerError(null);
    setPreparing(true);
    setZipSkipped([]);

    try {
      const candidateFiles: Array<{ file: File; sourceZip?: string }> = [];
      const skippedEntries: SkippedZipEntry[] = [];

      for (const rawFile of incoming) {
        const lower = rawFile.name.toLowerCase();
        if (lower.endsWith(".zip")) {
          const zipResult = await extractResumesFromZip(rawFile, {
            maxFiles: MAX_BATCH_FILES,
            maxFileSizeBytes: MAX_RESUME_FILE_SIZE_BYTES,
          });
          skippedEntries.push(...zipResult.skipped);
          for (const extracted of zipResult.files) {
            candidateFiles.push({ file: extracted, sourceZip: rawFile.name });
          }
        } else {
          candidateFiles.push({ file: rawFile });
        }
      }

      const existingStagedCount = items.filter(
        (i) => i.status === "ready" || i.status === "duplicate"
      ).length;
      const remainingSlots = Math.max(0, MAX_BATCH_FILES - existingStagedCount);

      const seenHashes = new Set<string>(existingHashes);
      for (const item of items) {
        if (item.hash) seenHashes.add(item.hash);
      }

      const newItems: UploadItem[] = [];
      let acceptedCount = 0;

      for (const { file, sourceZip } of candidateFiles) {
        const localId = crypto.randomUUID();
        const ext = getResumeExtension(file.name);
        const fileType: UploadItem["fileType"] =
          ext === ".pdf" ? "PDF" : ext === ".docx" ? "DOCX" : "OTHER";

        if (!ext) {
          newItems.push({
            localId,
            file,
            fileName: file.name,
            fileSize: file.size,
            fileType,
            hash: null,
            status: "unsupported",
            reason: "Only .pdf, .docx, or .zip archives are accepted.",
            sourceZip,
          });
          continue;
        }

        if (file.size === 0 || file.size > MAX_RESUME_FILE_SIZE_BYTES) {
          newItems.push({
            localId,
            file,
            fileName: file.name,
            fileSize: file.size,
            fileType,
            hash: null,
            status: file.size === 0 ? "unsupported" : "too_large",
            reason:
              file.size === 0
                ? "File is empty (0 bytes)."
                : `File exceeds ${formatBytes(MAX_RESUME_FILE_SIZE_BYTES)} limit.`,
            sourceZip,
          });
          continue;
        }

        if (acceptedCount >= remainingSlots) {
          skippedEntries.push({
            name: file.name,
            reason: `Batch cap reached (${MAX_BATCH_FILES} files max).`,
          });
          continue;
        }

        const hash = await computeFileSha256(file);
        const isDuplicate = seenHashes.has(hash);
        if (!isDuplicate) {
          seenHashes.add(hash);
          acceptedCount += 1;
        }

        newItems.push({
          localId,
          file,
          fileName: file.name,
          fileSize: file.size,
          fileType,
          hash,
          status: isDuplicate ? "duplicate" : "ready",
          reason: isDuplicate
            ? existingHashes.has(hash)
              ? "Already uploaded to this job"
              : "Duplicate within selected batch"
            : undefined,
          sourceZip,
        });
      }

      if (skippedEntries.length > 0) {
        setZipSkipped(skippedEntries);
      }

      setItems((prev) => [...prev, ...newItems]);
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? `Failed to inspect files: ${err.message}`
          : "Could not process selected files."
      );
    } finally {
      setPreparing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function updateItem(localId: string, patch: Partial<UploadItem>) {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      )
    );
  }

  function updateItemByResumeId(resumeId: string, patch: Partial<UploadItem>) {
    setItems((prev) =>
      prev.map((item) =>
        item.resumeId === resumeId ? { ...item, ...patch } : item
      )
    );
  }

  async function handleStartUploadAndParse() {
    if (!selectedJobId) {
      setBannerError("Please select or create an active job first.");
      return;
    }

    const readyItems = items.filter((i) => i.status === "ready");
    if (readyItems.length === 0) {
      setBannerError(
        "There are no valid, non-duplicate files ready to upload."
      );
      return;
    }

    setBannerError(null);
    setRunning(true);

    try {
      const supabase = createClient();

      const { data: batch, error: batchError } = await supabase
        .from("batch_uploads")
        .insert({
          job_id: selectedJobId,
          recruiter_id: recruiterId,
          total_files: readyItems.length,
          processed_files: 0,
          failed_files: 0,
          status: "queued",
        })
        .select("*")
        .single();

      if (batchError || !batch) {
        throw new Error(
          batchError?.message ?? "Failed to initialize upload batch."
        );
      }

      setBatchId(batch.id);

      const queuedResumeIds: string[] = [];
      let uploadCursor = 0;

      const uploadWorker = async () => {
        while (uploadCursor < readyItems.length) {
          const idx = uploadCursor;
          uploadCursor += 1;
          const item = readyItems[idx];
          if (!item) continue;

          updateItem(item.localId, { status: "uploading", reason: undefined });

          const fileUuid = crypto.randomUUID();
          const storagePath = buildStoragePath(
            recruiterId,
            batch.id,
            fileUuid,
            item.fileName
          );
          const contentType =
            getCanonicalMimeType(item.fileName) ?? "application/octet-stream";

          const { error: storageError } = await supabase.storage
            .from("resumes")
            .upload(storagePath, item.file, {
              contentType,
              upsert: false,
            });

          if (storageError) {
            updateItem(item.localId, {
              status: "failed",
              reason: `Storage upload failed: ${storageError.message}`,
            });
            continue;
          }

          const { data: inserted, error: dbError } = await supabase
            .from("resumes")
            .insert({
              owner_id: recruiterId,
              job_id: selectedJobId,
              batch_id: batch.id,
              file_name: sanitizeFileName(item.fileName),
              file_path: storagePath,
              file_size_bytes: item.fileSize,
              file_hash_sha256: item.hash,
              processing_status: "queued",
            })
            .select("id")
            .single();

          if (dbError || !inserted) {
            await supabase.storage.from("resumes").remove([storagePath]);

            if (dbError?.code === "23505") {
              updateItem(item.localId, {
                status: "duplicate",
                reason: "Already exists in this job (SHA-256 unique match).",
              });
            } else {
              updateItem(item.localId, {
                status: "failed",
                reason: dbError?.message ?? "Failed to insert resume record.",
              });
            }
            continue;
          }

          queuedResumeIds.push(inserted.id);
          updateItem(item.localId, {
            resumeId: inserted.id,
            status: "queued",
            reason: undefined,
          });
        }
      };

      const uploadWorkers = Math.min(
        DEFAULT_QUEUE_CONCURRENCY,
        readyItems.length
      );
      await Promise.all(
        Array.from({ length: uploadWorkers }, () => uploadWorker())
      );

      if (queuedResumeIds.length !== readyItems.length) {
        await supabase
          .from("batch_uploads")
          .update({
            total_files: queuedResumeIds.length,
            status: queuedResumeIds.length > 0 ? "queued" : "completed",
          })
          .eq("id", batch.id);
      }

      if (queuedResumeIds.length === 0) {
        return;
      }

      // Chained 3-worker queue: Parse -> Score -> Complete
      await runParseQueue(queuedResumeIds, {
        concurrency: DEFAULT_QUEUE_CONCURRENCY,
        maxRetries: 2,
        scoreWithJobId: selectedJobId,
        onItemStatus: (resumeId, update) => {
          updateItemByResumeId(resumeId, {
            status: update.status,
            reason: update.error,
            parsed: update.parsed,
            report: update.report,
            embeddingWarning: update.embeddingWarning,
          });
        },
      });

      await refreshExistingResumes(selectedJobId);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Bulk upload workflow failed."
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleRetryFailed() {
    const ids = items
      .filter((i) => i.status === "failed" && Boolean(i.resumeId))
      .map((i) => i.resumeId)
      .filter((id): id is string => Boolean(id));

    if (ids.length === 0) return;

    setBannerError(null);
    setRunning(true);
    try {
      for (const id of ids) {
        updateItemByResumeId(id, { status: "queued", reason: undefined });
      }
      await runParseQueue(ids, {
        concurrency: DEFAULT_QUEUE_CONCURRENCY,
        maxRetries: 2,
        scoreWithJobId: selectedJobId,
        onItemStatus: (resumeId, update) => {
          updateItemByResumeId(resumeId, {
            status: update.status,
            reason: update.error,
            parsed: update.parsed,
            report: update.report,
            embeddingWarning: update.embeddingWarning,
          });
        },
      });
      await refreshExistingResumes(selectedJobId);
    } finally {
      setRunning(false);
    }
  }

  const readyCount = items.filter((i) => i.status === "ready").length;
  const duplicateCount = items.filter((i) => i.status === "duplicate").length;
  const completedCount = items.filter((i) => i.status === "completed").length;
  const shortlistedInBatch = items.filter(
    (i) => i.report?.is_auto_shortlisted
  ).length;
  const failedParseCount = items.filter(
    (i) => i.status === "failed" && Boolean(i.resumeId)
  ).length;
  const invalidCount = items.filter(
    (i) =>
      i.status === "too_large" ||
      i.status === "unsupported" ||
      (i.status === "failed" && !i.resumeId)
  ).length;
  const inFlightCount = items.filter(
    (i) =>
      i.status === "uploading" ||
      i.status === "queued" ||
      i.status === "parsing" ||
      i.status === "scoring"
  ).length;

  const pipelineTotal = completedCount + failedParseCount + inFlightCount;
  const progressPct =
    pipelineTotal > 0
      ? ((completedCount + failedParseCount) / pipelineTotal) * 100
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Bulk Upload &amp; Hybrid Scoring
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Direct Storage upload → Structured Parsing → Hybrid ATS Scoring
            (deterministic + Gemini rubric + pgvector similarity) at 3x
            concurrency.
          </p>
        </div>

        <CreateJobDialog
          recruiterId={recruiterId}
          triggerLabel="+ Create Job"
          triggerVariant="outline"
          onCreated={(job) => {
            setJobs((prev) => [job, ...prev]);
            setSelectedJobId(job.id);
          }}
        />
      </div>

      {bannerError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      ) : null}

      {/* Active Job Selector */}
      <Card>
        <CardContent className="p-5">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="active-job-select"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Target Job Requisition
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                id="active-job-select"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                disabled={running}
                className="h-10 w-full max-w-md rounded-lg border border-input bg-card px-3 text-sm text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:opacity-60"
              >
                {jobs.length === 0 ? (
                  <option value="">No active jobs — create one first</option>
                ) : null}
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} (cutoff ≥ {job.auto_shortlist_cutoff})
                  </option>
                ))}
              </select>
              {loadingHashes ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Syncing job hashes...
                </span>
              ) : selectedJobId ? (
                <Badge variant="outline" className="font-mono text-[11px]">
                  {existingHashes.size} existing hash
                  {existingHashes.size === 1 ? "" : "es"} indexed
                </Badge>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!running) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!running && e.dataTransfer.files?.length) {
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className={cn(
          "relative rounded-2xl border-2 border-dashed p-10 text-center transition-[transform,border-color,background-color,box-shadow] duration-200",
          isDragging
            ? "scale-[1.01] border-primary bg-indigo-50/70 ring-4 ring-primary/15 shadow-lg dark:bg-indigo-500/10 dark:ring-primary/20"
            : "border-border bg-card hover:border-primary/50 hover:bg-muted/40",
          running && "pointer-events-none opacity-70"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.zip,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFilesSelected(e.target.files);
            }
          }}
        />

        <div
          className={cn(
            "mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border border-indigo-200/70 bg-indigo-50 text-primary transition-transform duration-200 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300",
            isDragging && "scale-110"
          )}
        >
          {preparing ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <h3 className="text-base font-semibold text-foreground">
          {preparing
            ? "Unpacking archive & computing SHA-256 hashes..."
            : "Drop 50+ PDF / DOCX resumes or a .ZIP archive here"}
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Direct browser upload to private Supabase Storage (max 5 MB/file, up
          to {MAX_BATCH_FILES} files), chained straight into parse + hybrid ATS
          scoring.
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {["PDF", "DOCX", "ZIP"].map((type) => (
            <Badge key={type} variant="outline" className="font-mono text-[10px]">
              .{type}
            </Badge>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={preparing || running}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileArchive className="h-4 w-4" />
            Choose Files or ZIP
          </Button>
          <Button
            type="button"
            disabled={
              preparing || running || !selectedJobId || readyCount === 0
            }
            onClick={() => void handleStartUploadAndParse()}
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Parsing &amp; Scoring...
              </>
            ) : (
              <>
                Upload, Parse &amp; Score ({readyCount})
              </>
            )}
          </Button>
        </div>
      </div>

      {zipSkipped.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-semibold">
            {zipSkipped.length} archive entr
            {zipSkipped.length === 1 ? "y" : "ies"} skipped during ZIP
            extraction
          </p>
          <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-amber-800 dark:text-amber-300/90">
            {zipSkipped.slice(0, 20).map((entry, idx) => (
              <li key={`${entry.name}-${idx}`}>
                <span className="font-mono">{entry.name}</span> — {entry.reason}
              </li>
            ))}
            {zipSkipped.length > 20 ? (
              <li>...and {zipSkipped.length - 20} more</li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {/* Live Progress Header + Results Table */}
      {items.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Batch Queue Progress
                  {batchId ? (
                    <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
                      #{batchId.slice(0, 8)}
                    </span>
                  ) : null}
                </CardTitle>
                <CardDescription className="mt-1">
                  Processed:{" "}
                  <strong className="font-mono text-foreground tabular-nums">
                    {completedCount} / {pipelineTotal || readyCount}
                  </strong>{" "}
                  · Shortlisted:{" "}
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {shortlistedInBatch}
                  </strong>{" "}
                  · Duplicates:{" "}
                  <strong className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                    {duplicateCount}
                  </strong>{" "}
                  · Failed:{" "}
                  <strong className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                    {failedParseCount + invalidCount}
                  </strong>
                  {inFlightCount > 0 ? (
                    <>
                      {" "}
                      · Active:{" "}
                      <strong className="text-primary tabular-nums">
                        {inFlightCount}
                      </strong>
                    </>
                  ) : null}
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                {failedParseCount > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={running}
                    onClick={() => void handleRetryFailed()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Failed ({failedParseCount})
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={running}
                  onClick={() => {
                    setItems([]);
                    setExpandedIds(new Set());
                    setZipSkipped([]);
                    setBatchId(null);
                  }}
                >
                  Clear List
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Segmented Queue Progress Bar (Queued / Parsing / Scoring / Done) */}
            <div className="space-y-1.5">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                {(() => {
                  const total = Math.max(1, pipelineTotal || readyCount);
                  const donePct = (completedCount / total) * 100;
                  const scoringNow = items.filter((i) => i.status === "scoring").length;
                  const parsingNow = items.filter(
                    (i) => i.status === "parsing" || i.status === "uploading"
                  ).length;
                  const failedPct = (failedParseCount / total) * 100;
                  return (
                    <>
                      <div
                        className="h-full bg-emerald-500 transition-[width] duration-300"
                        style={{ width: `${donePct}%` }}
                        title={`Done: ${completedCount}`}
                      />
                      <div
                        className="h-full bg-indigo-500 transition-[width] duration-300"
                        style={{ width: `${(scoringNow / total) * 100}%` }}
                        title={`Scoring: ${scoringNow}`}
                      />
                      <div
                        className="h-full bg-amber-500 transition-[width] duration-300"
                        style={{ width: `${(parsingNow / total) * 100}%` }}
                        title={`Parsing: ${parsingNow}`}
                      />
                      <div
                        className="h-full bg-rose-500 transition-[width] duration-300"
                        style={{ width: `${failedPct}%` }}
                        title={`Failed: ${failedParseCount}`}
                      />
                    </>
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
                  Queued {items.filter((i) => i.status === "queued" || i.status === "ready").length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Parsing {items.filter((i) => i.status === "parsing" || i.status === "uploading").length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  Scoring {items.filter((i) => i.status === "scoring").length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Done {completedCount}
                </span>
                <span className="ml-auto font-semibold text-foreground">
                  {Math.round(progressPct)}%
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">File Name</th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 font-medium">Size</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">ATS Score</th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {items.map((item) => {
                    const isExpanded = expandedIds.has(item.localId);
                    const scoreVal = item.report?.overall_ats_score;
                    const scoreTone =
                      typeof scoreVal === "number"
                        ? getScoreTone(scoreVal)
                        : null;

                    return (
                      <React.Fragment key={item.localId}>
                        <tr className="hover:bg-muted/40 transition-colors">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <div className="min-w-0">
                                <p className="max-w-[230px] truncate font-medium text-foreground">
                                  {item.fileName}
                                </p>
                                {item.reason ? (
                                  <p className="max-w-[280px] truncate text-[11px] text-muted-foreground">
                                    {item.reason}
                                  </p>
                                ) : item.embeddingWarning ? (
                                  <p className="max-w-[280px] truncate text-[11px] text-amber-600 dark:text-amber-400">
                                    {item.embeddingWarning}
                                  </p>
                                ) : item.sourceZip ? (
                                  <p className="text-[11px] text-muted-foreground/80">
                                    From {item.sourceZip}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge
                              variant="outline"
                              className="font-mono text-[10px]"
                            >
                              {item.fileType}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground tabular-nums">
                            {formatBytes(item.fileSize)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusPill
                              status={item.status}
                              reason={item.reason}
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            {typeof scoreVal === "number" && scoreTone ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant={scoreTone.badgeVariant}
                                  className="font-mono tabular-nums"
                                >
                                  {Math.round(scoreVal)} / 100
                                </Badge>
                                {item.report?.is_auto_shortlisted ? (
                                  <Badge
                                    variant="success"
                                    className="text-[10px]"
                                  >
                                    <Star className="h-2.5 w-2.5 fill-current" />
                                    Shortlisted
                                  </Badge>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {item.report ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => toggleExpand(item.localId)}
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                  Summary
                                </Button>
                              ) : null}
                              {item.resumeId &&
                              (item.status === "completed" ||
                                item.status === "failed") ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setInspectResumeId(item.resumeId ?? null);
                                    setInspectOpen(true);
                                  }}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Inspect
                                </Button>
                              ) : item.status === "ready" ||
                                item.status === "duplicate" ||
                                item.status === "too_large" ||
                                item.status === "unsupported" ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={running}
                                  aria-label={`Remove ${item.fileName}`}
                                  onClick={() =>
                                    setItems((prev) =>
                                      prev.filter(
                                        (x) => x.localId !== item.localId
                                      )
                                    )
                                  }
                                >
                                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400" />
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Quick Breakdown Row */}
                        {isExpanded && item.report ? (
                          <tr className="bg-muted/35">
                            <td colSpan={6} className="px-5 py-4">
                              <div className="space-y-3 text-xs">
                                {item.report.ai_summary ? (
                                  <p className="leading-relaxed text-muted-foreground">
                                    <strong className="text-foreground">
                                      AI Summary:
                                    </strong>{" "}
                                    {item.report.ai_summary}
                                  </p>
                                ) : null}
                                <div className="grid gap-3 md:grid-cols-2">
                                  <div>
                                    <p className="mb-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                                      Matched Skills (
                                      {item.report.matched_skills.length})
                                    </p>
                                    <div className="flex flex-wrap gap-1">
                                      {item.report.matched_skills.length > 0 ? (
                                        item.report.matched_skills.map((s) => (
                                          <Badge
                                            key={s}
                                            variant="success"
                                            className="text-[10px]"
                                          >
                                            {s}
                                          </Badge>
                                        ))
                                      ) : (
                                        <span className="text-muted-foreground">
                                          None
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div>
                                    <p className="mb-1.5 font-semibold text-rose-700 dark:text-rose-300">
                                      Missing Skills (
                                      {item.report.missing_skills.length})
                                    </p>
                                    <div className="flex flex-wrap gap-1">
                                      {item.report.missing_skills.length > 0 ? (
                                        item.report.missing_skills.map((s) => (
                                          <Badge
                                            key={s}
                                            variant="destructive"
                                            className="text-[10px]"
                                          >
                                            {s}
                                          </Badge>
                                        ))
                                      ) : (
                                        <span className="text-muted-foreground">
                                          None
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="grid gap-3 md:grid-cols-2">
                                  <div>
                                    <p className="mb-1 font-semibold text-foreground">
                                      Strengths
                                    </p>
                                    <ul className="space-y-1 text-muted-foreground">
                                      {item.report.strengths.map((st, idx) => (
                                        <li
                                          key={idx}
                                          className="flex items-start gap-1.5"
                                        >
                                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                          <span>{st}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div>
                                    <p className="mb-1 font-semibold text-foreground">
                                      Red Flags
                                    </p>
                                    {item.report.red_flags.length > 0 ? (
                                      <ul className="space-y-1 text-muted-foreground">
                                        {item.report.red_flags.map(
                                          (rf, idx) => (
                                            <li
                                              key={idx}
                                              className="flex items-start gap-1.5"
                                            >
                                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />
                                              <span>{rf}</span>
                                            </li>
                                          )
                                        )}
                                      </ul>
                                    ) : (
                                      <p className="text-emerald-600 dark:text-emerald-400">
                                        No major red flags flagged.
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Previously Uploaded Resumes for Selected Job */}
      {selectedJobId && existingResumes.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Previously Uploaded for This Job ({existingResumes.length})
            </CardTitle>
            <CardDescription>
              Inspect any parsed resume and its stored hybrid ATS score.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">File</th>
                    <th className="px-3 py-2 font-medium">Size</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">ATS Score</th>
                    <th className="px-4 py-2 font-medium text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {existingResumes.slice(0, 50).map((row) => {
                    const score = row.report?.overall_ats_score;
                    const tone =
                      typeof score === "number" ? getScoreTone(score) : null;
                    return (
                      <tr key={row.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-2 font-medium text-foreground">
                          <span className="block max-w-[240px] truncate">
                            {row.file_name}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                          {formatBytes(row.file_size_bytes)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              row.processing_status === "completed"
                                ? "success"
                                : row.processing_status === "failed"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {row.processing_status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2">
                          {typeof score === "number" && tone ? (
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={tone.badgeVariant}
                                className="font-mono text-[11px] tabular-nums"
                              >
                                {Math.round(score)}
                              </Badge>
                              {row.report?.is_auto_shortlisted ? (
                                <Badge variant="success" className="text-[10px]">
                                  Shortlisted
                                </Badge>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Unscored
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setInspectResumeId(row.id);
                              setInspectOpen(true);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <ResumeDetailSheet
        resumeId={inspectResumeId}
        open={inspectOpen}
        onOpenChange={setInspectOpen}
      />
    </div>
  );
}
