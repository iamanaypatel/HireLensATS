"use client";

import * as React from "react";
import {
  AlertCircle,
  Code2,
  ExternalLink,
  FileText,
  Gauge,
  Loader2,
} from "lucide-react";
import type { AnalysisReport } from "@/types/database";
import { ParsedResumeSchema, type ParsedResume } from "@/types/resume";
import { ParsedResumeView } from "@/components/resumes/ParsedResumeView";
import { ScoreBreakdownCard } from "@/components/resumes/ScoreBreakdownCard";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ResumeDetailResponse {
  resume: {
    id: string;
    file_name: string;
    processing_status: string;
    error_message: string | null;
    raw_text: string | null;
    parsed_json: unknown;
    created_at: string;
  };
  report: AnalysisReport | null;
  signedUrl: string | null;
}

interface ResumeDetailSheetProps {
  resumeId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type InspectorTab = "score" | "structured" | "raw" | "json";

export function ResumeDetailSheet({
  resumeId,
  open,
  onOpenChange,
}: ResumeDetailSheetProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<ResumeDetailResponse | null>(null);
  const [tab, setTab] = React.useState<InspectorTab>("structured");

  React.useEffect(() => {
    if (!open || !resumeId) return;

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/resumes/${resumeId}`, { signal: controller.signal })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as
          | (ResumeDetailResponse & { error?: string })
          | null;
        if (!res.ok || !payload?.resume) {
          throw new Error(payload?.error ?? "Unable to load parsed resume.");
        }
        setDetail(payload);
        setTab(payload.report ? "score" : "structured");
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch resume details."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [open, resumeId]);

  const parsedResult = React.useMemo<{ data: ParsedResume | null }>(() => {
    if (!detail?.resume.parsed_json) return { data: null };
    const validated = ParsedResumeSchema.safeParse(detail.resume.parsed_json);
    return { data: validated.success ? validated.data : null };
  }, [detail]);

  const tabs: Array<{ id: InspectorTab; label: string; icon: typeof FileText }> =
    [
      ...(detail?.report
        ? [{ id: "score" as const, label: "ATS Score", icon: Gauge }]
        : []),
      { id: "structured", label: "Structured View", icon: FileText },
      { id: "raw", label: "Raw Text", icon: FileText },
      { id: "json", label: "JSON", icon: Code2 },
    ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full max-w-2xl sm:max-w-2xl overflow-y-auto p-6"
      >
        <SheetHeader className="pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle className="truncate">
              {detail?.resume.file_name ?? "Resume Inspector"}
            </SheetTitle>
            {detail?.resume.processing_status ? (
              <Badge
                variant={
                  detail.resume.processing_status === "completed"
                    ? "success"
                    : detail.resume.processing_status === "failed"
                      ? "destructive"
                      : "secondary"
                }
              >
                {detail.resume.processing_status}
              </Badge>
            ) : null}
          </div>
          <SheetDescription>
            Hybrid ATS breakdown, structured extraction, formatting warnings,
            and raw text preview.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    tab === item.id
                      ? "bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-500/30"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {detail?.signedUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a
                href={detail.signedUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Signed File URL
              </a>
            </Button>
          ) : null}
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="mt-2 text-sm">Loading resume report...</p>
            </div>
          ) : error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : !detail ? null : detail.resume.processing_status === "failed" ? (
            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <p className="font-semibold">Processing failed</p>
              <p className="text-xs">
                {detail.resume.error_message ||
                  "Unknown error occurred while processing this file."}
              </p>
            </div>
          ) : tab === "score" && detail.report ? (
            <ScoreBreakdownCard report={detail.report} compact />
          ) : tab === "structured" ? (
            parsedResult.data ? (
              <ParsedResumeView
                parsed={parsedResult.data}
                fileName={detail.resume.file_name}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                No structured JSON available yet for this resume.
              </p>
            )
          ) : tab === "raw" ? (
            <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-muted/50 p-4 font-mono text-xs leading-relaxed text-foreground/85">
              {detail.resume.raw_text || "No raw text extracted."}
            </pre>
          ) : (
            <pre className="max-h-[65vh] overflow-auto rounded-xl border border-border bg-muted p-4 font-mono text-xs leading-relaxed text-foreground dark:bg-zinc-950 dark:text-zinc-100">
              {JSON.stringify(
                {
                  analysis_report: detail.report,
                  parsed_json: detail.resume.parsed_json,
                },
                null,
                2
              )}
            </pre>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
