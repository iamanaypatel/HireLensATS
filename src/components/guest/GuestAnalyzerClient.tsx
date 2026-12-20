"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  FileText,
  Layers,
  Loader2,
  Lock,
  MessageSquareText,
  Printer,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import {
  MAX_GUEST_FILE_SIZE_BYTES,
  MAX_GUEST_JD_CHARS,
  MAX_GUEST_SCANS,
  type GuestAnalyzeResponse,
  type GuestAnalyzeResult,
  type GuestQuotaPayload,
} from "@/types/guest";
import { formatBytes, getResumeExtension } from "@/types/resume";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { ScoreLensGauge } from "@/components/shared/ScoreLensGauge";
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

const SESSION_STORAGE_KEY = "hirelens_guest_last_result_v1";

/** Highlights bracketed metric placeholders like [X%], [N users]. */
function renderWithPlaceholders(text: string): React.ReactNode {
  const parts = text.split(/(\[[^\]]{1,28}\])/g);
  return parts.map((part, idx) => {
    if (/^\[[^\]]{1,28}\]$/.test(part)) {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const LOCKED_FEATURES = [
  {
    icon: Wand2,
    title: "Full Bullet Rewriter",
    detail: "5–8 tailored XYZ rewrites & missing keyword placement map.",
    preview: "Optimized 8 bullets across 3 roles with JD skill phrasing…",
  },
  {
    icon: MessageSquareText,
    title: "Interview Prep Studio",
    detail: "8–10 project deep-dive, gap defense & STAR questions.",
    preview: "Walk through how you reduced query latency on your last project…",
  },
  {
    icon: Printer,
    title: "PDF Audit Export",
    detail: "Crisp black-on-white A4 hiring dossier ready to share.",
    preview: "HireLens ATS · Executive Summary · Sub-Scores · Rewrites",
  },
  {
    icon: Layers,
    title: "Recruiter Bulk 50+ Upload",
    detail: "Drop a ZIP of 50+ resumes, Blind Mode & Kanban pipeline.",
    preview: "52 resumes ranked · Auto-shortlist cutoff ≥ 75 · CSV export",
  },
];

export function GuestAnalyzerClient() {
  const [quota, setQuota] = React.useState<GuestQuotaPayload>({
    max_scans: MAX_GUEST_SCANS,
    used: 0,
    remaining: MAX_GUEST_SCANS,
  });
  const [quotaLoading, setQuotaLoading] = React.useState(true);

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [targetJd, setTargetJd] = React.useState("");
  const [showJdInput, setShowJdInput] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);

  const [scanning, setScanning] = React.useState(false);
  const [scanStageText, setScanStageText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [limitReached, setLimitReached] = React.useState(false);

  const [result, setResult] = React.useState<GuestAnalyzeResult | null>(null);
  const [copiedIdx, setCopiedIdx] = React.useState<number | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Restore last guest result from sessionStorage and sync live quota from server.
  React.useEffect(() => {
    try {
      const cached = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as GuestAnalyzeResult;
        if (parsed && typeof parsed.overall_ats_score === "number") {
          setResult(parsed);
        }
      }
    } catch {
      // Ignore storage access errors.
    }

    let cancelled = false;
    fetch("/api/guest/quota", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as GuestQuotaPayload;
        if (!cancelled && typeof data.remaining === "number") {
          setQuota(data);
          setLimitReached(data.remaining <= 0);
        }
      })
      .catch(() => {
        // Keep optimistic default display if offline.
      })
      .finally(() => {
        if (!cancelled) setQuotaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handlePickFile(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const ext = getResumeExtension(file.name);
    if (!ext) {
      setError("Only .pdf and .docx resumes are supported. No free scan was used.");
      setSelectedFile(null);
      return;
    }

    if (file.size <= 0) {
      setError("This file appears to be empty (0 bytes). No free scan was used.");
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_GUEST_FILE_SIZE_BYTES) {
      setError(
        `File exceeds the ${formatBytes(MAX_GUEST_FILE_SIZE_BYTES)} guest limit (${formatBytes(file.size)} selected). Compress your file or sign up free for larger uploads.`
      );
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }

  async function handleScanSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (quota.remaining <= 0) {
      setLimitReached(true);
      return;
    }

    if (!selectedFile) {
      setError("Choose a .pdf or .docx resume first.");
      return;
    }

    setScanning(true);
    setScanStageText("Reading resume securely in memory…");

    const stageTimer1 = window.setTimeout(() => {
      setScanStageText("Running hybrid ATS scoring (rules + semantic AI)…");
    }, 2800);
    const stageTimer2 = window.setTimeout(() => {
      setScanStageText("Generating XYZ rewrite teaser…");
    }, 7500);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const trimmedJd = targetJd.trim().slice(0, MAX_GUEST_JD_CHARS);
      if (trimmedJd) {
        formData.append("target_jd", trimmedJd);
      }

      const res = await fetch("/api/guest/analyze", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as
        | (Partial<GuestAnalyzeResponse> & {
            error?: string;
            message?: string;
            used?: number;
            remaining?: number;
          })
        | null;

      if (res.status === 429 && payload?.error === "guest_limit_reached") {
        setQuota({
          max_scans: MAX_GUEST_SCANS,
          used: payload.used ?? MAX_GUEST_SCANS,
          remaining: 0,
        });
        setLimitReached(true);
        setError(
          payload.message ??
            "You've used your 2 free guest scans. Sign up free to continue."
        );
        return;
      }

      if (!res.ok || !payload?.result || !payload?.quota) {
        setError(
          payload?.message ??
            payload?.error ??
            "Could not analyze resume. No free scan was used."
        );
        return;
      }

      setQuota(payload.quota);
      setResult(payload.result);
      setLimitReached(payload.quota.remaining <= 0);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      try {
        window.sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify(payload.result)
        );
      } catch {
        // Ignore sessionStorage errors.
      }

      toast.success(
        `Scan complete! ${payload.quota.remaining} of ${payload.quota.max_scans} free scan${payload.quota.remaining === 1 ? "" : "s"} left.`
      );
    } catch {
      setError(
        "Network error while scanning your resume. No free scan was used — please try again."
      );
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setScanning(false);
      setScanStageText("");
    }
  }

  async function handleCopyRewrite(idx: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      toast.success("Rewritten bullet copied");
      window.setTimeout(() => {
        setCopiedIdx((curr) => (curr === idx ? null : curr));
      }, 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  const quotaVariant: "success" | "warning" | "destructive" =
    quota.remaining >= 2
      ? "success"
      : quota.remaining === 1
        ? "warning"
        : "destructive";

  const subScores = result
    ? [
        { label: "Skills & Keywords", short: "SK", value: result.skills_score },
        { label: "Experience & Impact", short: "EX", value: result.experience_score },
        { label: "Projects", short: "PR", value: result.projects_score },
        { label: "Education", short: "ED", value: result.education_score },
        { label: "ATS Formatting", short: "FM", value: result.formatting_score },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Top Quota & Privacy Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={quotaVariant}
              className="font-mono text-[11px] tabular-nums"
              aria-live="polite"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {quotaLoading
                ? "Checking free scans…"
                : `${quota.remaining} of ${quota.max_scans} free scans left`}
            </Badge>
            <Badge variant="outline" className="text-[11px]">
              <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Privacy-First · In-Memory
            </Badge>
          </div>
          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Instant ATS Resume Scan
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            No login required · Files are analyzed in memory and never stored.
            Get your hybrid ATS score, skill gaps, and an XYZ bullet rewrite preview.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild className="w-fit shrink-0">
          <Link href="/signup?role=candidate">
            Save History Free
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Limit Reached Signup Card */}
      {limitReached ? (
        <Card className="border-indigo-200 bg-indigo-50/50 dark:border-indigo-400/30 dark:bg-indigo-400/10">
          <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                <p className="text-base font-semibold text-foreground">
                  You&apos;ve used both free guest scans
                </p>
              </div>
              <p className="max-w-xl text-sm text-muted-foreground">
                Create a free account to continue scanning, unlock the full XYZ
                bullet rewriter, interview prep studio, printable PDF reports,
                and bulk 50+ resume shortlisting.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row shrink-0">
              <Button asChild>
                <Link href="/signup?role=candidate">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  Continue as Candidate
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/signup?role=recruiter">
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                  Recruiter Hub
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Guest Upload & Optional JD Form */
        <form onSubmit={handleScanSubmit} className="space-y-4">
          <Card>
            <CardContent className="p-5 sm:p-6 space-y-5">
              {/* Drag-and-Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!scanning) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  if (!scanning) handlePickFile(dropped);
                }}
                className={cn(
                  "rounded-2xl border-2 border-dashed p-8 text-center transition-[transform,border-color,background-color,box-shadow] duration-200 sm:p-10",
                  isDragging
                    ? "scale-[1.01] border-primary bg-indigo-50/70 ring-4 ring-primary/15 dark:bg-indigo-400/10"
                    : "border-border bg-background/60 hover:border-primary/50 hover:bg-muted/40",
                  scanning && "pointer-events-none opacity-80"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => handlePickFile(e.target.files?.[0] ?? null)}
                />

                <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-400/25 dark:bg-indigo-400/15 dark:text-indigo-200">
                  {scanning ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>

                {selectedFile ? (
                  <div className="space-y-2">
                    <div className="mx-auto inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-foreground">
                      <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate max-w-[260px]">
                        {selectedFile.name}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground shrink-0">
                        {formatBytes(selectedFile.size)}
                      </span>
                      {!scanning ? (
                        <button
                          type="button"
                          onClick={() => handlePickFile(null)}
                          aria-label="Remove selected file"
                          className="ml-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {scanning
                        ? scanStageText
                        : "Ready to scan. Click below to run your free hybrid ATS audit."}
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-base font-semibold text-foreground">
                      Drop your resume here (.pdf or .docx)
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                      Max 4&nbsp;MB · Analyzed purely in memory — nothing is saved to disk or Storage.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={scanning}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Choose Resume File
                      </Button>
                    </div>
                  </>
                )}
              </div>

              {/* Optional Collapsible JD Input */}
              <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                <button
                  type="button"
                  aria-expanded={showJdInput}
                  onClick={() => setShowJdInput((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 rounded-md text-left text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Cpu className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Paste target Job Description (optional)
                    {targetJd.trim().length > 0 ? (
                      <Badge variant="default" className="text-[10px]">
                        JD Match Mode
                      </Badge>
                    ) : null}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform duration-150",
                      showJdInput && "rotate-180"
                    )}
                  />
                </button>
                {showJdInput ? (
                  <div className="mt-3 space-y-1.5">
                    <label htmlFor="guest-target-jd" className="sr-only">
                      Target Job Description
                    </label>
                    <Textarea
                      id="guest-target-jd"
                      value={targetJd}
                      maxLength={MAX_GUEST_JD_CHARS}
                      onChange={(e) => setTargetJd(e.target.value)}
                      disabled={scanning}
                      rows={4}
                      placeholder="Paste role requirements, must-have skills, or experience level for tailored JD match scoring…"
                    />
                    <p className="text-right font-mono text-[10px] text-muted-foreground tabular-nums">
                      {targetJd.length.toLocaleString()} / {MAX_GUEST_JD_CHARS.toLocaleString()} chars
                    </p>
                  </div>
                ) : null}
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  Corrupt or oversized files never consume a free scan.
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={scanning || !selectedFile}
                  className="w-full sm:w-auto"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Scanning Resume…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Scan My Resume Free
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* Results View */}
      {result ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="space-y-6"
        >
          {/* Score Overview Card */}
          <Card className="overflow-hidden border-border">
            <CardHeader className="border-b border-border bg-muted/40 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <CardTitle className="truncate text-lg">
                    {result.file_name}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {result.mode} · Analyzed in memory (never saved to our servers)
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={getScoreTone(result.overall_ats_score).badgeVariant}>
                    {getScoreTone(result.overall_ats_score).label}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {result.mode}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-6 pt-6">
              <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
                <ScoreLensGauge
                  score={result.overall_ats_score}
                  size="lg"
                  subTicks={subScores.map((s) => ({
                    label: s.short,
                    value: s.value,
                  }))}
                />

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border bg-muted/45 p-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                        Deterministic Rules (40%)
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                        {result.deterministic_score.toFixed(0)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3 dark:border-indigo-400/25 dark:bg-indigo-400/10">
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-800 dark:text-indigo-200">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Semantic AI (60%)
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-indigo-900 dark:text-indigo-100">
                        {result.semantic_score.toFixed(0)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {subScores.map((item) => {
                      const tone = getScoreTone(item.value);
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground/90">
                              {item.label}
                            </span>
                            <span className={cn("font-mono font-semibold tabular-nums", tone.text)}>
                              {item.value.toFixed(1)} / 100
                            </span>
                          </div>
                          <Progress
                            value={item.value}
                            className="h-2"
                            indicatorClassName={tone.bar}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {result.ai_summary ? (
                <div className="rounded-xl border border-border bg-muted/35 p-4 text-sm leading-relaxed text-foreground/90">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Executive Summary
                  </p>
                  {result.ai_summary}
                </div>
              ) : null}

              {result.formatting_warnings.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-4 dark:border-amber-400/30 dark:bg-amber-400/10">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    Formatting Warnings ({result.formatting_warnings.length})
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-200/90">
                    {result.formatting_warnings.map((w) => (
                      <li key={w} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Skills & Strengths / Red Flags */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-400/20 dark:bg-emerald-400/[0.06]">
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Matched Skills ({result.matched_skills.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.matched_skills.length > 0 ? (
                      result.matched_skills.map((skill) => (
                        <Badge key={skill} variant="success" className="text-[11px]">
                          {skill}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">No matched skills listed.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-400/20 dark:bg-rose-400/[0.06]">
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Missing Skills ({result.missing_skills.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.missing_skills.length > 0 ? (
                      result.missing_skills.map((skill) => (
                        <Badge key={skill} variant="destructive" className="text-[11px]">
                          {skill}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {result.mode === "JD Match Analysis"
                          ? "No major missing JD skills flagged."
                          : "Paste a target JD above to uncover exact skill gaps."}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/85">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    Strengths ({result.strengths.length})
                  </p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                    {result.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/85">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    Red Flags &amp; Gaps ({result.red_flags.length})
                  </p>
                  {result.red_flags.length > 0 ? (
                    <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                      {result.red_flags.map((rf, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
                          <span>{rf}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      No major red flags detected.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Teaser XYZ Bullet Rewrite */}
          {result.sample_rewrite_preview.length > 0 ? (
            <Card>
              <CardHeader className="border-b border-border bg-muted/35 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Wand2 className="h-4 w-4 text-primary" aria-hidden="true" />
                      XYZ Bullet Rewrite Preview
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Zero hallucinated metrics — replace bracketed placeholders with your real figures.
                    </CardDescription>
                  </div>
                  <Badge variant="default" className="text-[11px]">
                    Free Teaser ({result.sample_rewrite_preview.length})
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-5">
                {result.sample_rewrite_preview.map((item, idx) => (
                  <div
                    key={`${item.source_title}-${idx}`}
                    className="space-y-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize text-[10px]">
                          {item.section}
                        </Badge>
                        <span className="text-xs font-semibold text-foreground">
                          {item.source_title}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCopyRewrite(idx, item.rewritten)}
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy Rewritten
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-rose-200/75 bg-rose-50/45 p-3 dark:border-rose-400/20 dark:bg-rose-400/[0.06]">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                          Before (Original)
                        </p>
                        <p className="text-xs leading-relaxed text-foreground/85">
                          {item.original}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 dark:border-emerald-400/25 dark:bg-emerald-400/[0.07]">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                          After (XYZ Formula)
                        </p>
                        <p className="text-xs font-medium leading-relaxed text-foreground">
                          {renderWithPlaceholders(item.rewritten)}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Why this works:</strong>{" "}
                      {item.reason}
                      {item.metric_placeholder_hint ? (
                        <> — Fill in: {item.metric_placeholder_hint}</>
                      ) : null}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Locked Full Studio Preview Grid */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                    Unlock the Full AI Workspace (Free Account)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Save unlimited audits, rewrite every bullet, rehearse tailored interviews, or screen 50+ resumes.
                  </CardDescription>
                </div>
                <Button asChild size="sm">
                  <Link href="/signup?role=candidate">
                    Create Free Account to Unlock
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {LOCKED_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="relative overflow-hidden rounded-xl border border-border bg-muted/35 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                        {feat.title}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Free Signup
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {feat.detail}
                    </p>
                    <p
                      aria-hidden="true"
                      className="mt-2.5 select-none rounded-lg border border-border/70 bg-card px-2.5 py-2 text-[11px] text-muted-foreground blur-[3px]"
                    >
                      {feat.preview}
                    </p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </motion.div>
      ) : null}
    </div>
  );
}
