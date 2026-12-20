"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpDown,
  FileText,
  Gauge,
  ScanSearch,
  Search,
  Sparkles,
} from "lucide-react";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { ConfirmDeleteDialog } from "@/components/shared/ConfirmDeleteDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface CandidateReportHistoryItem {
  id: string;
  resume_id: string;
  file_name: string;
  overall_ats_score: number | null;
  deterministic_score: number | null;
  semantic_score: number | null;
  audit_type: "General Audit" | "JD Match";
  job_title: string | null;
  status: string;
  has_rewrites: boolean;
  has_interview_prep: boolean;
  created_at: string;
}

interface CandidateReportsClientProps {
  reports: CandidateReportHistoryItem[];
}

export function CandidateReportsClient({
  reports: initialReports,
}: CandidateReportsClientProps) {
  const [reports, setReports] =
    React.useState<CandidateReportHistoryItem[]>(initialReports);
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"date_desc" | "date_asc" | "score_desc" | "score_asc">("date_desc");

  async function handleDeleteResume(resumeId: string) {
    const res = await fetch(`/api/resumes/${resumeId}`, {
      method: "DELETE",
    });
    const payload = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (!res.ok) {
      throw new Error(payload?.error ?? "Failed to delete resume.");
    }
    setReports((prev) => prev.filter((r) => r.resume_id !== resumeId));
  }

  const filteredReports = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? reports.filter(
          (r) =>
            r.file_name.toLowerCase().includes(q) ||
            (r.job_title ?? "").toLowerCase().includes(q) ||
            r.audit_type.toLowerCase().includes(q)
        )
      : [...reports];

    list.sort((a, b) => {
      if (sortBy === "date_desc") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === "date_asc") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      const sa = Number(a.overall_ats_score ?? -1);
      const sb = Number(b.overall_ats_score ?? -1);
      return sortBy === "score_desc" ? sb - sa : sa - sb;
    });

    return list;
  }, [reports, query, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Past Reports &amp; Studio History
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open any audit in the AI Resume Studio for visual radar scores,
            XYZ bullet rewrites, interview prep, and PDF export.
          </p>
        </div>

        <Button asChild className="w-fit">
          <Link href="/candidate/analyze">
            <ScanSearch className="h-4 w-4" />
            Analyze New Resume
          </Link>
        </Button>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          phaseLabel="No Audits Yet"
          title="Your AI Resume Studio reports will appear here"
          description="Upload a PDF or DOCX resume to receive a hybrid ATS score, radar breakdown, XYZ bullet rewrites, and tailored interview questions."
          action={
            <Button asChild>
              <Link href="/candidate/analyze">
                <ScanSearch className="h-4 w-4" />
                Analyze Your First Resume
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Search & Sort Controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by file name, role, or audit type..."
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
              <select
                aria-label="Sort reports"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as typeof sortBy)
                }
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
              >
                <option value="date_desc">Newest first</option>
                <option value="date_asc">Oldest first</option>
                <option value="score_desc">Highest score first</option>
                <option value="score_asc">Lowest score first</option>
              </select>
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No reports match &ldquo;{query}&rdquo;.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredReports.map((item) => {
                const score = Number(item.overall_ats_score ?? 0);
                const hasScore = typeof item.overall_ats_score === "number";
                const tone = hasScore ? getScoreTone(score) : null;
                const dateLabel = new Date(item.created_at).toLocaleDateString(
                  undefined,
                  { year: "numeric", month: "short", day: "numeric" }
                );

                return (
                  <Card key={item.id} className="flex flex-col transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">
                            {item.file_name}
                          </CardTitle>
                          <CardDescription className="mt-1 text-xs">
                            {dateLabel}
                            {item.job_title ? ` · ${item.job_title}` : ""}
                          </CardDescription>
                        </div>

                        {hasScore && tone ? (
                          <Badge
                            variant={tone.badgeVariant}
                            className="font-mono text-xs tabular-nums shrink-0"
                          >
                            <Gauge className="h-3 w-3" />
                            {Math.round(score)} / 100
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="shrink-0">
                            {item.status}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            item.audit_type === "JD Match"
                              ? "default"
                              : "outline"
                          }
                          className="text-[11px]"
                        >
                          {item.audit_type}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px] capitalize">
                          {item.status}
                        </Badge>
                        {item.has_rewrites ? (
                          <Badge variant="success" className="text-[10px]">
                            <Sparkles className="h-2.5 w-2.5" />
                            Rewrites Ready
                          </Badge>
                        ) : null}
                        {item.has_interview_prep ? (
                          <Badge variant="success" className="text-[10px]">
                            Prep Ready
                          </Badge>
                        ) : null}
                      </div>

                      {hasScore ? (
                        <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono tabular-nums">
                          <span>
                            Det: {Number(item.deterministic_score ?? 0).toFixed(0)}
                          </span>
                          <span>·</span>
                          <span>
                            Sem: {Number(item.semantic_score ?? 0).toFixed(0)}
                          </span>
                        </div>
                      ) : null}
                    </CardContent>

                    <CardFooter className="flex items-center gap-2 border-t border-border pt-3.5">
                      <Button asChild size="sm" className="flex-1 justify-between">
                        <Link href={`/candidate/reports/${item.id}`}>
                          <span>Open Studio</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                      <ConfirmDeleteDialog
                        triggerVariant="outline"
                        triggerSize="icon"
                        onConfirm={() => handleDeleteResume(item.resume_id)}
                      />
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
