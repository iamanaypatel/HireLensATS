"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronUp,
  DatabaseZap,
  Download,
  Eye,
  EyeOff,
  KanbanSquare,
  Loader2,
  Mail,
  Scale,
  Search,
  Sparkles,
  Star,
  Table2,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import type {
  AnalysisReport,
  Job,
  PipelineEvent,
  PipelineStage,
} from "@/types/database";
import {
  buildCandidatesCsv,
  getCandidateDisplayName,
  getCandidateExpYears,
  PIPELINE_STAGES,
  STAGE_META,
  type PipelineCandidate,
} from "@/types/recruiter";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { CandidateDetailDrawer } from "@/components/recruiter/CandidateDetailDrawer";
import { CandidateComparisonModal } from "@/components/recruiter/CandidateComparisonModal";
import { EmailComposerModal } from "@/components/recruiter/EmailComposerModal";
import { EmptyState } from "@/components/shared/EmptyState";
import { ScoreLensGauge } from "@/components/shared/ScoreLensGauge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface PipelineWorkspaceProps {
  initialJobs: Job[];
  defaultJobId?: string | null;
}

export function PipelineWorkspace({
  initialJobs,
  defaultJobId,
}: PipelineWorkspaceProps) {
  const [jobs, setJobs] = React.useState<Job[]>(initialJobs);
  const [selectedJobId, setSelectedJobId] = React.useState<string>(() => {
    if (defaultJobId && initialJobs.some((j) => j.id === defaultJobId)) {
      return defaultJobId;
    }
    const active = initialJobs.find((j) => j.status === "active");
    return active?.id ?? initialJobs[0]?.id ?? "";
  });

  const [candidates, setCandidates] = React.useState<PipelineCandidate[]>([]);
  const [loading, setLoading] = React.useState(false);

  // View & UX Controls
  const [view, setView] = React.useState<"table" | "kanban">("table");
  const [density, setDensity] = React.useState<"comfortable" | "compact">(
    "comfortable"
  );
  const [blindMode, setBlindMode] = React.useState(false);
  const [showAutoShortlist, setShowAutoShortlist] = React.useState(true);

  // Auto-shortlist panel state
  const [shortlistMode, setShortlistMode] = React.useState<"cutoff" | "top_n">(
    "cutoff"
  );
  const [cutoffScore, setCutoffScore] = React.useState(75);
  const [topN, setTopN] = React.useState(10);
  const [rejectBelow, setRejectBelow] = React.useState(false);
  const [runningShortlist, setRunningShortlist] = React.useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState<"all" | PipelineStage>(
    "all"
  );
  const [minScoreFilter, setMinScoreFilter] = React.useState(0);
  const [minExpFilter, setMinExpFilter] = React.useState("");
  const [autoOnly, setAutoOnly] = React.useState(false);

  // Selection, Comparison, Email, Demo, Drawer, Drag-and-Drop
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [compareOpen, setCompareOpen] = React.useState(false);
  const [emailModalOpen, setEmailModalOpen] = React.useState(false);
  const [demoBusy, setDemoBusy] = React.useState(false);
  const [drawerReportId, setDrawerReportId] = React.useState<string | null>(
    null
  );
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [draggingReportId, setDraggingReportId] = React.useState<string | null>(
    null
  );
  const [dragOverStage, setDragOverStage] =
    React.useState<PipelineStage | null>(null);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? null;

  React.useEffect(() => {
    if (selectedJob) {
      setCutoffScore(Math.round(Number(selectedJob.auto_shortlist_cutoff)));
    }
  }, [selectedJob]);

  const loadCandidates = React.useCallback(async (jobId: string) => {
    if (!jobId) {
      setCandidates([]);
      return;
    }
    setLoading(true);
    setSelectedIds(new Set());
    try {
      const res = await fetch(`/api/recruiter/jobs/${jobId}/candidates`);
      const payload = (await res.json().catch(() => null)) as {
        candidates?: PipelineCandidate[];
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to load candidates.");
      }
      setCandidates(payload?.candidates ?? []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to load candidates."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadCandidates(selectedJobId);
  }, [selectedJobId, loadCandidates]);

  const rankMap = React.useMemo(() => {
    const map = new Map<string, number>();
    candidates.forEach((c, idx) => map.set(c.report.id, idx));
    return map;
  }, [candidates]);

  const filteredCandidates = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minExpNum = Number.parseFloat(minExpFilter);
    const hasMinExp = Number.isFinite(minExpNum) && minExpNum > 0;

    return candidates.filter((c) => {
      if (stageFilter !== "all" && c.report.stage !== stageFilter) return false;
      if (autoOnly && !c.report.is_auto_shortlisted) return false;
      if (Number(c.report.overall_ats_score ?? 0) < minScoreFilter) {
        return false;
      }
      if (hasMinExp && getCandidateExpYears(c) < minExpNum) return false;

      if (q) {
        const skillMatch = [
          ...c.report.matched_skills,
          ...(c.resume.parsed_json?.hard_skills ?? []),
        ].some((s) => s.toLowerCase().includes(q));

        if (blindMode) {
          const rankIdx = rankMap.get(c.report.id) ?? 0;
          const anon = `candidate #${String(rankIdx + 1).padStart(2, "0")}`;
          return skillMatch || anon.includes(q);
        }

        const name = (c.resume.parsed_json?.full_name ?? "").toLowerCase();
        const file = c.resume.file_name.toLowerCase();
        const email = (c.resume.parsed_json?.email ?? "").toLowerCase();
        return (
          skillMatch || name.includes(q) || file.includes(q) || email.includes(q)
        );
      }

      return true;
    });
  }, [
    candidates,
    searchQuery,
    stageFilter,
    minScoreFilter,
    minExpFilter,
    autoOnly,
    blindMode,
    rankMap,
  ]);

  const previewShortlistCount = React.useMemo(() => {
    if (shortlistMode === "cutoff") {
      return candidates.filter(
        (c) => Number(c.report.overall_ats_score ?? -1) >= cutoffScore
      ).length;
    }
    return Math.min(Math.max(1, topN), candidates.length);
  }, [candidates, shortlistMode, cutoffScore, topN]);

  async function handleStageChange(reportId: string, toStage: PipelineStage) {
    const target = candidates.find((c) => c.report.id === reportId);
    if (!target || target.report.stage === toStage) return;

    const previousSnapshot = candidates;
    setCandidates((prev) =>
      prev.map((c) =>
        c.report.id === reportId
          ? { ...c, report: { ...c.report, stage: toStage } }
          : c
      )
    );

    try {
      const res = await fetch(`/api/recruiter/reports/${reportId}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to_stage: toStage }),
      });

      const payload = (await res.json().catch(() => null)) as {
        report?: AnalysisReport;
        event?: PipelineEvent | null;
        error?: string;
      } | null;

      if (!res.ok || !payload?.report) {
        throw new Error(payload?.error ?? "Stage update failed.");
      }

      setCandidates((prev) =>
        prev.map((c) =>
          c.report.id === reportId
            ? {
                ...c,
                report: payload.report!,
                events: payload.event
                  ? [payload.event, ...(c.events ?? [])]
                  : c.events,
              }
            : c
        )
      );
      toast.success(`Moved to ${STAGE_META[toStage].label}`);
    } catch (err) {
      setCandidates(previousSnapshot);
      toast.error(
        err instanceof Error
          ? `${err.message} (reverted)`
          : "Stage update failed (reverted)"
      );
    }
  }

  async function handleBulkStage(toStage: PipelineStage) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const previousSnapshot = candidates;
    setBulkBusy(true);
    setCandidates((prev) =>
      prev.map((c) =>
        selectedIds.has(c.report.id)
          ? { ...c, report: { ...c.report, stage: toStage } }
          : c
      )
    );

    try {
      const res = await fetch("/api/recruiter/reports/bulk-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report_ids: ids, to_stage: toStage }),
      });

      const payload = (await res.json().catch(() => null)) as {
        updated_count?: number;
        updated_reports?: AnalysisReport[];
        events?: PipelineEvent[];
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error ?? "Bulk stage update failed.");
      }

      const reportPatch = new Map(
        (payload?.updated_reports ?? []).map((r) => [r.id, r])
      );
      const eventsPatch = new Map<string, PipelineEvent[]>();
      for (const ev of payload?.events ?? []) {
        const list = eventsPatch.get(ev.analysis_report_id) ?? [];
        list.push(ev);
        eventsPatch.set(ev.analysis_report_id, list);
      }

      setCandidates((prev) =>
        prev.map((c) => {
          const nextRep = reportPatch.get(c.report.id);
          const nextEvs = eventsPatch.get(c.report.id);
          if (!nextRep && !nextEvs) return c;
          return {
            ...c,
            report: nextRep ?? c.report,
            events: nextEvs ? [...nextEvs, ...(c.events ?? [])] : c.events,
          };
        })
      );

      setSelectedIds(new Set());
      toast.success(
        `Moved ${payload?.updated_count ?? ids.length} candidate(s) to ${STAGE_META[toStage].label}`
      );
    } catch (err) {
      setCandidates(previousSnapshot);
      toast.error(
        err instanceof Error
          ? `${err.message} (reverted)`
          : "Bulk update failed (reverted)"
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleRunAutoShortlist() {
    if (!selectedJobId) return;
    setRunningShortlist(true);
    try {
      const res = await fetch(
        `/api/recruiter/jobs/${selectedJobId}/bulk-shortlist`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            shortlistMode === "cutoff"
              ? {
                  mode: "cutoff",
                  cutoff_score: cutoffScore,
                  reject_below: rejectBelow,
                }
              : {
                  mode: "top_n",
                  top_n: Math.max(1, topN),
                  reject_below: rejectBelow,
                }
          ),
        }
      );

      const payload = (await res.json().catch(() => null)) as {
        shortlisted_count?: number;
        rejected_count?: number;
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error ?? "Auto-shortlist failed.");
      }

      if (shortlistMode === "cutoff") {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === selectedJobId
              ? { ...j, auto_shortlist_cutoff: cutoffScore }
              : j
          )
        );
      }

      await loadCandidates(selectedJobId);
      toast.success(
        `Shortlisted ${payload?.shortlisted_count ?? 0}${
          payload?.rejected_count
            ? `, rejected ${payload.rejected_count}`
            : ""
        }`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Auto-shortlist failed."
      );
    } finally {
      setRunningShortlist(false);
    }
  }

  function handleExportCsv() {
    const csvRows = filteredCandidates.map((candidate) => ({
      candidate,
      rank: (rankMap.get(candidate.report.id) ?? 0) + 1,
    }));
    const csv = buildCandidatesCsv(csvRows, blindMode);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = (selectedJob?.title ?? "candidates")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.href = url;
    link.download = `${slug}${blindMode ? "-blind" : ""}-shortlist.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${csvRows.length} rows to CSV`);
  }

  const toggleSelect = (reportId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(reportId)) next.delete(reportId);
      else next.add(reportId);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    const allFilteredSelected =
      filteredCandidates.length > 0 &&
      filteredCandidates.every((c) => selectedIds.has(c.report.id));
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCandidates.map((c) => c.report.id)));
    }
  };

  const selectedForCompare = React.useMemo(() => {
    return Array.from(selectedIds)
      .map((id) => {
        const candidate = candidates.find((c) => c.report.id === id);
        if (!candidate) return null;
        return { candidate, rankIndex: rankMap.get(id) ?? 0 };
      })
      .filter(
        (x): x is { candidate: PipelineCandidate; rankIndex: number } =>
          x !== null
      )
      .slice(0, 3);
  }, [selectedIds, candidates, rankMap]);

  const activeDrawerCandidate =
    candidates.find((c) => c.report.id === drawerReportId) ?? null;

  const hasDemoCandidates = candidates.some((c) =>
    c.resume.file_path.startsWith(`demo/${selectedJobId}/`)
  );

  async function handleSeedDemo50() {
    if (!selectedJobId) return;
    const confirmed = window.confirm(
      "Insert 50 realistic synthetic scored candidates (scores 38–96, zero Gemini quota) into this job?"
    );
    if (!confirmed) return;
    setDemoBusy(true);
    try {
      const res = await fetch(
        `/api/recruiter/jobs/${selectedJobId}/seed-demo`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: true }),
        }
      );
      const payload = (await res.json().catch(() => null)) as {
        seeded?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to seed demo candidates.");
      }
      await loadCandidates(selectedJobId);
      toast.success(`Seeded ${payload?.seeded ?? 50} demo candidates`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Demo seeding failed."
      );
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleClearDemo() {
    if (!selectedJobId) return;
    const confirmed = window.confirm(
      "Remove all synthetic demo candidates from this job? Real uploaded resumes will NOT be touched."
    );
    if (!confirmed) return;
    setDemoBusy(true);
    try {
      const res = await fetch(
        `/api/recruiter/jobs/${selectedJobId}/seed-demo`,
        { method: "DELETE" }
      );
      const payload = (await res.json().catch(() => null)) as {
        cleared?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to clear demo candidates.");
      }
      await loadCandidates(selectedJobId);
      toast.success(`Cleared ${payload?.cleared ?? 0} demo candidate(s)`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to clear demo data."
      );
    } finally {
      setDemoBusy(false);
    }
  }

  const cellPad = density === "compact" ? "py-2" : "py-3.5";

  return (
    <div className="space-y-5 pb-20">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Hiring Pipeline &amp; Leaderboard
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Auto-shortlist 50–200+ applicants, review blindly, compare finalists
            side by side, and drag cards across stages.
          </p>
        </div>

        {selectedJobId ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasDemoCandidates ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={demoBusy}
                onClick={() => void handleClearDemo()}
                className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                {demoBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Clear Demo Data
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={demoBusy}
                onClick={() => void handleSeedDemo50()}
              >
                {demoBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <DatabaseZap className="h-3.5 w-3.5 text-amber-500" />
                )}
                Seed 50 Demo Candidates
              </Button>
            )}
            <Button variant="outline" size="sm" asChild className="w-fit">
              <Link href={`/recruiter/upload?jobId=${selectedJobId}`}>
                <UploadCloud className="h-4 w-4 text-primary" />
                Upload More
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Distinct Blind Screening Active Banner */}
      <AnimatePresence>
        {blindMode ? (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-amber-500/10 px-4 py-3 text-xs"
          >
            <div className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                <EyeOff className="h-4 w-4" />
              </span>
              <div>
                <p className="font-semibold">Blind Screening Mode Active</p>
                <p className="text-muted-foreground">
                  Names, emails, phones, companies, colleges, PDF previews, and
                  email outreach are masked across every view and CSV export.
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setBlindMode(false)}
            >
              Turn Off
            </Button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {jobs.length === 0 ? (
        <EmptyState
          icon={KanbanSquare}
          phaseLabel="No Jobs Yet"
          title="Create a job requisition first"
          description="Once you create a job and bulk-upload resumes, your ranked leaderboard and Kanban pipeline will populate here."
          action={
            <Button asChild>
              <Link href="/recruiter/jobs">Go to Jobs</Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Top Control Bar */}
          <Card>
            <CardContent className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Select job requisition"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="h-9.5 max-w-xs rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground shadow-2xs focus:border-primary focus:outline-none"
                >
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} ({job.status})
                    </option>
                  ))}
                </select>
                <Badge variant="outline" className="font-mono text-[11px]">
                  <Users className="h-3 w-3" />
                  {candidates.length} candidate
                  {candidates.length === 1 ? "" : "s"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* View Switcher */}
                <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
                  <button
                    type="button"
                    onClick={() => setView("table")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      view === "table"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    Leaderboard
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("kanban")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      view === "kanban"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <KanbanSquare className="h-3.5 w-3.5" />
                    Kanban
                  </button>
                </div>

                {/* Density Toggle (table view only) */}
                {view === "table" ? (
                  <div className="hidden sm:inline-flex rounded-lg border border-border bg-muted p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDensity("comfortable")}
                      className={cn(
                        "rounded-md px-2 py-1.5 font-medium cursor-pointer transition-colors",
                        density === "comfortable"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Comfortable
                    </button>
                    <button
                      type="button"
                      onClick={() => setDensity("compact")}
                      className={cn(
                        "rounded-md px-2 py-1.5 font-medium cursor-pointer transition-colors",
                        density === "compact"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Compact
                    </button>
                  </div>
                ) : null}

                {/* Blind Screening Toggle */}
                <Button
                  type="button"
                  size="sm"
                  variant={blindMode ? "default" : "outline"}
                  onClick={() => setBlindMode((prev) => !prev)}
                >
                  {blindMode ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  Blind {blindMode ? "ON" : "OFF"}
                </Button>

                {/* CSV Export */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={filteredCandidates.length === 0}
                  onClick={handleExportCsv}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Collapsible Auto-Shortlist Panel */}
          <Card>
            <button
              type="button"
              onClick={() => setShowAutoShortlist((p) => !p)}
              className="flex w-full items-center justify-between px-4 py-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Sparkles className="h-4 w-4 text-primary" />
                Auto-Shortlist Engine
                <Badge variant="default" className="text-[10px] font-mono">
                  {previewShortlistCount} / {candidates.length} qualify
                </Badge>
              </div>
              {showAutoShortlist ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            {showAutoShortlist ? (
              <CardContent className="border-t border-border pt-4 space-y-3">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setShortlistMode("cutoff")}
                        className={cn(
                          "rounded-md px-2.5 py-1.5 font-medium cursor-pointer",
                          shortlistMode === "cutoff"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground"
                        )}
                      >
                        By Score Cutoff
                      </button>
                      <button
                        type="button"
                        onClick={() => setShortlistMode("top_n")}
                        className={cn(
                          "rounded-md px-2.5 py-1.5 font-medium cursor-pointer",
                          shortlistMode === "top_n"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground"
                        )}
                      >
                        By Top N
                      </button>
                    </div>

                    {shortlistMode === "cutoff" ? (
                      <div className="flex items-center gap-3">
                        <div className="w-40">
                          <Slider
                            min={40}
                            max={95}
                            value={cutoffScore}
                            onValueChange={(v) => setCutoffScore(Math.round(v))}
                          />
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={cutoffScore}
                          onChange={(e) =>
                            setCutoffScore(
                              Math.max(
                                0,
                                Math.min(100, Number(e.target.value) || 0)
                              )
                            )
                          }
                          className="h-9 w-20 font-mono text-xs"
                          aria-label="Score cutoff"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Top</span>
                        <Input
                          type="number"
                          min={1}
                          max={500}
                          value={topN}
                          onChange={(e) =>
                            setTopN(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="h-9 w-20 font-mono text-xs"
                          aria-label="Top N candidates"
                        />
                        <span>candidates</span>
                      </div>
                    )}

                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rejectBelow}
                        onChange={(e) => setRejectBelow(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-primary"
                      />
                      Move remaining &apos;New&apos; to Rejected
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs text-muted-foreground">
                      <strong className="font-mono text-foreground">
                        {previewShortlistCount}
                      </strong>{" "}
                      of {candidates.length} qualify
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      disabled={runningShortlist || candidates.length === 0}
                      onClick={() => void handleRunAutoShortlist()}
                    >
                      {runningShortlist ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Star className="h-3.5 w-3.5" />
                      )}
                      {shortlistMode === "cutoff"
                        ? "Auto-Shortlist"
                        : `Shortlist Top ${topN}`}
                    </Button>
                  </div>
                </div>
              </CardContent>
            ) : null}
          </Card>

          {/* Filters Bar */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      blindMode
                        ? "Search by skill or Candidate #ID..."
                        : "Search by name, email, or skill..."
                    }
                    className="h-9 pl-9 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span>Min Score:</span>
                    <span className="w-6 font-mono font-semibold text-primary tabular-nums">
                      {minScoreFilter}
                    </span>
                    <div className="w-24">
                      <Slider
                        min={0}
                        max={95}
                        step={5}
                        value={minScoreFilter}
                        onValueChange={(v) => setMinScoreFilter(Math.round(v))}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span>Min Exp:</span>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={minExpFilter}
                      onChange={(e) => setMinExpFilter(e.target.value)}
                      placeholder="Any"
                      className="h-8 w-18 text-xs font-mono"
                    />
                  </div>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoOnly}
                      onChange={(e) => setAutoOnly(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-emerald-600"
                    />
                    Auto-Shortlisted Only
                  </label>
                </div>
              </div>

              {/* Stage Pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStageFilter("all")}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                    stageFilter === "all"
                      ? "border-primary bg-primary/10 text-primary dark:bg-indigo-500/20 dark:text-indigo-200"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  )}
                >
                  All ({candidates.length})
                </button>
                {PIPELINE_STAGES.map((st) => {
                  const count = candidates.filter(
                    (c) => c.report.stage === st
                  ).length;
                  const active = stageFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStageFilter(st)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                        active
                          ? "border-primary bg-primary/10 text-primary dark:bg-indigo-500/20 dark:text-indigo-200"
                          : "border-border bg-card text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {STAGE_META[st].label} ({count})
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <Card>
              <CardContent className="p-4 space-y-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <Skeleton key={n} className="h-12 w-full rounded-xl" />
                ))}
              </CardContent>
            </Card>
          ) : candidates.length === 0 ? (
            <EmptyState
              icon={Users}
              phaseLabel="No Scored Candidates"
              title="No resumes have been scored for this job yet"
              description="Bulk upload PDF, DOCX, or ZIP resumes — or click Seed 50 Demo Candidates above to stress-test right away."
              action={
                <Button asChild>
                  <Link href={`/recruiter/upload?jobId=${selectedJobId}`}>
                    <UploadCloud className="h-4 w-4" />
                    Bulk Upload Resumes
                  </Link>
                </Button>
              }
            />
          ) : view === "table" ? (
            /* LEADERBOARD TABLE VIEW */
            <Card className="overflow-hidden">
              <div className="max-h-[68vh] overflow-auto">
                <table className="w-full min-w-[940px] text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-border bg-muted/95 text-[11px] uppercase tracking-wider text-muted-foreground backdrop-blur">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select all visible candidates"
                          checked={
                            filteredCandidates.length > 0 &&
                            filteredCandidates.every((c) =>
                              selectedIds.has(c.report.id)
                            )
                          }
                          onChange={toggleSelectAllFiltered}
                          className="h-3.5 w-3.5 rounded accent-primary"
                        />
                      </th>
                      <th className="px-2 py-3 font-semibold">#Rank</th>
                      <th className="px-3 py-3 font-semibold">Candidate</th>
                      <th className="px-3 py-3 font-semibold">ATS Score</th>
                      <th className="px-3 py-3 font-semibold">Det / Sem</th>
                      <th className="px-3 py-3 font-semibold">Skills</th>
                      <th className="px-3 py-3 font-semibold">Exp</th>
                      <th className="px-3 py-3 font-semibold">Stage</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredCandidates.map((candidate, rowIdx) => {
                      const rankIdx = rankMap.get(candidate.report.id) ?? 0;
                      const overall = Number(
                        candidate.report.overall_ats_score ?? 0
                      );
                      const tone = getScoreTone(overall);
                      const checked = selectedIds.has(candidate.report.id);

                      return (
                        <tr
                          key={candidate.report.id}
                          className={cn(
                            "transition-colors hover:bg-muted/60",
                            rowIdx % 2 === 1 && "bg-muted/[0.18]",
                            checked && "bg-primary/[0.07] dark:bg-indigo-500/12"
                          )}
                        >
                          <td className={cn("px-4", cellPad)}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelect(candidate.report.id)}
                              aria-label={`Select candidate rank ${rankIdx + 1}`}
                              className="h-3.5 w-3.5 rounded accent-primary"
                            />
                          </td>
                          <td
                            className={cn(
                              "px-2 font-mono text-xs font-semibold text-muted-foreground tabular-nums",
                              cellPad
                            )}
                          >
                            #{rankIdx + 1}
                          </td>
                          <td className={cn("px-3", cellPad)}>
                            <button
                              type="button"
                              onClick={() => {
                                setDrawerReportId(candidate.report.id);
                                setDrawerOpen(true);
                              }}
                              className="text-left group cursor-pointer"
                            >
                              <p className="font-semibold text-foreground group-hover:text-primary transition-colors">
                                {getCandidateDisplayName(
                                  candidate,
                                  rankIdx,
                                  blindMode
                                )}
                              </p>
                              {!blindMode ? (
                                <p className="max-w-[200px] truncate text-[11px] text-muted-foreground">
                                  {candidate.resume.parsed_json?.email ||
                                    candidate.resume.file_name}
                                </p>
                              ) : (
                                <p className="text-[11px] text-muted-foreground/70">
                                  Identity anonymized
                                </p>
                              )}
                            </button>
                          </td>
                          <td className={cn("px-3", cellPad)}>
                            <div className="flex items-center gap-2 min-w-[100px]">
                              <ScoreLensGauge score={overall} size="xs" />
                              <div className="flex flex-col leading-tight">
                                <span
                                  className={cn(
                                    "font-mono text-[11px] font-semibold",
                                    tone.text
                                  )}
                                >
                                  {tone.label}
                                </span>
                                {candidate.report.is_auto_shortlisted ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                    <Star
                                      className="h-2.5 w-2.5 shrink-0 fill-current"
                                      aria-hidden="true"
                                    />
                                    Shortlisted
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td
                            className={cn(
                              "px-3 font-mono text-xs text-muted-foreground whitespace-nowrap tabular-nums",
                              cellPad
                            )}
                          >
                            {Number(
                              candidate.report.deterministic_score ?? 0
                            ).toFixed(0)}{" "}
                            /{" "}
                            {Number(
                              candidate.report.semantic_score ?? 0
                            ).toFixed(0)}
                          </td>
                          <td className={cn("px-3 whitespace-nowrap", cellPad)}>
                            <div className="flex items-center gap-1">
                              <Badge
                                variant="success"
                                className="font-mono text-[10px]"
                              >
                                ✓ {candidate.report.matched_skills.length}
                              </Badge>
                              <Badge
                                variant="destructive"
                                className="font-mono text-[10px]"
                              >
                                ✕ {candidate.report.missing_skills.length}
                              </Badge>
                            </div>
                          </td>
                          <td
                            className={cn(
                              "px-3 font-mono text-xs text-foreground/80 whitespace-nowrap tabular-nums",
                              cellPad
                            )}
                          >
                            {getCandidateExpYears(candidate)} yrs
                          </td>
                          <td className={cn("px-3", cellPad)}>
                            <select
                              aria-label="Change candidate stage"
                              value={candidate.report.stage}
                              onChange={(e) =>
                                void handleStageChange(
                                  candidate.report.id,
                                  e.target.value as PipelineStage
                                )
                              }
                              className="h-8 rounded-lg border border-input bg-card px-2 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                            >
                              {PIPELINE_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {STAGE_META[st].label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td
                            className={cn(
                              "px-4 text-right whitespace-nowrap",
                              cellPad
                            )}
                          >
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDrawerReportId(candidate.report.id);
                                  setDrawerOpen(true);
                                }}
                              >
                                Inspect
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label="Compare candidate"
                                onClick={() => {
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev);
                                    next.add(candidate.report.id);
                                    return next;
                                  });
                                  if (selectedIds.size >= 1) {
                                    setCompareOpen(true);
                                  } else {
                                    toast.info(
                                      "Select 1–2 more candidates to compare side by side"
                                    );
                                  }
                                }}
                              >
                                <Scale className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredCandidates.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    No candidates match the current filters.
                  </div>
                ) : null}
              </div>
            </Card>
          ) : (
            /* KANBAN PIPELINE VIEW */
            <div className="flex gap-4 overflow-x-auto pb-4">
              {PIPELINE_STAGES.map((stage) => {
                const colItems = filteredCandidates.filter(
                  (c) => c.report.stage === stage
                );
                const meta = STAGE_META[stage];
                const isDropTarget = dragOverStage === stage;

                return (
                  <div
                    key={stage}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverStage(stage);
                    }}
                    onDragLeave={() => {
                      setDragOverStage((curr) => (curr === stage ? null : curr));
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverStage(null);
                      const droppedId =
                        e.dataTransfer.getData("text/plain") ||
                        draggingReportId;
                      setDraggingReportId(null);
                      if (droppedId) {
                        void handleStageChange(droppedId, stage);
                      }
                    }}
                    className={cn(
                      "flex w-[280px] shrink-0 flex-col rounded-2xl border border-t-4 bg-muted/50 transition-[border-color,background-color,box-shadow] duration-150",
                      meta.headerBorder,
                      isDropTarget
                        ? "border-primary bg-primary/[0.06] ring-2 ring-primary/35"
                        : "border-border"
                    )}
                  >
                    <div className="flex items-center justify-between px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn("h-2 w-2 rounded-full", meta.dotColor)}
                        />
                        <span className="text-xs font-semibold text-foreground">
                          {meta.label}
                        </span>
                      </div>
                      <Badge
                        variant="outline"
                        className="bg-card font-mono text-[10px]"
                      >
                        {colItems.length}
                      </Badge>
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5 p-2.5 min-h-[280px]">
                      {colItems.map((candidate) => {
                        const rankIdx = rankMap.get(candidate.report.id) ?? 0;
                        const overall = Number(
                          candidate.report.overall_ats_score ?? 0
                        );
                        const tone = getScoreTone(overall);

                        return (
                          <div
                            key={candidate.report.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingReportId(candidate.report.id);
                              e.dataTransfer.setData(
                                "text/plain",
                                candidate.report.id
                              );
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => {
                              setDraggingReportId(null);
                              setDragOverStage(null);
                            }}
                            className={cn(
                              "rounded-xl border border-border bg-card p-3.5 shadow-2xs space-y-2.5 cursor-grab active:cursor-grabbing hover:border-primary/50 hover:shadow-sm transition-[border-color,box-shadow]",
                              draggingReportId === candidate.report.id &&
                                "opacity-40 scale-[0.98]"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setDrawerReportId(candidate.report.id);
                                  setDrawerOpen(true);
                                }}
                                className="text-left min-w-0 cursor-pointer"
                              >
                                <p className="truncate text-xs font-semibold text-foreground hover:text-primary">
                                  {getCandidateDisplayName(
                                    candidate,
                                    rankIdx,
                                    blindMode
                                  )}
                                </p>
                                <p className="font-mono text-[10px] text-muted-foreground">
                                  #{rankIdx + 1} ·{" "}
                                  {getCandidateExpYears(candidate)} yrs exp
                                </p>
                              </button>
                              <Badge
                                variant={tone.badgeVariant}
                                className="font-mono text-[11px] tabular-nums shrink-0"
                              >
                                {Math.round(overall)}
                              </Badge>
                            </div>

                            {candidate.report.matched_skills.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {candidate.report.matched_skills
                                  .slice(0, 3)
                                  .map((skill) => (
                                    <Badge
                                      key={skill}
                                      variant="outline"
                                      className="text-[10px]"
                                    >
                                      {skill}
                                    </Badge>
                                  ))}
                              </div>
                            ) : null}

                            <div className="flex items-center justify-between gap-1 border-t border-border/70 pt-2">
                              <select
                                aria-label="Move candidate stage"
                                value={candidate.report.stage}
                                onChange={(e) =>
                                  void handleStageChange(
                                    candidate.report.id,
                                    e.target.value as PipelineStage
                                  )
                                }
                                className="h-7 rounded-md border border-input bg-muted/50 px-1.5 text-[11px] text-foreground focus:border-primary focus:outline-none"
                              >
                                {PIPELINE_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    → {STAGE_META[st].label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  setDrawerReportId(candidate.report.id);
                                  setDrawerOpen(true);
                                }}
                                className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                              >
                                Open
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {colItems.length === 0 ? (
                        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border text-[11px] text-muted-foreground p-4 text-center">
                          Drop candidate here
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Frosted-Glass Floating Bottom Bulk Action Bar */}
      <AnimatePresence>
        {selectedIds.size > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-indigo-300/60 bg-popover/90 px-4 py-3 text-popover-foreground shadow-[0_16px_48px_-12px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-indigo-500/35 dark:bg-popover/90 dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground tabular-nums">
                {selectedIds.size}
              </span>
              <span className="text-xs font-semibold text-foreground">
                selected
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                disabled={bulkBusy}
                onClick={() => void handleBulkStage("shortlisted")}
              >
                Shortlist
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkBusy}
                onClick={() => void handleBulkStage("interview")}
              >
                Interview
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={bulkBusy}
                onClick={() => void handleBulkStage("rejected")}
              >
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkBusy || blindMode}
                title={
                  blindMode
                    ? "Disable Blind Mode to email candidates"
                    : "Email selected candidates"
                }
                onClick={() => setEmailModalOpen(true)}
              >
                <Mail className="h-3.5 w-3.5" />
                Send Email
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  selectedIds.size < 2 || selectedIds.size > 3 || bulkBusy
                }
                onClick={() => setCompareOpen(true)}
              >
                <Scale className="h-3.5 w-3.5" />
                Compare ({selectedIds.size}/3)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds(new Set())}
              >
                Clear
              </Button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Side-by-Side Comparison Modal */}
      <CandidateComparisonModal
        open={compareOpen}
        onOpenChange={setCompareOpen}
        candidates={selectedForCompare}
        blindMode={blindMode}
      />

      {/* Candidate Detail Slide-Over Drawer */}
      <CandidateDetailDrawer
        candidate={activeDrawerCandidate}
        rankIndex={
          activeDrawerCandidate
            ? (rankMap.get(activeDrawerCandidate.report.id) ?? 0)
            : 0
        }
        blindMode={blindMode}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onStageChange={handleStageChange}
        onNotesSaved={(reportId, notes) => {
          setCandidates((prev) =>
            prev.map((c) =>
              c.report.id === reportId
                ? {
                    ...c,
                    report: {
                      ...c.report,
                      recruiter_notes: notes.trim() || null,
                    },
                  }
                : c
            )
          );
        }}
        onDeleted={(resumeId) => {
          setCandidates((prev) => prev.filter((c) => c.resume.id !== resumeId));
          toast.success("Resume permanently deleted");
        }}
        onEmailSent={() => {
          void loadCandidates(selectedJobId);
        }}
      />

      {/* Bulk Email Composer Modal */}
      <EmailComposerModal
        open={emailModalOpen}
        onOpenChange={setEmailModalOpen}
        reportIds={Array.from(selectedIds)}
        blindMode={blindMode}
        onSent={() => {
          void loadCandidates(selectedJobId);
        }}
      />
    </div>
  );
}
