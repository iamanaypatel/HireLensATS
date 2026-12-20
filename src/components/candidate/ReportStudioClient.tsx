"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Gauge,
  KeyRound,
  Loader2,
  MessageSquareText,
  Printer,
  RefreshCw,
  Sparkles,
  Wand2,
  XCircle,
} from "lucide-react";
import type { AnalysisReport } from "@/types/database";
import type { ParsedResume } from "@/types/resume";
import {
  INTERVIEW_CATEGORY_LABELS,
  type BulletRewritesPayload,
  type InterviewCategory,
  type InterviewPrepPayload,
} from "@/types/studio";
import {
  ScoreRadarChart,
  type RadarMetricPoint,
} from "@/components/candidate/ScoreRadarChart";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { AppLogo } from "@/components/shared/AppLogo";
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
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type StudioTab = "overview" | "rewriter" | "interview";

interface ReportStudioClientProps {
  report: AnalysisReport;
  resumeFileName: string;
  resumeCreatedAt: string;
  parsedResume: ParsedResume | null;
  jobTitle: string | null;
  initialRewrites: BulletRewritesPayload | null;
  initialInterviewPrep: InterviewPrepPayload | null;
}

/** Highlights bracketed metric placeholders like [X%], [N users], [$Y]. */
function renderWithPlaceholders(text: string): React.ReactNode {
  const parts = text.split(/(\[[^\]]{1,28}\])/g);
  return parts.map((part, idx) => {
    if (/^\[[^\]]{1,28}\]$/.test(part)) {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function ScoreRingLarge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = getScoreTone(clamped);
  const size = 148;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn(
        "relative flex h-[164px] w-[164px] shrink-0 items-center justify-center rounded-2xl border p-2",
        tone.ringBg
      )}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`Overall ATS score ${clamped.toFixed(1)} out of 100`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-200/90 dark:stroke-white/10"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cn("font-mono text-4xl font-bold tabular-nums leading-none", tone.text)}>
          {Math.round(clamped)}
        </span>
        <span className="mt-1 font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          / 100 ATS
        </span>
      </div>
    </div>
  );
}

