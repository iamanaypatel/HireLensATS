"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  FileText,
  FolderGit2,
  Gauge,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Save,
  XCircle,
} from "lucide-react";
import type { PipelineEvent, PipelineStage } from "@/types/database";
import {
  getCandidateDisplayName,
  getCandidateExpYears,
  PIPELINE_STAGES,
  STAGE_META,
  type PipelineCandidate,
} from "@/types/recruiter";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
import { EmailComposerModal } from "@/components/recruiter/EmailComposerModal";
import { ConfirmDeleteDialog } from "@/components/shared/ConfirmDeleteDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type DrawerTab = "overview" | "parsed" | "activity";

interface CandidateDetailDrawerProps {
  candidate: PipelineCandidate | null;
  rankIndex: number;
  blindMode: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStageChange: (reportId: string, toStage: PipelineStage) => Promise<void>;
  onNotesSaved: (reportId: string, notes: string) => void;
  onDeleted?: (resumeId: string) => void;
  onEmailSent?: () => void;
}

export function CandidateDetailDrawer({
  candidate,
  rankIndex,
  blindMode,
  open,
  onOpenChange,
  onStageChange,
  onNotesSaved,
  onDeleted,
  onEmailSent,
}: CandidateDetailDrawerProps) {
  const [tab, setTab] = React.useState<DrawerTab>("overview");
  const [notes, setNotes] = React.useState("");
  const [savingNotes, setSavingNotes] = React.useState(false);
  const [signedUrl, setSignedUrl] = React.useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = React.useState(false);
  const [emailModalOpen, setEmailModalOpen] = React.useState(false);

  React.useEffect(() => {
    if (!candidate) return;
    setNotes(candidate.report.recruiter_notes ?? "");
    setTab("overview");
    setSignedUrl(null);
  }, [candidate]);

  React.useEffect(() => {
    if (!open || !candidate || blindMode) {
      setSignedUrl(null);
      return;
    }

    const controller = new AbortController();
    setLoadingUrl(true);

    fetch(`/api/resumes/${candidate.resume.id}`, {
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((payload: { signedUrl?: string | null }) => {
        if (!controller.signal.aborted) {
          setSignedUrl(payload.signedUrl ?? null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setSignedUrl(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingUrl(false);
      });

    return () => controller.abort();
  }, [open, candidate, blindMode]);

  if (!candidate) return null;

  const { report, resume } = candidate;
  const parsed = resume.parsed_json;
  const overall = Number(report.overall_ats_score ?? 0);
  const tone = getScoreTone(overall);
  const events: PipelineEvent[] = candidate.events ?? [];

  const subScores = [
    { label: "Skills", value: Number(report.skills_score ?? 0) },
    { label: "Experience", value: Number(report.experience_score ?? 0) },
    { label: "Projects", value: Number(report.projects_score ?? 0) },
    { label: "Education", value: Number(report.education_score ?? 0) },
    { label: "Formatting", value: Number(report.formatting_score ?? 0) },
  ];

  async function handleSaveNotes() {
    if (!candidate) return;
    setSavingNotes(true);
    try {
      const res = await fetch(
        `/api/recruiter/reports/${candidate.report.id}/notes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recruiter_notes: notes }),
        }
      );
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error ?? "Failed to save notes.");
      }
      onNotesSaved(candidate.report.id, notes);
      toast.success("Recruiter notes saved.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save notes."
      );
    } finally {
      setSavingNotes(false);
    }
  }

  const tabs: Array<{ id: DrawerTab; label: string; icon: typeof Gauge; count?: number }> = [
    { id: "overview", label: "Overview", icon: Gauge },
    { id: "parsed", label: "Parsed Resume", icon: FileText },
    { id: "activity", label: "Notes & Activity", icon: MessageSquare, count: events.length },
  ];

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full max-w-2xl sm:max-w-2xl overflow-y-auto p-6"
        >
          <SheetHeader className="pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="text-lg">
                {getCandidateDisplayName(candidate, rankIndex, blindMode)}
              </SheetTitle>
              <Badge
                variant={tone.badgeVariant}
                className="font-mono tabular-nums"
              >
                {Math.round(overall)} / 100
              </Badge>
              {blindMode ? (
                <Badge variant="warning">
                  <EyeOff className="h-3 w-3" />
                  Anonymized
                </Badge>
              ) : null}
            </div>
            <SheetDescription className="font-mono text-xs">
              Rank #{rankIndex + 1} · {getCandidateExpYears(candidate)} yrs exp ·
              Det {Number(report.deterministic_score ?? 0).toFixed(0)} / Sem{" "}
              {Number(report.semantic_score ?? 0).toFixed(0)}
            </SheetDescription>
          </SheetHeader>

          {/* Compact Action Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3">
            <select
              aria-label="Candidate stage"
              value={report.stage}
              onChange={(e) =>
                void onStageChange(report.id, e.target.value as PipelineStage)
              }
              className="h-8.5 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
            >
              {PIPELINE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_META[st].label}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              {!blindMode ? (
                loadingUrl ? (
                  <Button variant="outline" size="sm" disabled>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    PDF...
                  </Button>
                ) : signedUrl ? (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Resume PDF
                    </a>
                  </Button>
                ) : null
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={blindMode}
                title={
                  blindMode
                    ? "Disable Blind Mode to email candidate"
                    : "Compose email to candidate"
                }
                onClick={() => setEmailModalOpen(true)}
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </Button>

              <ConfirmDeleteDialog
                triggerVariant="outline"
                triggerSize="sm"
                triggerLabel="Delete"
                onConfirm={async () => {
                  const res = await fetch(`/api/resumes/${resume.id}`, {
                    method: "DELETE",
                  });
                  const payload = (await res.json().catch(() => null)) as {
                    error?: string;
                  } | null;
                  if (!res.ok) {
                    throw new Error(payload?.error ?? "Failed to delete resume.");
                  }
                  onDeleted?.(resume.id);
                  onOpenChange(false);
                }}
              />
            </div>
          </div>

          {/* Drawer Tabs */}
          <div className="mt-4 flex flex-wrap gap-1.5 border-b border-border pb-3">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-primary/10 text-primary dark:bg-indigo-500/20 dark:text-indigo-200"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                  {typeof item.count === "number" && item.count > 0 ? (
                    <span className="rounded-full bg-muted px-1.5 font-mono text-[10px]">
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="mt-5 space-y-4">
            {tab === "overview" ? (
              <>
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground">
                  {blindMode ? (
                    <p className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                      <EyeOff className="h-3.5 w-3.5" />
                      Contact details, company names, education &amp; PDF hidden
                      in Blind Mode.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {parsed?.email ? (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 opacity-60" />
                          {parsed.email}
                        </span>
                      ) : null}
                      {parsed?.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 opacity-60" />
                          {parsed.phone}
                        </span>
                      ) : null}
                      {parsed?.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 opacity-60" />
                          {parsed.location}
                        </span>
                      ) : null}
                      {!parsed?.email && !parsed?.phone && !parsed?.location ? (
                        <span className="font-mono">{resume.file_name}</span>
                      ) : null}
                    </div>
                  )}
                </div>

                {report.ai_summary ? (
                  <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/60 p-4 text-sm leading-relaxed text-foreground/90 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-primary dark:text-indigo-300">
                      AI Evaluation Summary
                    </p>
                    {report.ai_summary}
                  </div>
                ) : null}

                <div className="rounded-xl border border-border p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Sub-Score Breakdown
                  </p>
                  <div className="space-y-2.5">
                    {subScores.map((s) => {
                      const subTone = getScoreTone(s.value);
                      return (
                        <div key={s.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-foreground/90">
                              {s.label}
                            </span>
                            <span
                              className={cn(
                                "font-mono font-semibold tabular-nums",
                                subTone.text
                              )}
                            >
                              {s.value.toFixed(1)} / 100
                            </span>
                          </div>
                          <Progress
                            value={s.value}
                            className="h-2"
                            indicatorClassName={subTone.bar}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06]">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Matched ({report.matched_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.matched_skills.length > 0 ? (
                        report.matched_skills.map((s) => (
                          <Badge key={s} variant="success" className="text-[11px]">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3.5 dark:border-rose-500/20 dark:bg-rose-500/[0.06]">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <XCircle className="h-3.5 w-3.5" />
                      Missing ({report.missing_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.missing_skills.length > 0 ? (
                        report.missing_skills.map((s) => (
                          <Badge key={s} variant="destructive" className="text-[11px]">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-border p-3.5 space-y-1.5">
                    <p className="font-semibold text-foreground">Strengths</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {report.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-border p-3.5 space-y-1.5">
                    <p className="font-semibold text-foreground">Red Flags</p>
                    {report.red_flags.length > 0 ? (
                      <ul className="space-y-1 text-muted-foreground">
                        {report.red_flags.map((rf, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />
                            <span>{rf}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-emerald-600 dark:text-emerald-400">
                        No major red flags flagged.
                      </p>
                    )}
                  </div>
                </div>
              </>
            ) : tab === "parsed" ? (
              !parsed ? (
                <p className="text-sm text-muted-foreground">
                  No parsed resume data available yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {parsed.experience.length > 0 ? (
                    <div className="rounded-xl border border-border p-4 space-y-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <Briefcase className="h-3.5 w-3.5 text-primary" />
                        Experience
                      </p>
                      <div className="space-y-3">
                        {parsed.experience.map((exp, idx) => (
                          <div
                            key={idx}
                            className="border-l-2 border-indigo-500/30 pl-3 text-xs"
                          >
                            <p className="font-semibold text-foreground">
                              {exp.role || "Role"}{" "}
                              {exp.company ? (
                                <span className="font-normal text-muted-foreground">
                                  · {blindMode ? "Company (anonymized)" : exp.company}
                                </span>
                              ) : null}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {exp.start_date || "?"} – {exp.end_date || "Present"}
                            </p>
                            {exp.highlights.slice(0, 4).map((b, bIdx) => (
                              <p key={bIdx} className="mt-1 text-muted-foreground">
                                • {b}
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {parsed.projects.length > 0 ? (
                    <div className="rounded-xl border border-border p-4 space-y-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <FolderGit2 className="h-3.5 w-3.5 text-primary" />
                        Projects
                      </p>
                      <div className="space-y-2.5 text-xs">
                        {parsed.projects.map((p, idx) => (
                          <div key={idx} className="rounded-lg bg-muted/50 p-3">
                            <p className="font-semibold text-foreground">
                              {p.title || "Project"}
                            </p>
                            {p.description ? (
                              <p className="mt-0.5 text-muted-foreground">
                                {p.description}
                              </p>
                            ) : null}
                            {p.tech_stack.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {p.tech_stack.map((t) => (
                                  <Badge key={t} variant="outline" className="text-[10px]">
                                    {t}
                                  </Badge>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {!blindMode && parsed.education.length > 0 ? (
                    <div className="rounded-xl border border-border p-4 space-y-2 text-xs">
                      <p className="font-semibold uppercase tracking-wide text-muted-foreground">
                        Education
                      </p>
                      {parsed.education.map((edu, idx) => (
                        <p key={idx} className="text-foreground/90">
                          <strong>
                            {edu.degree}
                            {edu.field ? ` in ${edu.field}` : ""}
                          </strong>{" "}
                          — {edu.institution || "Institution"}{" "}
                          {edu.end_year ? `(${edu.end_year})` : ""}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-border p-4 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Internal Recruiter Notes
                  </p>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={4}
                    placeholder="Add private evaluation notes for your hiring team..."
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingNotes}
                      onClick={() => void handleSaveNotes()}
                    >
                      {savingNotes ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Save Notes
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border border-border p-4 space-y-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    Pipeline Activity Timeline
                  </p>
                  {events.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No stage transitions recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {events.map((ev) => (
                        <div
                          key={ev.id}
                          className="border-l-2 border-indigo-500/40 pl-3 text-xs"
                        >
                          <p className="font-medium text-foreground">
                            Moved from{" "}
                            <span className="capitalize">
                              {ev.from_stage ?? "start"}
                            </span>{" "}
                            →{" "}
                            <span className="capitalize font-semibold text-primary">
                              {ev.to_stage}
                            </span>
                          </p>
                          {ev.note ? (
                            <p className="mt-0.5 text-muted-foreground">
                              {ev.note}
                            </p>
                          ) : null}
                          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/80">
                            {new Date(ev.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <EmailComposerModal
        open={emailModalOpen}
        onOpenChange={setEmailModalOpen}
        reportIds={[report.id]}
        blindMode={blindMode}
        onSent={onEmailSent}
      />
    </>
  );
}
