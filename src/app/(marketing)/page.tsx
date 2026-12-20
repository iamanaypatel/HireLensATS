import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Database,
  EyeOff,
  FileSearch,
  Gauge,
  Layers,
  Lock,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";
import { AppLogo } from "@/components/shared/AppLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const CANDIDATE_FEATURES = [
  "Deep single-resume ATS audit with section formatting checks",
  "Keyword & skill gap matrix against any target job description",
  "AI bullet rewriter tuned for quantified, recruiter-ready impact",
  "Role-specific interview prep questions built from resume gaps",
];

const RECRUITER_FEATURES = [
  "Bulk upload 50+ PDF, DOCX, or ZIP resumes directly to private storage",
  "Client-driven concurrent queue engineered for Vercel Hobby limits",
  "Hybrid scoring combining deterministic rules & pgvector semantics",
  "Auto-shortlist leaderboard, blind screening toggle & hiring pipeline",
];

const ARCHITECTURE_PILLARS = [
  {
    icon: Zap,
    title: "100% Free-Tier Native",
    description:
      "Single Next.js App Router codebase deployed on Vercel Hobby with zero Python or FastAPI servers to maintain or bill.",
  },
  {
    icon: Database,
    title: "PostgreSQL + pgvector",
    description:
      "Normalized schema with 768-d HNSW cosine indexes, SHA-256 deduplication per job, and immutable pipeline event logs.",
  },
  {
    icon: Lock,
    title: "Private Storage & Strict RLS",
    description:
      "Row-Level Security across every table plus owner-prefixed private buckets ensure candidates and recruiters never cross boundaries.",
  },
  {
    icon: ShieldCheck,
    title: "Verified RBAC Routing",
    description:
      "Middleware refreshes Supabase sessions on the edge and enforces hard separation between /candidate and /recruiter workspaces.",
  },
];

