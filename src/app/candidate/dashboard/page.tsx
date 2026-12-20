import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  FileText,
  Gauge,
  ScanSearch,
  Sparkles,
  Target,
} from "lucide-react";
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

export default function CandidateDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="success" className="mb-2">
            Phase 1 Ready
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Candidate Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Track your ATS readiness, audit history, and tailored job
            descriptions in one isolated workspace.
          </p>
        </div>

        <Button asChild className="w-fit">
          <Link href="/candidate/analyze">
            <ScanSearch className="h-4 w-4" />
            Analyze Resume
          </Link>
        </Button>
      </div>

      {/* Overview placeholder cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Latest Score"
          value="—"
          helper="No resume audited yet"
          icon={Gauge}
          tone="emerald"
          statusTag="Phase 3"
        />
        <StatCard
          label="Audits"
          value="0"
          helper="Completed single-resume audits"
          icon={FileCheck2}
          tone="indigo"
          statusTag="Phase 4"
        />
        <StatCard
          label="Tailored JDs"
          value="0"
          helper="Target roles compared for gaps"
          icon={Target}
          tone="amber"
          statusTag="Phase 4"
        />
      </div>

      {/* Next-phase guidance */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Score Threshold Guide</CardTitle>
            <CardDescription>
              How hybrid ATS scoring bands will classify your resume once Phases
              2–4 are connected.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                75 – 100
              </p>
              <p className="mt-1 text-sm font-semibold text-emerald-900">
                Strong Fit
              </p>
              <p className="mt-1 text-xs text-emerald-800/80">
                High keyword coverage and semantic match against role criteria.
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                50 – 74
              </p>
              <p className="mt-1 text-sm font-semibold text-amber-900">
                Needs Polish
              </p>
              <p className="mt-1 text-xs text-amber-800/80">
                Core background fits, but missing skills or weak bullet metrics.
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                0 – 49
              </p>
              <p className="mt-1 text-sm font-semibold text-rose-900">
                Major Gaps
              </p>
              <p className="mt-1 text-xs text-rose-800/80">
                Low overlap with must-have skills or ATS formatting barriers.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Upcoming Tools
            </CardTitle>
            <CardDescription>
              Direct seams prepared in your schema.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs text-slate-600">
            <div className="rounded-lg border border-border bg-slate-50 px-3 py-2.5">
              <p className="font-semibold text-slate-800">
                PDF / DOCX Parsing (Phase 2)
              </p>
              <p className="mt-0.5 text-slate-500">
                Direct upload to private <code className="font-mono">resumes</code>{" "}
                bucket under your user ID prefix.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-slate-50 px-3 py-2.5">
              <p className="font-semibold text-slate-800">
                AI Rewrites &amp; Prep (Phase 4)
              </p>
              <p className="mt-0.5 text-slate-500">
                Stored cleanly in{" "}
                <code className="font-mono">bullet_rewrites</code> and{" "}
                <code className="font-mono">interview_questions</code>.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild className="mt-2 w-full">
              <Link href="/candidate/reports">
                View Reports Shell
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <EmptyState
        icon={FileText}
        phaseLabel="Phases 2 & 4"
        title="No resume audits yet"
        description="Your database tables, RLS policies, and private storage bucket are provisioned. Upload and AI audit workflows will plug into this dashboard next."
      />
    </div>
  );
}
