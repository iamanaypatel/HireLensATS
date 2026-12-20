import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Database,
  Files,
  KanbanSquare,
  ShieldCheck,
  UploadCloud,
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

export default function RecruiterDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="default" className="mb-2">
            Phase 1 Ready
          </Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            Recruiter Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage job requisitions, bulk 50+ resume ingestion, and hybrid ATS
            shortlisting across your hiring team.
          </p>
        </div>

        <Button asChild className="w-fit">
          <Link href="/recruiter/upload">
            <UploadCloud className="h-4 w-4" />
            Bulk Upload
          </Link>
        </Button>
      </div>

      {/* Overview placeholder cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Active Jobs"
          value="0"
          helper="Published requisitions in public.jobs"
          icon={Briefcase}
          tone="indigo"
          statusTag="Phase 2"
        />
        <StatCard
          label="Total Resumes"
          value="0"
          helper="SHA-256 deduplicated per job"
          icon={Files}
          tone="slate"
          statusTag="Phase 2/5"
        />
        <StatCard
          label="Shortlisted"
          value="0"
          helper="Auto-shortlisted at cutoff ≥ 75"
          icon={CheckCircle2}
          tone="emerald"
          statusTag="Phase 5"
        />
      </div>

      {/* Phase 1 Readiness Summary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Database Schema Highlights
            </CardTitle>
            <CardDescription>
              Pre-built constraints supporting safe high-volume scoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center justify-between rounded-lg border border-border bg-slate-50 px-3 py-2.5">
              <span className="font-medium text-slate-800">
                Rubric weight sum constraint
              </span>
              <Badge variant="outline" className="font-mono text-[11px]">
                40/30/20/10 = 100
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-slate-50 px-3 py-2.5">
              <span className="font-medium text-slate-800">
                Duplicate resume protection
              </span>
              <Badge variant="outline" className="font-mono text-[11px]">
                (job_id, sha256)
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-slate-50 px-3 py-2.5">
              <span className="font-medium text-slate-800">
                Vector search indexes
              </span>
              <Badge variant="outline" className="font-mono text-[11px]">
                HNSW · 768-d
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Workspace Shortcuts
            </CardTitle>
            <CardDescription>
              Inspect the reserved route shells for Phases 2–5.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            <Button variant="outline" asChild className="justify-between">
              <Link href="/recruiter/jobs">
                <span>Jobs Shell</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild className="justify-between">
              <Link href="/recruiter/upload">
                <span>Bulk Upload</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild className="justify-between">
              <Link href="/recruiter/pipeline">
                <span>Pipeline View</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild className="justify-between">
              <Link href="/api/health">
                <span>Health API</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <EmptyState
        icon={KanbanSquare}
        phaseLabel="Phases 2–5"
        title="Ready for your first hiring pipeline"
        description="Authentication, recruiter RBAC enforcement, pgvector tables, and private storage RLS are live. Job CRUD, bulk queueing, and auto-shortlist leaderboards plug in next."
      />
    </div>
  );
}
