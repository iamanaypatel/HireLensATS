"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, Clock, UploadCloud } from "lucide-react";
import type { Job } from "@/types/database";
import { CreateJobDialog } from "@/components/recruiter/CreateJobDialog";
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

  function handleJobCreated(job: Job) {
    setJobs((prev) => [job, ...prev]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Jobs
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create active requisitions to organize bulk resume uploads and
            deduplicate applicants per job.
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
          phaseLabel="Phase 2 Ready"
          title="No job requisitions yet"
          description="Create your first job opening with must-have skills and minimum experience to start uploading 50+ resumes."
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
          {jobs.map((job) => (
            <Card key={job.id} className="flex flex-col">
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
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {job.min_experience_years}+ yrs exp
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    weights {job.weight_skills}/{job.weight_experience}/
                    {job.weight_projects}/{job.weight_education}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    cutoff ≥ {job.auto_shortlist_cutoff}
                  </span>
                </div>

                {job.must_have_skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {job.must_have_skills.slice(0, 8).map((skill) => (
                      <Badge key={skill} variant="outline" className="text-[11px]">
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
              </CardContent>

              <CardFooter className="border-t border-slate-100 pt-4">
                <Button variant="outline" size="sm" asChild className="w-full justify-between">
                  <Link href={`/recruiter/upload?jobId=${job.id}`}>
                    <span className="inline-flex items-center gap-1.5">
                      <UploadCloud className="h-3.5 w-3.5 text-primary" />
                      Bulk Upload Resumes
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
