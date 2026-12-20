import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  FileCheck2,
  FileText,
  Gauge,
  ScanSearch,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";
import {
  ScoreProgressChart,
  type ScoreTrendPoint,
} from "@/components/candidate/ScoreProgressChart";
import { getScoreTone } from "@/components/resumes/ScoreBreakdownCard";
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

export default async function CandidateDashboardPage() {
  const user = await requireRoleProfile("candidate");
  const supabase = await createClient();

  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, file_name")
    .eq("owner_id", user.id);

  const resumeList = resumes ?? [];
  const resumeNameMap = new Map(resumeList.map((r) => [r.id, r.file_name]));
  const resumeIds = resumeList.map((r) => r.id);

  let reports: Array<{
    id: string;
    resume_id: string;
    overall_ats_score: number | null;
    missing_skills: string[];
    job_id: string | null;
    created_at: string;
  }> = [];

  if (resumeIds.length > 0) {
    const { data } = await supabase
      .from("analysis_reports")
      .select(
        "id, resume_id, overall_ats_score, missing_skills, job_id, created_at"
      )
      .in("resume_id", resumeIds)
      .order("created_at", { ascending: false })
      .limit(50);
    reports = data ?? [];
  }

  const scoredReports = reports.filter(
    (r) => typeof r.overall_ats_score === "number"
  );
  const totalAudits = scoredReports.length;
  const latestReport = scoredReports[0] ?? null;
  const latestScore = latestReport
    ? Number(latestReport.overall_ats_score)
    : null;
  const bestScore =
    scoredReports.length > 0
      ? Math.max(...scoredReports.map((r) => Number(r.overall_ats_score)))
      : null;
  const avgScore =
    scoredReports.length > 0
      ? scoredReports.reduce(
          (sum, r) => sum + Number(r.overall_ats_score),
          0
        ) / scoredReports.length
      : null;

  const trendData: ScoreTrendPoint[] = [...scoredReports]
    .reverse()
    .map((r, idx) => {
      const dateLabel = new Date(r.created_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      return {
        id: r.id,
        label: `#${idx + 1}`,
        fileName: resumeNameMap.get(r.resume_id) ?? "Resume",
        score: Number(r.overall_ats_score),
        dateLabel,
      };
    });

  const scoreToneOf = (val: number | null): "emerald" | "amber" | "rose" | "slate" => {
    if (val === null) return "slate";
    if (val >= 75) return "emerald";
    if (val >= 50) return "amber";
    return "rose";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="success" className="mb-2">
            AI Resume Studio Live
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Candidate Dashboard
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your ATS score trajectory, open interactive Studio audits,
            rewrite bullets, and rehearse interview questions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {latestReport ? (
            <Button variant="outline" asChild>
              <Link href={`/candidate/reports/${latestReport.id}`}>
                View Latest Report
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/candidate/analyze">
              <ScanSearch className="h-4 w-4" />
              Analyze New Resume
            </Link>
          </Button>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Audits"
          value={String(totalAudits)}
          helper="Completed hybrid ATS analyses"
          icon={FileCheck2}
          tone="indigo"
        />
        <StatCard
          label="Latest ATS Score"
          value={latestScore !== null ? `${Math.round(latestScore)}` : "—"}
          helper={
            latestReport
              ? (resumeNameMap.get(latestReport.resume_id) ?? "Most recent")
              : "No scored audit yet"
          }
          icon={Gauge}
          tone={scoreToneOf(latestScore)}
        />
        <StatCard
          label="Best Score"
          value={bestScore !== null ? `${Math.round(bestScore)}` : "—"}
          helper="Personal peak across audits"
          icon={Award}
          tone={scoreToneOf(bestScore)}
        />
        <StatCard
          label="Avg. Score"
          value={avgScore !== null ? `${Math.round(avgScore)}` : "—"}
          helper="Average readiness across uploads"
          icon={BarChart3}
          tone={scoreToneOf(avgScore)}
        />
      </div>

      {totalAudits === 0 ? (
        <EmptyState
          icon={FileText}
          phaseLabel="Get Started"
          title="No resume audits yet"
          description="Upload a PDF or DOCX resume to unlock your ATS Score Radar, XYZ bullet rewriter, tailored interview prep, and printable PDF report."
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
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Score Progress AreaChart */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    ATS Score Progress
                  </CardTitle>
                  <CardDescription>
                    Overall hybrid ATS scores across your uploaded revisions.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-[11px]">
                  {totalAudits} upload{totalAudits === 1 ? "" : "s"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <ScoreProgressChart data={trendData} />
            </CardContent>
          </Card>

          {/* Recent Audits List */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Recent Reports</CardTitle>
              <CardDescription>
                Jump directly into your AI Resume Studio.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {scoredReports.slice(0, 5).map((r) => {
                const scoreVal = Number(r.overall_ats_score ?? 0);
                const tone = getScoreTone(scoreVal);
                return (
                  <Link
                    key={r.id}
                    href={`/candidate/reports/${r.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/45 px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {resumeNameMap.get(r.resume_id) ?? "Resume"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {r.job_id || r.missing_skills.length > 0
                          ? "JD Match"
                          : "General Audit"}
                      </p>
                    </div>
                    <Badge
                      variant={tone.badgeVariant}
                      className="font-mono text-[11px] tabular-nums shrink-0"
                    >
                      {Math.round(scoreVal)}
                    </Badge>
                  </Link>
                );
              })}

              <Button
                variant="outline"
                size="sm"
                asChild
                className="mt-2 w-full"
              >
                <Link href="/candidate/reports">
                  View All Reports
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
