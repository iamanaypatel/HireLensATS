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
      label: "Strong Match",
      badgeVariant: "success",
      stroke: "#059669",
      text: "text-emerald-700",
      bar: "bg-emerald-600",
      ringBg: "bg-emerald-50/70 border-emerald-200",
    };
  }
  if (score >= 50) {
    return {
      label: "Moderate Fit",
      badgeVariant: "warning",
      stroke: "#d97706",
      text: "text-amber-700",
      bar: "bg-amber-500",
      ringBg: "bg-amber-50/70 border-amber-200",
    };
  }
  return {
    label: "Low Match",
    badgeVariant: "destructive",
    stroke: "#e11d48",
    text: "text-rose-700",
    bar: "bg-rose-500",
    ringBg: "bg-rose-50/70 border-rose-200",
  };
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = getScoreTone(clamped);
  const size = 132;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn(
        "relative flex h-[148px] w-[148px] shrink-0 items-center justify-center rounded-2xl border p-2",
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
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200/80"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cn("text-3xl font-bold tabular-nums leading-none", tone.text)}>
          {Math.round(clamped)}
        </span>
        <span className="mt-1 text-[11px] font-medium text-slate-500">/ 100 ATS</span>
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
    modeLabel ??
    (report.job_id ? "JD Match Analysis" : "General ATS Audit");

  return (
    <Card className="overflow-hidden border-slate-200">
      <CardHeader className={cn("border-b border-slate-100 bg-slate-50/60", compact && "p-4")}>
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
                <Star className="h-3 w-3 fill-emerald-600" />
                Auto-Shortlisted
              </Badge>
            ) : null}
          </div>
        </div>
        {report.ai_summary ? (
          <CardDescription className="mt-2 text-slate-700 leading-relaxed">
            {report.ai_summary}
          </CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className={cn("space-y-6 pt-6", compact && "p-4 space-y-5")}>
        {embeddingWarning ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>{embeddingWarning}</span>
          </div>
        ) : null}

        {/* Top Score Ring + Deterministic vs Semantic + Sub-scores */}
        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex flex-col items-center gap-3">
            <ScoreRing score={overall} />
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Badge variant="secondary" className="font-mono text-[11px]">
                <Cpu className="h-3 w-3 text-slate-500" />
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
                    <span className="font-medium text-slate-700">
                      {item.label}
                    </span>
                    <span className={cn("font-mono font-semibold tabular-nums", subTone.text)}>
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

        {/* Matched vs Missing Skills */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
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
              <p className="text-xs text-slate-500">
                No matched skills recorded.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-800">
              <XCircle className="h-3.5 w-3.5 text-rose-600" />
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
              <p className="text-xs text-slate-500">
                {report.job_id
                  ? "No missing skills detected against this job."
                  : "No target JD skill gaps flagged."}
              </p>
            )}
          </div>
        </div>

        {/* Strengths & Red Flags */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-white p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Key Strengths ({report.strengths.length})
            </p>
            {report.strengths.length > 0 ? (
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                {report.strengths.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">No strengths listed.</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-white p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Red Flags &amp; Gaps ({report.red_flags.length})
            </p>
            {report.red_flags.length > 0 ? (
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                {report.red_flags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-700">
                No major red flags identified.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
