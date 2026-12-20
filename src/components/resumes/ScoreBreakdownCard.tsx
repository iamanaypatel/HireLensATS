"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Gauge,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import type { AnalysisReport } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function getScoreTone(score: number): {
  label: string;
  badgeVariant: "success" | "warning" | "destructive";
  stroke: string;
  text: string;
  bar: string;
  ringBg: string;
} {
  if (score >= 75) {
    return {
      label: "High Fit",
      badgeVariant: "success",
      stroke: "#10b981",
      text: "text-emerald-600 dark:text-emerald-400",
      bar: "bg-emerald-500",
      ringBg:
        "bg-emerald-50/70 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/25",
    };
  }
  if (score >= 50) {
    return {
      label: "Potential Fit",
      badgeVariant: "warning",
      stroke: "#f59e0b",
      text: "text-amber-600 dark:text-amber-400",
      bar: "bg-amber-500",
      ringBg:
        "bg-amber-50/70 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/25",
    };
  }
  return {
    label: "Low Fit",
    badgeVariant: "destructive",
    stroke: "#f43f5e",
    text: "text-rose-600 dark:text-rose-400",
    bar: "bg-rose-500",
    ringBg:
      "bg-rose-50/70 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/25",
  };
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = getScoreTone(clamped);
  const size = 136;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn(
        "relative flex h-[152px] w-[152px] shrink-0 items-center justify-center rounded-2xl border p-2",
        tone.ringBg
      )}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`Overall ATS Score ${clamped.toFixed(1)} out of 100`}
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
          transition={{ duration: 0.85, ease: "easeOut" }}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            "font-mono text-3xl font-bold tabular-nums leading-none",
            tone.text
          )}
        >
          {Math.round(clamped)}
        </span>
        <span className="mt-1 font-mono text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          / 100 ATS
        </span>
      </div>
    </div>
  );
}

interface ScoreBreakdownCardProps {
  report: AnalysisReport;
  modeLabel?: string;
  embeddingWarning?: string;
  compact?: boolean;
}

export function ScoreBreakdownCard({
  report,
  modeLabel,
  embeddingWarning,
  compact = false,
}: ScoreBreakdownCardProps) {
  const overall = Number(report.overall_ats_score ?? 0);
  const deterministic = Number(report.deterministic_score ?? 0);
  const semantic = Number(report.semantic_score ?? 0);
  const tone = getScoreTone(overall);

  const subScores = [
    { label: "Skills & Keywords", value: Number(report.skills_score ?? 0) },
    { label: "Experience & Impact", value: Number(report.experience_score ?? 0) },
    { label: "Projects", value: Number(report.projects_score ?? 0) },
    { label: "Education", value: Number(report.education_score ?? 0) },
    { label: "ATS Formatting", value: Number(report.formatting_score ?? 0) },
  ];

  const derivedMode =
    modeLabel ?? (report.job_id ? "JD Match Analysis" : "General ATS Audit");

  return (
    <Card className="overflow-hidden border-border">
      <CardHeader
        className={cn(
          "border-b border-border bg-muted/40",
          compact && "p-4"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" />
            <CardTitle className={compact ? "text-base" : "text-lg"}>
              ATS Score Breakdown
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="font-mono text-[11px]">
              {derivedMode}
            </Badge>
            <Badge variant={tone.badgeVariant}>{tone.label}</Badge>
            {report.is_auto_shortlisted ? (
              <Badge variant="success">
                <Star className="h-3 w-3 fill-current" />
                Auto-Shortlisted
              </Badge>
            ) : null}
          </div>
        </div>
        {report.ai_summary ? (
          <CardDescription className="mt-2 leading-relaxed text-foreground/80">
            {report.ai_summary}
          </CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className={cn("space-y-6 pt-6", compact && "p-4 space-y-5")}>
        {embeddingWarning ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{embeddingWarning}</span>
          </div>
        ) : null}

        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex flex-col items-center gap-3">
            <ScoreRing score={overall} />
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Badge variant="secondary" className="font-mono text-[11px]">
                <Cpu className="h-3 w-3" />
                Det: {deterministic.toFixed(0)}
              </Badge>
              <Badge variant="default" className="font-mono text-[11px]">
                <Sparkles className="h-3 w-3" />
                Sem: {semantic.toFixed(0)}
              </Badge>
            </div>
          </div>

          <div className="space-y-3">
            {subScores.map((item) => {
              const subTone = getScoreTone(item.value);
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground/90">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        "font-mono font-semibold tabular-nums",
                        subTone.text
                      )}
                    >
                      {item.value.toFixed(1)} / 100
                    </span>
                  </div>
                  <Progress
                    value={item.value}
                    className="h-2"
                    indicatorClassName={subTone.bar}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06]">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Matched Skills ({report.matched_skills.length})
            </p>
            {report.matched_skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {report.matched_skills.map((skill) => (
                  <Badge key={skill} variant="success" className="text-[11px]">
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No matched skills recorded.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-500/20 dark:bg-rose-500/[0.06]">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
              <XCircle className="h-3.5 w-3.5" />
              Missing Skills ({report.missing_skills.length})
            </p>
            {report.missing_skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {report.missing_skills.map((skill) => (
                  <Badge key={skill} variant="destructive" className="text-[11px]">
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {report.job_id
                  ? "No missing skills detected against this job."
                  : "No target JD skill gaps flagged."}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/80">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Key Strengths ({report.strengths.length})
            </p>
            {report.strengths.length > 0 ? (
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {report.strengths.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No strengths listed.</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/80">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Red Flags &amp; Gaps ({report.red_flags.length})
            </p>
            {report.red_flags.length > 0 ? (
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {report.red_flags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                No major red flags identified.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
