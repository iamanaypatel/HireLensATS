"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import type { Job } from "@/types/database";
import { CreateJobDialog } from "@/components/recruiter/CreateJobDialog";
import { EditJobDialog } from "@/components/recruiter/EditJobDialog";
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

interface JobsManagerProps {
  recruiterId: string;
  initialJobs: Job[];
}

export function JobsManager({ recruiterId, initialJobs }: JobsManagerProps) {
  const [jobs, setJobs] = React.useState<Job[]>(initialJobs);
  const [rescoringJobId, setRescoringJobId] = React.useState<string | null>(
    null
  );
  const [feedback, setFeedback] = React.useState<
    Record<string, { type: "ok" | "err"; message: string }>
  >({});

  function handleJobCreated(job: Job) {
    setJobs((prev) => [job, ...prev]);
  }

  function handleJobUpdated(
    updatedJob: Job,
    stats?: { updatedCount: number; shortlistedCount: number }
  ) {
    setJobs((prev) =>
      prev.map((j) => (j.id === updatedJob.id ? updatedJob : j))
    );
    if (stats) {
      setFeedback((prev) => ({
        ...prev,
        [updatedJob.id]: {
          type: "ok",
          message: `Updated! Recalculated ${stats.updatedCount} report${
            stats.updatedCount === 1 ? "" : "s"
          } (${stats.shortlistedCount} auto-shortlisted).`,
        },
      }));
    }
  }

  async function handleRecalculate(job: Job) {
    setRescoringJobId(job.id);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[job.id];
      return next;
    });

    try {
      const res = await fetch(`/api/jobs/${job.id}/rescore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weight_skills: job.weight_skills,
          weight_experience: job.weight_experience,
          weight_projects: job.weight_projects,
          weight_education: job.weight_education,
          auto_shortlist_cutoff: Number(job.auto_shortlist_cutoff),
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        job?: Job;
        updatedCount?: number;
        shortlistedCount?: number;
        error?: string;
      } | null;

      if (!res.ok || !payload?.job) {
        throw new Error(payload?.error ?? "Recalculation failed.");
      }

      handleJobUpdated(payload.job, {
        updatedCount: payload.updatedCount ?? 0,
        shortlistedCount: payload.shortlistedCount ?? 0,
      });
    } catch (err) {
      setFeedback((prev) => ({
        ...prev,
        [job.id]: {
          type: "err",
          message:
            err instanceof Error ? err.message : "Failed to recalculate scores.",
        },
      }));
    } finally {
      setRescoringJobId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Jobs
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure custom scoring weights, auto-shortlist cutoffs, and
            recalculate scores instantly across uploaded candidates.
          </p>
        </div>

        <CreateJobDialog
          recruiterId={recruiterId}
          onCreated={handleJobCreated}
        />
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          phaseLabel="Phase 3 Ready"
          title="No job requisitions yet"
          description="Create your first job opening with must-have skills and custom scoring weights to start ranking 50+ resumes."
          action={
            <CreateJobDialog
              recruiterId={recruiterId}
              onCreated={handleJobCreated}
              triggerLabel="Create First Job"
            />
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => {
            const note = feedback[job.id];
            const isRescoring = rescoringJobId === job.id;

            return (
              <Card key={job.id} className="flex flex-col hover:border-primary/35 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{job.title}</CardTitle>
                    <Badge
                      variant={
                        job.status === "active"
                          ? "success"
                          : job.status === "draft"
                            ? "secondary"
                            : "outline"
                      }
                      className="capitalize"
                    >
                      {job.status}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {job.description || "No description provided."}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground/80" />
                      {job.min_experience_years}+ yrs exp
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      weights {job.weight_skills}/{job.weight_experience}/
                      {job.weight_projects}/{job.weight_education}
                    </span>
                    <Badge variant="default" className="font-mono text-[10px]">
                      cutoff ≥ {job.auto_shortlist_cutoff}
                    </Badge>
                  </div>

                  {job.must_have_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {job.must_have_skills.slice(0, 8).map((skill) => (
                        <Badge
                          key={skill}
                          variant="outline"
                          className="text-[11px]"
                        >
                          {skill}
                        </Badge>
                      ))}
                      {job.must_have_skills.length > 8 ? (
                        <Badge variant="secondary" className="text-[11px]">
                          +{job.must_have_skills.length - 8}
                        </Badge>
                      ) : null}
                    </div>
                  ) : null}

                  {note ? (
                    <div
                      className={
                        note.type === "ok"
                          ? "flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                      }
                    >
                      {note.type === "ok" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : null}
                      <span>{note.message}</span>
                    </div>
                  ) : null}
                </CardContent>

                <CardFooter className="flex flex-col gap-2 border-t border-border pt-4">
                  <div className="flex w-full gap-2">
                    <EditJobDialog job={job} onUpdated={handleJobUpdated} />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isRescoring}
                      onClick={() => void handleRecalculate(job)}
                      className="flex-1"
                    >
                      {isRescoring ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Recalculate Scores
                    </Button>
                  </div>
                  <Button
                    variant="default"
                    size="sm"
                    asChild
                    className="w-full justify-between"
                  >
                    <Link href={`/recruiter/upload?jobId=${job.id}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <UploadCloud className="h-3.5 w-3.5" />
                        Bulk Upload &amp; Score
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
