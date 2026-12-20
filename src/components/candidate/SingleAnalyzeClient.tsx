"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AnalysisReport } from "@/types/database";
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
import { parseSingleResume, scoreSingleResume } from "@/lib/upload/queue";
import { ParsedResumeView } from "@/components/resumes/ParsedResumeView";
import { ScoreBreakdownCard } from "@/components/resumes/ScoreBreakdownCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type UploadStage =
  | "idle"
  | "hashing"
  | "uploading"
  | "parsing"
  | "scoring"
  | "completed"
  | "failed";

const STAGE_PROGRESS: Record<UploadStage, number> = {
  idle: 0,
  hashing: 15,
  uploading: 35,
  parsing: 62,
  scoring: 85,
  completed: 100,
  failed: 100,
};

const STAGE_LABEL: Record<UploadStage, string> = {
  idle: "Ready to upload",
  hashing: "Computing SHA-256 fingerprint...",
  uploading: "Uploading directly to private Supabase Storage...",
  parsing: "Extracting text & parsing structured JSON...",
  scoring: "Running hybrid ATS scoring & semantic matching...",
  completed: "Audit & ATS scoring complete",
  failed: "Analysis failed",
};

interface SingleAnalyzeClientProps {
  userId: string;
}

export function SingleAnalyzeClient({ userId }: SingleAnalyzeClientProps) {
  const router = useRouter();
  const [stage, setStage] = React.useState<UploadStage>("idle");
  const [customJdText, setCustomJdText] = React.useState("");
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [fileSize, setFileSize] = React.useState<number | null>(null);
  const [parsed, setParsed] = React.useState<ParsedResume | null>(null);
  const [report, setReport] = React.useState<AnalysisReport | null>(null);
  const [embeddingWarning, setEmbeddingWarning] = React.useState<
    string | undefined
  >(undefined);
  const [signedUrl, setSignedUrl] = React.useState<string | null>(null);
  const [lastModeLabel, setLastModeLabel] = React.useState<string>(
    "General ATS Audit"
  );
  const [duplicateNotice, setDuplicateNotice] = React.useState<{
    existingId: string;
    existingName: string;
  } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const trimmedJd = customJdText.trim();
  const isJdMode = trimmedJd.length > 0;

  async function processFile(file: File, allowDuplicate = false) {
    setError(null);
    setDuplicateNotice(null);
    setParsed(null);
    setReport(null);
    setEmbeddingWarning(undefined);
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

      // 1. Parse resume
      setStage("parsing");
      const parseResult = await parseSingleResume(row.id, { maxRetries: 1 });
      setParsed(parseResult.parsed);

      // 2. Score resume (General ATS Audit or JD Match Analysis)
      setStage("scoring");
      const modeLabel = isJdMode ? "JD Match Analysis" : "General ATS Audit";
      setLastModeLabel(modeLabel);

      const scoreResult = await scoreSingleResume(
        {
          resume_id: row.id,
          job_id: null,
          custom_jd_text: isJdMode ? trimmedJd : null,
        },
        { maxRetries: 1 }
      );
      setReport(scoreResult.report);
      setEmbeddingWarning(scoreResult.embedding_warning);
      setStage("completed");

      // Navigate directly into the full AI Resume Studio workspace.
      router.push(`/candidate/reports/${scoreResult.report.id}`);
      return;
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

  async function runOnExisting(existingId: string, forceRescore: boolean) {
    setError(null);
    setDuplicateNotice(null);
    try {
      setStage("scoring");
      const detailRes = await fetch(`/api/resumes/${existingId}`);
      const payload = (await detailRes.json().catch(() => null)) as {
        resume?: { file_name: string; parsed_json: ParsedResume | null };
        report?: AnalysisReport | null;
        signedUrl?: string | null;
        error?: string;
      } | null;

      if (!detailRes.ok || !payload?.resume?.parsed_json) {
        throw new Error(payload?.error ?? "Could not load existing resume.");
      }

      setFileName(payload.resume.file_name);
      setParsed(payload.resume.parsed_json);
      setSignedUrl(payload.signedUrl ?? null);

      if (forceRescore || !payload.report) {
        const modeLabel = isJdMode ? "JD Match Analysis" : "General ATS Audit";
        setLastModeLabel(modeLabel);
        const scoreResult = await scoreSingleResume(
          {
            resume_id: existingId,
            job_id: null,
            custom_jd_text: isJdMode ? trimmedJd : null,
          },
          { maxRetries: 1 }
        );
        setReport(scoreResult.report);
        setEmbeddingWarning(scoreResult.embedding_warning);
      } else {
        setLastModeLabel(
          payload.report.job_id ? "JD Match Analysis" : "General ATS Audit"
        );
        setReport(payload.report);
      }
      setStage("completed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to score resume.");
      setStage("failed");
    }
  }

  const isBusy =
    stage === "hashing" ||
    stage === "uploading" ||
    stage === "parsing" ||
    stage === "scoring";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="success" className="mb-2">
            Phase 3 · Hybrid ATS Scoring Live
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Analyze Resume
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Run a General ATS Audit or paste a target job description for
            hybrid keyword, rubric, and semantic vector scoring.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild className="w-fit">
          <Link href="/candidate/reports">
            Past Reports
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Optional Target Job Description */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Target Job Description (Optional)
              </CardTitle>
              <CardDescription>
                Leave blank for a balanced General ATS Audit, or paste a JD for
                tailored skill-gap &amp; semantic match scoring.
              </CardDescription>
            </div>
            <Badge variant={isJdMode ? "default" : "secondary"}>
              <Sparkles className="h-3 w-3" />
              {isJdMode ? "JD Match Analysis" : "General ATS Audit"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            value={customJdText}
            onChange={(e) => setCustomJdText(e.target.value)}
            disabled={isBusy}
            rows={4}
            placeholder="Paste a target job description here (requirements, tech stack, experience level)..."
          />
        </CardContent>
      </Card>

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
          "rounded-2xl border-2 border-dashed p-10 text-center transition-[transform,border-color,background-color,box-shadow] duration-200",
          isDragging
            ? "scale-[1.01] border-primary bg-indigo-50/70 ring-4 ring-primary/15 shadow-lg dark:bg-indigo-500/10 dark:ring-primary/20"
            : "border-border bg-card hover:border-primary/50 hover:bg-muted/40",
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

        <div
          className={cn(
            "mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border border-indigo-200/70 bg-indigo-50 text-primary transition-transform duration-200 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300",
            isDragging && "scale-110"
          )}
        >
          {isBusy ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : stage === "completed" ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <h3 className="text-base font-semibold text-foreground">
          {isBusy
            ? STAGE_LABEL[stage]
            : "Drop your resume here (.pdf or .docx)"}
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Maximum 5 MB. Uploads directly to private Supabase Storage, parses
          with Gemini, and scores with hybrid ATS matching.
        </p>

        <div className="mt-5 flex justify-center">
          <Button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileText className="h-4 w-4" />
            {parsed ? "Upload Another Resume" : "Select Resume & Score"}
          </Button>
        </div>

        {stage !== "idle" ? (
          <div className="mx-auto mt-6 max-w-md space-y-2 text-left">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="truncate font-medium">
                {fileName}
                {fileSize ? ` (${formatBytes(fileSize)})` : ""}
              </span>
              <span className="shrink-0 font-mono">
                {STAGE_PROGRESS[stage]}%
              </span>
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

      {/* Duplicate Notice */}
      {duplicateNotice ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-500/30 dark:bg-amber-500/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Exact duplicate detected</p>
              <p className="text-xs text-amber-800 dark:text-amber-300/90">
                You already parsed{" "}
                <span className="font-mono">
                  {duplicateNotice.existingName}
                </span>
                . View its saved score or re-score against your current JD.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void runOnExisting(duplicateNotice.existingId, false)
              }
            >
              View Saved Report
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() =>
                void runOnExisting(duplicateNotice.existingId, true)
              }
            >
              {isJdMode ? "Score Against JD" : "Re-Run ATS Score"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* ATS Score Breakdown Card */}
      {report ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              Report Ready
            </h3>
            <Button asChild size="sm">
              <Link href={`/candidate/reports/${report.id}`}>
                Open in AI Resume Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ScoreBreakdownCard
            report={report}
            modeLabel={lastModeLabel}
            embeddingWarning={embeddingWarning}
          />
        </div>
      ) : null}

      {/* Parsed Resume Preview */}
      {parsed ? (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold tracking-tight text-foreground">
            Parsed Resume Details
          </h3>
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
