"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Eye, FileText, Gauge, ScanSearch } from "lucide-react";
import { ParsedResumeSchema, formatBytes } from "@/types/resume";
import { ResumeDetailSheet } from "@/components/resumes/ResumeDetailSheet";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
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

export interface CandidateResumeListItem {
  id: string;
  file_name: string;
  file_size_bytes: number;
  processing_status: string;
  error_message: string | null;
  parsed_json: unknown;
  created_at: string;
  latest_score?: number | null;
}

interface CandidateReportsClientProps {
  resumes: CandidateResumeListItem[];
}

export function CandidateReportsClient({
  resumes,
}: CandidateReportsClientProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Past Reports
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Revisit your uploaded resumes, hybrid ATS scores, and formatting
            diagnostics.
          </p>
        </div>

        <Button asChild className="w-fit">
          <Link href="/candidate/analyze">
            <ScanSearch className="h-4 w-4" />
            Upload &amp; Score Resume
          </Link>
        </Button>
      </div>

      {resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          phaseLabel="No Uploads Yet"
          title="Your ATS reports will appear here"
          description="Upload a PDF or DOCX resume to inspect hybrid ATS scores, extracted skills, and formatting warnings."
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
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((resume) => {
            const parsedCheck = resume.parsed_json
              ? ParsedResumeSchema.safeParse(resume.parsed_json)
              : null;
            const parsed = parsedCheck?.success ? parsedCheck.data : null;
            const dateLabel = new Date(resume.created_at).toLocaleDateString(
              undefined,
              { year: "numeric", month: "short", day: "numeric" }
            );
            const scoreTone =
              typeof resume.latest_score === "number"
                ? getScoreTone(resume.latest_score)
                : null;

            return (
              <Card key={resume.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">
                        {parsed?.full_name || resume.file_name}
                      </CardTitle>
                      <CardDescription className="truncate font-mono text-xs mt-1">
                        {resume.file_name} ·{" "}
                        {formatBytes(resume.file_size_bytes)} · {dateLabel}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {typeof resume.latest_score === "number" && scoreTone ? (
                        <Badge
                          variant={scoreTone.badgeVariant}
                          className="font-mono tabular-nums"
                        >
                          <Gauge className="h-3 w-3" />
                          {Math.round(resume.latest_score)}
                        </Badge>
                      ) : (
                        <Badge
                          variant={
                            resume.processing_status === "completed"
                              ? "success"
                              : resume.processing_status === "failed"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {resume.processing_status}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-3">
                  {resume.processing_status === "failed" ? (
                    <p className="text-xs text-rose-700">
                      {resume.error_message || "Processing failed."}
                    </p>
                  ) : parsed ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge
                          variant={
                            parsed.parse_confidence === "high"
                              ? "success"
                              : parsed.parse_confidence === "medium"
                                ? "warning"
                                : "destructive"
                          }
                        >
                          {parsed.parse_confidence} confidence
                        </Badge>
                        {parsed.formatting_warnings.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {parsed.formatting_warnings.length} warning
                            {parsed.formatting_warnings.length === 1 ? "" : "s"}
                          </span>
                        ) : null}
                      </div>

                      {parsed.hard_skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {parsed.hard_skills.slice(0, 7).map((skill) => (
                            <Badge
                              key={skill}
                              variant="outline"
                              className="text-[11px]"
                            >
                              {skill}
                            </Badge>
                          ))}
                          {parsed.hard_skills.length > 7 ? (
                            <Badge variant="secondary" className="text-[11px]">
                              +{parsed.hard_skills.length - 7}
                            </Badge>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Waiting to finish processing...
                    </p>
                  )}
                </CardContent>

                <CardFooter className="border-t border-slate-100 pt-3.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setSelectedId(resume.id);
                      setSheetOpen(true);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Score &amp; Resume
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <ResumeDetailSheet
        resumeId={selectedId}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />
    </div>
  );
}