const ROADMAP_PHASES = [
  {
    phase: "Phase 1",
    title: "Foundation, Auth & Database",
    status: "Complete",
    active: true,
    detail: "Next.js App Router, pgvector schema, RLS, RBAC auth, UI shells.",
  },
  {
    phase: "Phase 2",
    title: "Document Ingestion & Storage",
    status: "Next",
    active: false,
    detail: "Direct PDF/DOCX/ZIP uploads, SHA-256 dedupe, text extraction.",
  },
  {
    phase: "Phase 3",
    title: "Hybrid Scoring Engine",
    status: "Planned",
    active: false,
    detail: "Rule-based weighting + Gemini embeddings & pgvector similarity.",
  },
  {
    phase: "Phase 4",
    title: "Candidate Audit Studio",
    status: "Planned",
    active: false,
    detail: "Keyword gap reports, AI bullet rewriter & interview prep kit.",
  },
  {
    phase: "Phase 5",
    title: "Bulk Queue & Pipeline",
    status: "Planned",
    active: false,
    detail: "Concurrent 50+ resume queue, blind mode & Kanban leaderboard.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-white">
          <div className="bg-subtle-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
          <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-22">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="default" className="mb-5 px-3 py-1">
                <Sparkles className="h-3.5 w-3.5" />
                Dual-Mode ATS Intelligence · Vercel Hobby Free Edition
              </Badge>

              <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
                Hire faster with{" "}
                <span className="text-primary">hybrid ATS scoring</span>. Land
                interviews with clarity.
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                A production-grade dual-mode platform connecting deep candidate
                resume audits and high-volume recruiter shortlisting—running
                100% serverlessly on Vercel, Supabase{" "}
                <span className="font-mono text-[0.92em] text-slate-800">
                  pgvector
                </span>
                , and Gemini.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" asChild className="w-full sm:w-auto">
                  <Link href="/signup?role=recruiter">
                    Start as Recruiter
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="w-full sm:w-auto"
                >
                  <Link href="/signup?role=candidate">
                    Audit My Resume
                  </Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Zero separate Python backend
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  50+ bulk resume queue ready
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Strict Supabase RLS isolation
                </span>
              </div>
            </div>

            {/* Preview Score Strip */}
            <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-slate-200 bg-slate-50/90 p-3 shadow-[0_12px_36px_-16px_rgb(15_23_42/0.16)] sm:p-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-primary">
                      <Gauge className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Hybrid Scoring Preview
                      </p>
                      <p className="text-xs text-slate-500">
                        Weighted rubric (40/30/20/10) + 768-d cosine similarity
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    cutoff ≥ 75 → auto-shortlist
                  </Badge>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-emerald-800">
                        Strong Match
                      </span>
                      <Badge variant="success">Shortlisted</Badge>
                    </div>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">
                      88.4
                      <span className="ml-1 text-xs font-normal text-emerald-600">
                        / 100
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-emerald-700/80">
                      9/10 must-have skills · 91% semantic fit
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-amber-800">
                        Partial Match
                      </span>
                      <Badge variant="warning">Review</Badge>
                    </div>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-amber-700">
                      64.0
                      <span className="ml-1 text-xs font-normal text-amber-600">
                        / 100
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-amber-700/80">
                      6/10 must-have skills · 72% semantic fit
                    </p>
                  </div>

                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-rose-800">
                        Low Match
                      </span>
                      <Badge variant="destructive">Gap Flag</Badge>
                    </div>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-rose-700">
                      41.2
                      <span className="ml-1 text-xs font-normal text-rose-600">
                        / 100
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-rose-700/80">
                      3/10 must-have skills · Missing core stack
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Dual-Mode Value Props */}
        <section
          id="dual-mode"
          className="mx-auto max-w-6xl px-4 py-18 sm:px-6 sm:py-22"
        >
          <div className="max-w-2xl">
            <Badge variant="secondary" className="mb-3">
              Dual-Mode Architecture
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950">
              One platform, two precision workspaces
            </h2>
            <p className="mt-3 text-slate-600">
              Role-isolated dashboards ensure candidates polish their narrative
              while recruiting teams evaluate dozens of resumes consistently and
              without bias.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <Card className="flex flex-col border-slate-200 bg-white">
              <CardHeader>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xl">Candidate Mode</CardTitle>
                  <Badge variant="success">Individual</Badge>
                </div>
                <CardDescription>
                  Beat ATS filters before you hit apply with structured audits,
                  rewrites, and targeted preparation.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-6">
                <ul className="space-y-3">
                  {CANDIDATE_FEATURES.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <FileSearch className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Button variant="outline" asChild className="w-fit">
                  <Link href="/signup?role=candidate">
                    Create candidate account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="flex flex-col border-indigo-200/80 bg-white shadow-[0_2px_12px_-4px_rgb(67_56_202/0.12)]">
              <CardHeader>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-primary">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xl">Recruiter Mode</CardTitle>
                  <Badge variant="default">Hiring Teams</Badge>
                </div>
                <CardDescription>
                  Process 50+ applicant resumes directly to Supabase Storage,
                  rank with custom weights, and shortlist transparently.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-6">
                <ul className="space-y-3">
                  {RECRUITER_FEATURES.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <UploadCloud className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="w-fit">
                  <Link href="/signup?role=recruiter">
                    Create recruiter workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Architecture Pillars */}
        <section
          id="architecture"
          className="border-y border-border bg-white py-18 sm:py-22"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <Badge variant="secondary" className="mb-3">
                  Engineering Foundation
                </Badge>
                <h2 className="text-3xl font-semibold tracking-tight text-slate-950">
                  Built for Vercel Hobby constraints from day one
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
                <EyeOff className="h-4 w-4 text-primary" />
                Blind screening &amp; audit trail ready in schema
              </div>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ARCHITECTURE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Card key={pillar.title} className="bg-slate-50/60">
                    <CardHeader className="pb-3">
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-100 bg-white text-primary shadow-2xs">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-[15px]">
                        {pillar.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {pillar.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Delivery Roadmap */}
        <section
          id="roadmap"
          className="mx-auto max-w-6xl px-4 py-18 sm:px-6 sm:py-22"
        >
          <div className="max-w-2xl">
            <Badge variant="default" className="mb-3">
              <Layers className="h-3.5 w-3.5" />
              Modular Build Roadmap
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950">
              Phase 1 shipped — clean seams for Phases 2–5
            </h2>
            <p className="mt-3 text-slate-600">
              Parsing, embedding generation, hybrid scoring, and bulk queues
              slot cleanly into the database schema and workspace routes already
              established here.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {ROADMAP_PHASES.map((item) => (
              <div
                key={item.phase}
                className={
                  item.active
                    ? "rounded-xl border border-indigo-300 bg-indigo-50/70 p-4"
                    : "rounded-xl border border-border bg-white p-4"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {item.phase}
                  </span>
                  <Badge variant={item.active ? "success" : "secondary"}>
                    {item.status}
                  </Badge>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-1">
            <AppLogo href="/" size="sm" />
            <p className="text-xs text-slate-500">
              Phase 1 Foundation · Next.js App Router, Supabase pgvector &amp;
              Gemini API
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
            <Link href="/login" className="hover:text-slate-900">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-slate-900">
              Create account
            </Link>
            <Link
              href="/api/health"
              className="inline-flex items-center gap-1 hover:text-slate-900"
            >
              <ScanSearch className="h-3.5 w-3.5" />
              Health API
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