export function ReportStudioClient({
  report,
  resumeFileName,
  resumeCreatedAt,
  parsedResume,
  jobTitle,
  initialRewrites,
  initialInterviewPrep,
}: ReportStudioClientProps) {
  const [activeTab, setActiveTab] = React.useState<StudioTab>("overview");

  // Rewrites state
  const [rewrites, setRewrites] = React.useState<BulletRewritesPayload | null>(
    initialRewrites
  );
  const [loadingRewrites, setLoadingRewrites] = React.useState(false);
  const [rewriteError, setRewriteError] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Interview prep state
  const [prep, setPrep] = React.useState<InterviewPrepPayload | null>(
    initialInterviewPrep
  );
  const [loadingPrep, setLoadingPrep] = React.useState(false);
  const [prepError, setPrepError] = React.useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<
    "all" | InterviewCategory
  >("all");
  const [openQuestionIds, setOpenQuestionIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [practicedIds, setPracticedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  const storageKey = `hirelens_practiced_${report.id}`;

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsedArr = JSON.parse(saved) as unknown;
        if (Array.isArray(parsedArr)) {
          setPracticedIds(new Set(parsedArr.map(String)));
        }
      }
    } catch {
      // Ignore storage access errors.
    }
  }, [storageKey]);

  const togglePracticed = (questionId: string) => {
    setPracticedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  const toggleQuestionOpen = (questionId: string) => {
    setOpenQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  async function handleGenerateRewrites(force = false) {
    setRewriteError(null);
    setLoadingRewrites(true);
    try {
      const res = await fetch(
        `/api/reports/${report.id}/rewrite${force ? "?force=true" : ""}`,
        { method: "POST" }
      );
      const payload = (await res.json().catch(() => null)) as {
        data?: BulletRewritesPayload;
        error?: string;
      } | null;
      if (!res.ok || !payload?.data) {
        throw new Error(
          payload?.error ?? "Unable to generate AI bullet rewrites."
        );
      }
      setRewrites(payload.data);
    } catch (err) {
      setRewriteError(
        err instanceof Error ? err.message : "Failed to generate rewrites."
      );
    } finally {
      setLoadingRewrites(false);
    }
  }

  async function handleGeneratePrep(force = false) {
    setPrepError(null);
    setLoadingPrep(true);
    try {
      const res = await fetch(
        `/api/reports/${report.id}/interview-prep${force ? "?force=true" : ""}`,
        { method: "POST" }
      );
      const payload = (await res.json().catch(() => null)) as {
        data?: InterviewPrepPayload;
        error?: string;
      } | null;
      if (!res.ok || !payload?.data) {
        throw new Error(
          payload?.error ?? "Unable to generate interview prep questions."
        );
      }
      setPrep(payload.data);
      const firstId = payload.data.questions[0]?.id;
      if (firstId) setOpenQuestionIds(new Set([firstId]));
    } catch (err) {
      setPrepError(
        err instanceof Error
          ? err.message
          : "Failed to generate interview questions."
      );
    } finally {
      setLoadingPrep(false);
    }
  }

  async function handleCopyBullet(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success("Rewritten bullet copied to clipboard");
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      toast.error("Could not access clipboard");
    }
  }

  const overall = Number(report.overall_ats_score ?? 0);
  const deterministic = Number(report.deterministic_score ?? 0);
  const semantic = Number(report.semantic_score ?? 0);
  const tone = getScoreTone(overall);

  const subScores = [
    { label: "Skills", value: Number(report.skills_score ?? 0) },
    { label: "Experience", value: Number(report.experience_score ?? 0) },
    { label: "Projects", value: Number(report.projects_score ?? 0) },
    { label: "Education", value: Number(report.education_score ?? 0) },
    { label: "Formatting", value: Number(report.formatting_score ?? 0) },
  ];

  const radarData: RadarMetricPoint[] = subScores.map((s) => ({
    dimension: s.label,
    score: s.value,
    fullMark: 100,
  }));

  const formattingWarnings = parsedResume?.formatting_warnings ?? [];
  const auditTypeLabel = jobTitle
    ? `JD Match · ${jobTitle}`
    : report.missing_skills.length > 0
      ? "JD Match Analysis"
      : "General ATS Audit";

  const filteredQuestions = (prep?.questions ?? []).filter(
    (q) => categoryFilter === "all" || q.category === categoryFilter
  );

  const dateLabel = new Date(resumeCreatedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Interactive Screen Workspace */}
      <div className="space-y-6 print:hidden">
        {/* Sticky Studio Header */}
        <div className="sticky top-16 z-20 -mx-4 border-b border-border bg-background/95 px-4 py-3.5 backdrop-blur-md sm:-mx-6 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/candidate/reports"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Reports
                </Link>
                <span className="text-muted-foreground/40">/</span>
                <span className="truncate font-mono text-xs text-muted-foreground max-w-[260px]">
                  {resumeFileName}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  AI Resume Studio
                </h2>
                <Badge variant="outline" className="text-[11px]">
                  {auditTypeLabel}
                </Badge>
                <Badge
                  variant={tone.badgeVariant}
                  className="font-mono tabular-nums"
                >
                  <Gauge className="h-3 w-3" />
                  {Math.round(overall)} / 100
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="h-3.5 w-3.5" />
                Export PDF Report
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist">
            {(
              [
                {
                  id: "overview",
                  label: "Overview & Visual Audit",
                  icon: Gauge,
                },
                {
                  id: "rewriter",
                  label: "AI Bullet Rewriter & Keywords",
                  icon: Wand2,
                  count: rewrites?.bullet_rewrites.length,
                },
                {
                  id: "interview",
                  label: "Interview Prep Studio",
                  icon: MessageSquareText,
                  count: prep?.questions.length,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-card text-muted-foreground border border-border hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {"count" in tab && typeof tab.count === "number" ? (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.2 font-mono text-[10px]",
                        active
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: Overview & Visual Audit */}
        {activeTab === "overview" ? (
          <div className="space-y-5">
            {/* Top Ring + Det/Sem + RadarChart */}
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Overall ATS Readiness
                  </CardTitle>
                  <CardDescription>
                    Blended 40% deterministic rules + 60% semantic AI &amp;
                    vector similarity.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex flex-col items-center gap-5 sm:flex-row">
                    <ScoreRingLarge score={overall} />
                    <div className="w-full space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-border bg-muted/45 p-3">
                          <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <Cpu className="h-3 w-3" />
                            Deterministic
                          </p>
                          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
                            {deterministic.toFixed(0)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                          <p className="flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                            <Sparkles className="h-3 w-3" />
                            Semantic AI
                          </p>
                          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-indigo-900 dark:text-indigo-200">
                            {semantic.toFixed(0)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {subScores.map((item) => {
                          const subTone = getScoreTone(item.value);
                          return (
                            <div key={item.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-foreground/85">
                                  {item.label}
                                </span>
                                <span
                                  className={cn(
                                    "font-mono font-semibold tabular-nums",
                                    subTone.text
                                  )}
                                >
                                  {item.value.toFixed(1)}
                                </span>
                              </div>
                              <Progress
                                value={item.value}
                                className="h-1.5"
                                indicatorClassName={subTone.bar}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Dimension Balance Radar
                  </CardTitle>
                  <CardDescription>
                    Spot weak areas across Skills, Experience, Projects,
                    Education, and Formatting.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScoreRadarChart data={radarData} />
                </CardContent>
              </Card>
            </div>

            {/* AI Summary */}
            {report.ai_summary ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Executive AI Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-foreground/85">
                    {report.ai_summary}
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {/* Formatting Warnings Callout */}
            {formattingWarnings.length > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Formatting Warnings ({formattingWarnings.length})
                </p>
                <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300/90">
                  {formattingWarnings.map((warning) => (
                    <li key={warning} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Matched vs Missing Skills */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="border-emerald-200/80 bg-emerald-50/35 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06]">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm text-emerald-900 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Matched Skills ({report.matched_skills.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                  {report.matched_skills.length > 0 ? (
                    report.matched_skills.map((skill) => (
                      <Badge key={skill} variant="success">
                        {skill}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No matched skills listed.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="border-rose-200/80 bg-rose-50/35 dark:border-rose-500/20 dark:bg-rose-500/[0.06]">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm text-rose-900 dark:text-rose-300">
                    <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    Missing Skills ({report.missing_skills.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                  {report.missing_skills.length > 0 ? (
                    report.missing_skills.map((skill) => (
                      <Badge key={skill} variant="destructive">
                        {skill}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No missing target JD skills detected.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Strengths & Red Flags */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Strengths ({report.strengths.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {report.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Red Flags &amp; Gaps ({report.red_flags.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {report.red_flags.length > 0 ? (
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      {report.red_flags.map((rf, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                          <span>{rf}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-emerald-600 dark:text-emerald-400">
                      No major red flags flagged in this resume.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}

        {/* TAB 2: AI Bullet Rewriter & Keywords */}
        {activeTab === "rewriter" ? (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  XYZ-Formula Bullet Rewriter
                </h3>
                <p className="text-xs text-muted-foreground">
                  Zero hallucinated metrics — bracketed placeholders like{" "}
                  <span className="rounded border border-amber-300 bg-amber-100 px-1 font-mono text-[10px] font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                    [X%]
                  </span>{" "}
                  mark exact real numbers for you to fill in.
                </p>
              </div>
              <Button
                type="button"
                variant={rewrites ? "outline" : "default"}
                disabled={loadingRewrites}
                onClick={() => void handleGenerateRewrites(Boolean(rewrites))}
              >
                {loadingRewrites ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : rewrites ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
                {loadingRewrites
                  ? "Generating Rewrites..."
                  : rewrites
                    ? "Regenerate"
                    : "Generate AI Rewrites"}
              </Button>
            </div>

            {rewriteError ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{rewriteError}</span>
              </div>
            ) : null}

            {loadingRewrites ? (
              <div className="space-y-4">
                {[1, 2, 3].map((k) => (
                  <Card key={k}>
                    <CardContent className="space-y-3 p-5">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-14 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : !rewrites ? (
              <Card className="border-dashed border-border">
                <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/70 bg-indigo-50 text-primary dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300">
                    <Wand2 className="h-6 w-6" />
                  </div>
                  <h4 className="text-base font-semibold text-foreground">
                    No bullet rewrites generated yet
                  </h4>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Click below to transform 5–8 of your actual resume bullets
                    using Google&apos;s XYZ formula plus keyword placement tips.
                    Results are cached to protect your free Gemini quota.
                  </p>
                  <Button
                    type="button"
                    className="mt-5"
                    onClick={() => void handleGenerateRewrites(false)}
                  >
                    <Wand2 className="h-4 w-4" />
                    Generate AI Rewrites
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                <div className="space-y-4">
                  {rewrites.bullet_rewrites.map((item) => (
                    <Card key={item.id} className="overflow-hidden">
                      <CardHeader className="border-b border-border bg-muted/40 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="capitalize">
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
                            onClick={() =>
                              void handleCopyBullet(item.id, item.rewritten)
                            }
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy Rewritten
                              </>
                            )}
                          </Button>
                        </div>
                      </CardHeader>

                      <CardContent className="grid gap-4 p-5 lg:grid-cols-2">
                        <div className="rounded-xl border border-rose-200/75 bg-rose-50/45 p-3.5 dark:border-rose-500/20 dark:bg-rose-500/[0.06]">
                          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                            Before (Original)
                          </p>
                          <p className="text-sm leading-relaxed text-foreground/80">
                            {item.original}
                          </p>
                        </div>

                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/[0.07]">
                          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                            After (XYZ Formula)
                          </p>
                          <p className="text-sm leading-relaxed text-foreground font-medium">
                            {renderWithPlaceholders(item.rewritten)}
                          </p>
                        </div>

                        <div className="lg:col-span-2 flex flex-col gap-2 text-xs text-muted-foreground">
                          <p>
                            <strong className="text-foreground">
                              Why this works:
                            </strong>{" "}
                            {item.reason}
                          </p>
                          {item.metric_placeholder_hint ? (
                            <p className="rounded-lg border border-amber-200 bg-amber-50/75 px-3 py-2 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                              <strong>Metric to fill in:</strong>{" "}
                              {item.metric_placeholder_hint}
                            </p>
                          ) : null}
                          {item.suggested_keywords.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-foreground/85">
                                Keywords used:
                              </span>
                              {item.suggested_keywords.map((kw) => (
                                <Badge
                                  key={kw}
                                  variant="default"
                                  className="text-[10px]"
                                >
                                  {kw}
                                </Badge>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Missing Keyword Placement Guide */}
                {rewrites.keyword_placement.length > 0 ? (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <KeyRound className="h-4 w-4 text-primary" />
                        Missing Keyword Placement Guide
                      </CardTitle>
                      <CardDescription>
                        Only add keywords that reflect skills and tools you
                        genuinely have experience with.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full min-w-[600px] text-left text-sm">
                          <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Keyword</th>
                              <th className="px-4 py-2.5 font-medium">
                                Where to Add
                              </th>
                              <th className="px-4 py-2.5 font-medium">
                                Sample Phrase
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border bg-card">
                            {rewrites.keyword_placement.map((kp) => (
                              <tr key={kp.keyword} className="hover:bg-muted/35 transition-colors">
                                <td className="px-4 py-3 align-top">
                                  <Badge variant="default">{kp.keyword}</Badge>
                                </td>
                                <td className="px-4 py-3 align-top text-xs text-foreground/85">
                                  {kp.where_to_add}
                                </td>
                                <td className="px-4 py-3 align-top text-xs italic text-muted-foreground">
                                  &ldquo;{kp.sample_phrase}&rdquo;
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 3: Interview Prep Studio */}
        {activeTab === "interview" ? (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  Tailored Interview Prep Roadmap
                </h3>
                <p className="text-xs text-muted-foreground">
                  {prep
                    ? `${practicedIds.size} / ${prep.questions.length} practiced (saved locally).`
                    : "8–10 questions built directly from your projects, stack, strengths, and gaps."}
                </p>
              </div>
              <Button
                type="button"
                variant={prep ? "outline" : "default"}
                disabled={loadingPrep}
                onClick={() => void handleGeneratePrep(Boolean(prep))}
              >
                {loadingPrep ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : prep ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <MessageSquareText className="h-4 w-4" />
                )}
                {loadingPrep
                  ? "Generating Questions..."
                  : prep
                    ? "Regenerate"
                    : "Generate Interview Prep"}
              </Button>
            </div>

            {prepError ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{prepError}</span>
              </div>
            ) : null}

            {loadingPrep ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((k) => (
                  <Card key={k}>
                    <CardContent className="space-y-2 p-5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-5 w-4/5" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : !prep ? (
              <Card className="border-dashed border-border">
                <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/70 bg-indigo-50 text-primary dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300">
                    <MessageSquareText className="h-6 w-6" />
                  </div>
                  <h4 className="text-base font-semibold text-foreground">
                    No interview prep kit generated yet
                  </h4>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Generate tailored Project Deep-Dive, Technical Core, Gap
                    Defense, and Behavioral STAR questions with answer outlines.
                  </p>
                  <Button
                    type="button"
                    className="mt-5"
                    onClick={() => void handleGeneratePrep(false)}
                  >
                    <MessageSquareText className="h-4 w-4" />
                    Generate Interview Prep
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {/* Practiced Progress Bar */}
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      Practice Readiness
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {practicedIds.size} / {prep.questions.length} practiced
                    </span>
                  </div>
                  <Progress
                    value={
                      prep.questions.length > 0
                        ? (practicedIds.size / prep.questions.length) * 100
                        : 0
                    }
                    className="h-2"
                    indicatorClassName="bg-emerald-500"
                  />
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "project_deep_dive", label: "Project Deep-Dive" },
                      { id: "technical_core", label: "Technical" },
                      { id: "gap_defense", label: "Gap Defense" },
                      { id: "behavioral_star", label: "Behavioral" },
                    ] as const
                  ).map((pill) => {
                    const count =
                      pill.id === "all"
                        ? prep.questions.length
                        : prep.questions.filter((q) => q.category === pill.id)
                            .length;
                    const active = categoryFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setCategoryFilter(pill.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200"
                            : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        {pill.label}
                        <span className="font-mono text-[10px] opacity-80">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Accordion Cards */}
                <div className="space-y-3">
                  {filteredQuestions.map((q) => {
                    const isOpen = openQuestionIds.has(q.id);
                    const isPracticed = practicedIds.has(q.id);
                    return (
                      <Card
                        key={q.id}
                        className={cn(
                          "transition-colors",
                          isPracticed &&
                            "border-emerald-200 bg-emerald-50/20 dark:border-emerald-500/25 dark:bg-emerald-500/[0.04]"
                        )}
                      >
                        <div className="flex items-start gap-3 p-4">
                          <input
                            type="checkbox"
                            checked={isPracticed}
                            onChange={() => togglePracticed(q.id)}
                            aria-label={`Mark question practiced: ${q.question}`}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-input accent-emerald-600 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => toggleQuestionOpen(q.id)}
                              className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge variant="default" className="text-[10px]">
                                    {INTERVIEW_CATEGORY_LABELS[q.category]}
                                  </Badge>
                                  <Badge
                                    variant={
                                      q.difficulty === "easy"
                                        ? "success"
                                        : q.difficulty === "medium"
                                          ? "warning"
                                          : "destructive"
                                    }
                                    className="capitalize text-[10px]"
                                  >
                                    {q.difficulty}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {q.related_skill}
                                  </Badge>
                                </div>
                                <p
                                  className={cn(
                                    "text-sm font-semibold text-foreground",
                                    isPracticed &&
                                      "line-through text-muted-foreground"
                                  )}
                                >
                                  {q.question}
                                </p>
                              </div>
                              {isOpen ? (
                                <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                              )}
                            </button>

                            <AnimatePresence initial={false}>
                              {isOpen ? (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: "auto" }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: 0.2, ease: "easeOut" }}
                                  className="overflow-hidden"
                                >
                                  <div className="mt-3 space-y-3 border-t border-border pt-3 text-xs leading-relaxed">
                                    <div className="rounded-lg bg-muted/50 p-3">
                                      <p className="font-semibold text-foreground">
                                        What the interviewer looks for
                                      </p>
                                      <p className="mt-1 text-muted-foreground">
                                        {q.what_they_look_for}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                                      <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                                        Suggested answer outline
                                      </p>
                                      <p className="mt-1 whitespace-pre-line text-foreground/85">
                                        {q.suggested_answer_outline}
                                      </p>
                                    </div>
                                  </div>
                                </motion.div>
                              ) : null}
                            </AnimatePresence>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* DEDICATED PRINTABLE A4 AUDIT REPORT (visible only via window.print()) */}
      <div className="hidden print:block print:text-slate-900 space-y-5">
        <div className="border-b-2 border-indigo-700 pb-3 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <AppLogo href="" size="sm" />
              <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-700">
                Candidate Audit Report
              </p>
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-950">
              {parsedResume?.full_name || resumeFileName}
            </h1>
            <p className="text-xs text-slate-600">
              {resumeFileName} · {auditTypeLabel} · {dateLabel}
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold tabular-nums text-indigo-800">
              {Math.round(overall)}
              <span className="text-sm font-normal text-slate-500"> / 100</span>
            </p>
            <p className="text-[10px] text-slate-500">
              Det: {deterministic.toFixed(0)} · Sem: {semantic.toFixed(0)}
            </p>
          </div>
        </div>

        <section className="print-break-inside-avoid space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Executive Summary &amp; Sub-Scores
          </h2>
          {report.ai_summary ? (
            <p className="text-xs leading-relaxed text-slate-700">
              {report.ai_summary}
            </p>
          ) : null}
          <div className="grid grid-cols-5 gap-2 pt-1">
            {subScores.map((s) => (
              <div
                key={s.label}
                className="rounded border border-slate-200 p-2 text-center"
              >
                <p className="text-[10px] text-slate-500">{s.label}</p>
                <p className="text-sm font-bold tabular-nums text-slate-900">
                  {s.value.toFixed(0)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="print-break-inside-avoid grid grid-cols-2 gap-4">
          <div className="rounded border border-slate-200 p-3">
            <h3 className="text-xs font-bold uppercase text-emerald-800">
              Matched Skills ({report.matched_skills.length})
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              {report.matched_skills.join(", ") || "None"}
            </p>
          </div>
          <div className="rounded border border-slate-200 p-3">
            <h3 className="text-xs font-bold uppercase text-rose-800">
              Missing Skills ({report.missing_skills.length})
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              {report.missing_skills.join(", ") || "None"}
            </p>
          </div>
        </section>

        <section className="print-break-inside-avoid grid grid-cols-2 gap-4">
          <div className="rounded border border-slate-200 p-3">
            <h3 className="text-xs font-bold uppercase text-slate-800">
              Strengths
            </h3>
            <ul className="mt-1 list-disc pl-4 text-xs space-y-1 text-slate-700">
              {report.strengths.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded border border-slate-200 p-3">
            <h3 className="text-xs font-bold uppercase text-slate-800">
              Red Flags &amp; Gaps
            </h3>
            <ul className="mt-1 list-disc pl-4 text-xs space-y-1 text-slate-700">
              {report.red_flags.length > 0 ? (
                report.red_flags.map((rf, idx) => <li key={idx}>{rf}</li>)
              ) : (
                <li>No major red flags flagged.</li>
              )}
            </ul>
          </div>
        </section>

        {rewrites && rewrites.bullet_rewrites.length > 0 ? (
          <section className="print-break-before space-y-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 border-b border-slate-200 pb-1">
              AI Bullet Rewrites (XYZ Formula)
            </h2>
            {rewrites.bullet_rewrites.map((item) => (
              <div
                key={item.id}
                className="print-break-inside-avoid rounded border border-slate-200 p-2.5 text-xs space-y-1"
              >
                <p className="font-semibold text-slate-800">
                  [{item.section.toUpperCase()}] {item.source_title}
                </p>
                <p className="text-slate-500">
                  <strong>Before:</strong> {item.original}
                </p>
                <p className="text-slate-900">
                  <strong>After:</strong> {item.rewritten}
                </p>
              </div>
            ))}
          </section>
        ) : null}

        {prep && prep.questions.length > 0 ? (
          <section className="print-break-before space-y-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 border-b border-slate-200 pb-1">
              Tailored Interview Preparation Questions
            </h2>
            {prep.questions.map((q) => (
              <div
                key={q.id}
                className="print-break-inside-avoid rounded border border-slate-200 p-2.5 text-xs space-y-1"
              >
                <p className="font-semibold text-slate-900">
                  [{INTERVIEW_CATEGORY_LABELS[q.category]} · {q.difficulty}]{" "}
                  {q.question}
                </p>
                <p className="text-slate-600">
                  <strong>Focus:</strong> {q.what_they_look_for}
                </p>
                <p className="text-slate-700">
                  <strong>Outline:</strong> {q.suggested_answer_outline}
                </p>
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </div>
  );
}
