"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, EyeOff, Scale, XCircle } from "lucide-react";
import {
  getCandidateDisplayName,
  getCandidateExpYears,
  STAGE_META,
  type PipelineCandidate,
} from "@/types/recruiter";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

interface CandidateComparisonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidates: Array<{ candidate: PipelineCandidate; rankIndex: number }>;
  blindMode: boolean;
}

export function CandidateComparisonModal({
  open,
  onOpenChange,
  candidates,
  blindMode,
}: CandidateComparisonModalProps) {
  if (candidates.length === 0) return null;

  const subScoreRows: Array<{
    label: string;
    getter: (c: PipelineCandidate) => number;
  }> = [
    { label: "Skills", getter: (c) => Number(c.report.skills_score ?? 0) },
    { label: "Experience", getter: (c) => Number(c.report.experience_score ?? 0) },
    { label: "Projects", getter: (c) => Number(c.report.projects_score ?? 0) },
    { label: "Education", getter: (c) => Number(c.report.education_score ?? 0) },
    { label: "Formatting", getter: (c) => Number(c.report.formatting_score ?? 0) },
  ];

  // Collect union of matched/missing skills across selected candidates for a crisp matrix.
  const allSkills = Array.from(
    new Set(
      candidates.flatMap(({ candidate }) => [
        ...candidate.report.matched_skills,
        ...candidate.report.missing_skills,
      ])
    )
  ).slice(0, 18);

  const colsClass =
    candidates.length === 2 ? "grid-cols-2" : "grid-cols-3";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Scale className="h-5 w-5 text-primary" />
            <DialogTitle>
              Side-by-Side Candidate Comparison ({candidates.length})
            </DialogTitle>
            {blindMode ? (
              <Badge variant="default">
                <EyeOff className="h-3 w-3" />
                Blind Mode Active
              </Badge>
            ) : null}
          </div>
          <DialogDescription>
            Compare overall ATS scores, sub-score dimensions, skills coverage,
            experience, strengths, red flags, and AI summaries.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-6">
          {/* Header Cards */}
          <div className={`grid gap-4 ${colsClass}`}>
            {candidates.map(({ candidate, rankIndex }) => {
              const overall = Number(candidate.report.overall_ats_score ?? 0);
              const tone = getScoreTone(overall);
              const stageMeta = STAGE_META[candidate.report.stage];
              return (
                <div
                  key={candidate.report.id}
                  className="rounded-xl border border-border bg-muted/45 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-muted-foreground">
                        Rank #{rankIndex + 1}
                      </p>
                      <p className="truncate text-sm font-semibold text-foreground">
                        {getCandidateDisplayName(candidate, rankIndex, blindMode)}
                      </p>
                    </div>
                    <Badge
                      variant={tone.badgeVariant}
                      className="font-mono text-sm tabular-nums shrink-0"
                    >
                      {Math.round(overall)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <Badge variant={stageMeta.badgeVariant}>
                      {stageMeta.label}
                    </Badge>
                    <Badge variant="outline" className="font-mono">
                      {getCandidateExpYears(candidate)} yrs exp
                    </Badge>
                    <Badge variant="secondary" className="font-mono">
                      Det {Number(candidate.report.deterministic_score ?? 0).toFixed(0)} · Sem{" "}
                      {Number(candidate.report.semantic_score ?? 0).toFixed(0)}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sub-score Comparison Bars */}
          <div className="rounded-xl border border-border p-4 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Sub-Score Breakdown
            </h4>
            {subScoreRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <p className="text-xs font-medium text-foreground">{row.label}</p>
                <div className={`grid gap-4 ${colsClass}`}>
                  {candidates.map(({ candidate }) => {
                    const val = row.getter(candidate);
                    const tone = getScoreTone(val);
                    return (
                      <div key={candidate.report.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className={tone.text}>{val.toFixed(1)}</span>
                          <span className="text-muted-foreground">/100</span>
                        </div>
                        <Progress
                          value={val}
                          className="h-2"
                          indicatorClassName={tone.bar}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Skill Matrix */}
          {allSkills.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b border-border bg-muted/60 uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Skill</th>
                    {candidates.map(({ candidate, rankIndex }) => (
                      <th key={candidate.report.id} className="px-3 py-2.5 font-medium">
                        {getCandidateDisplayName(candidate, rankIndex, blindMode)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {allSkills.map((skill) => (
                    <tr key={skill} className="hover:bg-muted/35 transition-colors">
                      <td className="px-4 py-2 font-medium text-foreground">
                        {skill}
                      </td>
                      {candidates.map(({ candidate }) => {
                        const matched = candidate.report.matched_skills.some(
                          (s) => s.toLowerCase() === skill.toLowerCase()
                        );
                        const missing = candidate.report.missing_skills.some(
                          (s) => s.toLowerCase() === skill.toLowerCase()
                        );
                        return (
                          <td key={candidate.report.id} className="px-3 py-2">
                            {matched ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Matched
                              </span>
                            ) : missing ? (
                              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                                <XCircle className="h-3.5 w-3.5" />
                                Missing
                              </span>
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Strengths, Red Flags & AI Summary */}
          <div className={`grid gap-4 ${colsClass}`}>
            {candidates.map(({ candidate, rankIndex }) => (
              <div
                key={candidate.report.id}
                className="rounded-xl border border-border p-4 space-y-3 text-xs"
              >
                <p className="font-semibold text-foreground">
                  {getCandidateDisplayName(candidate, rankIndex, blindMode)}
                </p>
                {candidate.report.ai_summary ? (
                  <p className="leading-relaxed text-muted-foreground">
                    {candidate.report.ai_summary}
                  </p>
                ) : null}
                <div>
                  <p className="mb-1 font-semibold text-emerald-700 dark:text-emerald-300">
                    Key Strengths
                  </p>
                  <ul className="space-y-1 text-foreground/80">
                    {candidate.report.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1 font-semibold text-rose-700 dark:text-rose-300">Red Flags</p>
                  {candidate.report.red_flags.length > 0 ? (
                    <ul className="space-y-1 text-foreground/80">
                      {candidate.report.red_flags.map((rf, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />
                          <span>{rf}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-emerald-600 dark:text-emerald-400">No major red flags.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
