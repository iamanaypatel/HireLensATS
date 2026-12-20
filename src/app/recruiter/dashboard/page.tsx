import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Files,
  KanbanSquare,
  UploadCloud,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import {
  PipelineFunnelChart,
  ScoreDistributionChart,
  type FunnelStagePoint,
  type ScoreBucketPoint,
} from "@/components/recruiter/RecruiterAnalyticsCharts";
import { StatCard } from "@/components/shared/StatCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function RecruiterDashboardPage() {
  const user = await requireRoleProfile("recruiter");
  const supabase = await createClient();

  const { data: jobsData } = await supabase
    .from("jobs")
    .select("*")
    .eq("recruiter_id", user.id)
    .order("created_at", { ascending: false });

  const jobs = jobsData ?? [];
  const activeJobsCount = jobs.filter((j) => j.status === "active").length;
  const jobIds = jobs.map((j) => j.id);

  let reports: Array<{
    id: string;
    job_id: string | null;
    overall_ats_score: number | null;
    stage: string;
    is_auto_shortlisted: boolean;
  }> = [];

  if (jobIds.length > 0) {
    const { data } = await supabase
      .from("analysis_reports")
      .select("id, job_id, overall_ats_score, stage, is_auto_shortlisted")
      .in("job_id", jobIds);
    reports = data ?? [];
  }

  const totalScreened = reports.length;
  const shortlistedCount = reports.filter(
    (r) =>
      r.stage === "shortlisted" ||
      r.stage === "interview" ||
      r.stage === "offer" ||
      r.stage === "hired"
  ).length;

  const sortedScores = reports
    .map((r) => r.overall_ats_score)
    .filter((s): s is number => typeof s === "number")
    .sort((a, b) => b - a);
  const top10 = sortedScores.slice(0, 10);
  const avgTop10 =
    top10.length > 0
      ? top10.reduce((sum, s) => sum + s, 0) / top10.length
      : null;

  const buckets: ScoreBucketPoint[] = [
    { bucket: "0–49", count: 0, fill: "#e11d48" },
    { bucket: "50–64", count: 0, fill: "#f59e0b" },
    { bucket: "65–74", count: 0, fill: "#d97706" },
    { bucket: "75–84", count: 0, fill: "#10b981" },
    { bucket: "85–100", count: 0, fill: "#059669" },
  ];

  for (const s of sortedScores) {
    if (s < 50) buckets[0]!.count += 1;
    else if (s < 65) buckets[1]!.count += 1;
    else if (s < 75) buckets[2]!.count += 1;
    else if (s < 85) buckets[3]!.count += 1;
    else buckets[4]!.count += 1;
  }

  const stageCounts = new Map<string, number>();
  for (const r of reports) {
    stageCounts.set(r.stage, (stageCounts.get(r.stage) ?? 0) + 1);
  }

  const funnelData: FunnelStagePoint[] = [
    { stage: "New", count: stageCounts.get("new") ?? 0, fill: "#94a3b8" },
    {
      stage: "Shortlisted",
      count: stageCounts.get("shortlisted") ?? 0,
      fill: "#10b981",
    },
    {
      stage: "Interview",
      count: stageCounts.get("interview") ?? 0,
      fill: "#4338ca",
    },
    { stage: "Offer", count: stageCounts.get("offer") ?? 0, fill: "#f59e0b" },
    { stage: "Hired", count: stageCounts.get("hired") ?? 0, fill: "#047857" },
  ];

  const jobCountMap = new Map<string, number>();
  for (const r of reports) {
    if (r.job_id) {
      jobCountMap.set(r.job_id, (jobCountMap.get(r.job_id) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="default" className="mb-2">
            Hiring Workspace Live
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Recruiter Dashboard
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Live analytics across your active jobs, bulk-screened resumes, score
            distribution, and hiring pipeline funnel.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/recruiter/pipeline">
              <KanbanSquare className="h-4 w-4" />
              Open Pipeline
            </Link>
          </Button>
          <Button asChild>
            <Link href="/recruiter/upload">
              <UploadCloud className="h-4 w-4" />
              Upload 50+
            </Link>
          </Button>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Jobs"
          value={String(activeJobsCount)}
          helper={`${jobs.length} total requisition${jobs.length === 1 ? "" : "s"}`}
          icon={Briefcase}
          tone="indigo"
        />
        <StatCard
          label="Total Resumes Screened"
          value={String(totalScreened)}
          helper="Hybrid scored analysis reports"
          icon={Files}
          tone="slate"
        />
        <StatCard
          label="Shortlisted Candidates"
          value={String(shortlistedCount)}
          helper="Shortlisted, Interview, Offer & Hired"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Average Top-10 Score"
          value={avgTop10 !== null ? `${avgTop10.toFixed(1)}` : "—"}
          helper={
            top10.length > 0
              ? `Across top ${top10.length} scored candidate${top10.length === 1 ? "" : "s"}`
              : "Upload resumes to populate"
          }
          icon={Award}
          tone={
            avgTop10 === null
              ? "slate"
              : avgTop10 >= 75
                ? "emerald"
                : avgTop10 >= 50
                  ? "amber"
                  : "rose"
          }
        />
      </div>

      {/* Live Recharts Analytics */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-primary" />
              ATS Score Distribution
            </CardTitle>
            <CardDescription>
              Candidate breakdown across score bands (0–100).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreDistributionChart data={buckets} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <KanbanSquare className="h-4 w-4 text-primary" />
              Hiring Pipeline Funnel
            </CardTitle>
            <CardDescription>
              Stage progression: New → Shortlisted → Interview → Offer → Hired.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PipelineFunnelChart data={funnelData} />
          </CardContent>
        </Card>
      </div>

      {/* Recent Jobs */}
      {jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          phaseLabel="Get Started"
          title="No jobs created yet"
          description="Use the AI JD Builder on the Jobs page to create your first role and start bulk-uploading 50+ resumes."
          action={
            <Button asChild>
              <Link href="/recruiter/jobs">
                Create First Job
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Recent Jobs</CardTitle>
                <CardDescription>
                  Jump straight into bulk uploads or the ranked pipeline.
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/recruiter/jobs">
                  Manage All
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobs.slice(0, 6).map((job) => {
              const count = jobCountMap.get(job.id) ?? 0;
              return (
                <div
                  key={job.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/45 p-4 transition-colors hover:border-primary/35 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {job.title}
                      </p>
                      <Badge
                        variant={
                          job.status === "active" ? "success" : "secondary"
                        }
                        className="capitalize text-[10px]"
                      >
                        {job.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {count} screened candidate{count === 1 ? "" : "s"} ·
                      cutoff ≥ {job.auto_shortlist_cutoff} · weights{" "}
                      {job.weight_skills}/{job.weight_experience}/
                      {job.weight_projects}/{job.weight_education}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/recruiter/upload?jobId=${job.id}`}>
                        <UploadCloud className="h-3.5 w-3.5" />
                        Upload 50+
                      </Link>
                    </Button>
                    <Button size="sm" asChild>
                      <Link href={`/recruiter/pipeline?jobId=${job.id}`}>
                        <KanbanSquare className="h-3.5 w-3.5" />
                        Open Pipeline
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
