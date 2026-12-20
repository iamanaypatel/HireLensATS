"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  buildStoragePath,
  formatBytes,
  getCanonicalMimeType,
  getResumeExtension,
  sanitizeFileName,
  type ParsedResume,
} from "@/types/resume";
import { computeFileSha256 } from "@/lib/upload/hash";
import { parseSingleResume } from "@/lib/upload/queue";
import { ParsedResumeView } from "@/components/resumes/ParsedResumeView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type UploadStage = "idle" | "hashing" | "uploading" | "parsing" | "completed" | "failed";

const STAGE_PROGRESS: Record<UploadStage, number> = {
  idle: 0,
  hashing: 20,
  uploading: 45,
  parsing: 78,
  completed: 100,
  failed: 100,
};

const STAGE_LABEL: Record<UploadStage, string> = {
  idle: "Ready to upload",
  hashing: "Computing SHA-256 fingerprint...",
  uploading: "Uploading directly to private Supabase Storage...",
  parsing: "Extracting text & parsing structured JSON with Gemini...",
  completed: "Parsing complete",
  failed: "Parsing failed",
};

interface SingleAnalyzeClientProps {
  userId: string;
}

export function SingleAnalyzeClient({ userId }: SingleAnalyzeClientProps) {
  const [stage, setStage] = React.useState<UploadStage>("idle");
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [fileSize, setFileSize] = React.useState<number | null>(null);
  const [parsed, setParsed] = React.useState<ParsedResume | null>(null);
  const [signedUrl, setSignedUrl] = React.useState<string | null>(null);
  const [duplicateNotice, setDuplicateNotice] = React.useState<{
    existingId: string;
    existingName: string;
  } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  async function processFile(file: File, allowDuplicate = false) {
    setError(null);
    setDuplicateNotice(null);
    setParsed(null);
    setSignedUrl(null);
    setFileName(file.name);
    setFileSize(file.size);

    const ext = getResumeExtension(file.name);
    if (!ext) {
      setError("Please upload a .pdf or .docx resume file.");
      setStage("failed");
      return;
    }

    if (file.size === 0 || file.size > MAX_RESUME_FILE_SIZE_BYTES) {
      setError(
        file.size === 0
          ? "The selected file is empty (0 bytes)."
          : `File exceeds the ${formatBytes(MAX_RESUME_FILE_SIZE_BYTES)} limit.`
      );
      setStage("failed");
      return;
    }

    try {
      const supabase = createClient();

      // 1. Compute SHA-256 hash
      setStage("hashing");
      const hash = await computeFileSha256(file);

      if (!allowDuplicate) {
        const { data: existing } = await supabase
          .from("resumes")
          .select("id, file_name, processing_status")
          .eq("owner_id", userId)
          .is("job_id", null)
          .eq("file_hash_sha256", hash)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existing && existing.processing_status === "completed") {
          setDuplicateNotice({
            existingId: existing.id,
            existingName: existing.file_name,
          });
          setStage("idle");
          return;
        }
      }

      // 2. Upload directly browser -> Supabase Storage private bucket
      setStage("uploading");
      const fileUuid = crypto.randomUUID();
      const storagePath = buildStoragePath(userId, "single", fileUuid, file.name);
      const contentType =
        getCanonicalMimeType(file.name) ?? "application/octet-stream";

      const { error: uploadError } = await supabase.storage
        .from("resumes")
        .upload(storagePath, file, {
          contentType,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      // 3. Insert resumes row (job_id = null)
      const { data: row, error: dbError } = await supabase
        .from("resumes")
        .insert({
          owner_id: userId,
          job_id: null,
          batch_id: null,
          file_name: sanitizeFileName(file.name),
          file_path: storagePath,
          file_size_bytes: file.size,
          file_hash_sha256: hash,
          processing_status: "queued",
        })
        .select("id")
        .single();

      if (dbError || !row) {
        await supabase.storage.from("resumes").remove([storagePath]);
        throw new Error(dbError?.message ?? "Failed to create resume record.");
      }

      // 4. Call POST /api/resumes/parse
      setStage("parsing");
      const result = await parseSingleResume(row.id, { maxRetries: 1 });
      setParsed(result.parsed);
      setStage("completed");

      // Fetch short-lived signed preview URL for the original file.
      const detailRes = await fetch(`/api/resumes/${row.id}`);
      if (detailRes.ok) {
        const detail = (await detailRes.json().catch(() => null)) as {
          signedUrl?: string | null;
        } | null;
        setSignedUrl(detail?.signedUrl ?? null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing your resume."
      );
      setStage("failed");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function loadExistingReport(existingId: string) {
    setError(null);
    setDuplicateNotice(null);
    setStage("parsing");
    try {
      const res = await fetch(`/api/resumes/${existingId}`);
      const payload = (await res.json().catch(() => null)) as {
        resume?: { file_name: string; parsed_json: ParsedResume | null };
        signedUrl?: string | null;
        error?: string;
      } | null;
      if (!res.ok || !payload?.resume?.parsed_json) {
        throw new Error(payload?.error ?? "Could not load existing report.");
      }
      setFileName(payload.resume.file_name);
      setParsed(payload.resume.parsed_json);
      setSignedUrl(payload.signedUrl ?? null);
      setStage("completed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report.");
      setStage("failed");
    }
  }

  const isBusy =
    stage === "hashing" || stage === "uploading" || stage === "parsing";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="success" className="mb-2">
            Phase 2 · Smart Parsing Live
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Analyze Resume
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload a PDF or DOCX resume directly to private storage for
            structured extraction and ATS formatting diagnostics.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild className="w-fit">
          <Link href="/candidate/reports">
            Past Reports
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isBusy) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (!isBusy && dropped) {
            void processFile(dropped);
          }
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-10 text-center transition-all",
          isDragging
            ? "border-primary bg-indigo-50/70"
            : "border-slate-300 bg-white hover:border-indigo-300 hover:bg-slate-50/60",
          isBusy && "pointer-events-none opacity-80"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected) {
              void processFile(selected);
            }
          }}
        />

        <div className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-primary">
          {isBusy ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : stage === "completed" ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <h3 className="text-base font-semibold text-slate-900">
          {isBusy
            ? STAGE_LABEL[stage]
            : "Drop your resume here (.pdf or .docx)"}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          Maximum 5 MB. Scanned or image-based PDFs automatically trigger Gemini
          OCR fallback.
        </p>

        <div className="mt-5 flex justify-center">
          <Button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileText className="h-4 w-4" />
            {parsed ? "Upload Another Resume" : "Select Resume File"}
          </Button>
        </div>

        {stage !== "idle" ? (
          <div className="mx-auto mt-6 max-w-md space-y-2 text-left">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="truncate font-medium">
                {fileName}
                {fileSize ? ` (${formatBytes(fileSize)})` : ""}
              </span>
              <span className="shrink-0 font-mono">{STAGE_PROGRESS[stage]}%</span>
            </div>
            <Progress
              value={STAGE_PROGRESS[stage]}
              indicatorClassName={
                stage === "failed"
                  ? "bg-rose-500"
                  : stage === "completed"
                    ? "bg-emerald-600"
                    : "bg-primary"
              }
            />
          </div>
        ) : null}
      </div>

      {/* Duplicate notice */}
      {duplicateNotice ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Exact duplicate detected</p>
              <p className="text-xs text-amber-800">
                You already parsed{" "}
                <span className="font-mono">{duplicateNotice.existingName}</span>{" "}
                with the exact same SHA-256 hash.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadExistingReport(duplicateNotice.existingId)}
          >
            View Existing Parse
          </Button>
        </div>
      ) : null}

      {/* Error alert */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Parsed Resume Preview */}
      {parsed ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-slate-900">
              Parsed Resume Preview
            </h3>
            <p className="text-xs text-slate-500">
              ATS scoring, bullet rewrites &amp; interview prep plug in during
              Phases 3–4.
            </p>
          </div>
          <ParsedResumeView
            parsed={parsed}
            fileName={fileName ?? undefined}
            signedUrl={signedUrl}
          />
        </div>
      ) : null}
    </div>
  );
}
