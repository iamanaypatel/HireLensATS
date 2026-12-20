import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Cpu,
  EyeOff,
  FileArchive,
  KanbanSquare,
  Lock,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  Wand2,
} from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";
import { AppLogo } from "@/components/shared/AppLogo";
import { HeroProductPreview } from "@/components/marketing/HeroProductPreview";
import { ProductDemoVideo } from "@/components/marketing/ProductDemoVideo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload",
    subtitle: "Direct browser-to-storage",
    detail:
      "Drop a single PDF/DOCX or unpack a 50+ resume .ZIP right in the browser with instant SHA-256 deduplication.",
    icon: UploadCloud,
  },
  {
    step: "02",
    title: "Hybrid Score",
    subtitle: "Rules + semantic AI",
    detail:
      "Structured extraction, OCR fallback for scanned PDFs, weighted rules (40%), and semantic vector matching (60%).",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Shortlist",
    subtitle: "Rank, compare & act",
    detail:
      "Auto-shortlist by cutoff or Top N, review blindly, compare finalists side by side, and move cards across Kanban.",
    icon: KanbanSquare,
  },
];

const TRUST_BADGES = [
  {
    icon: EyeOff,
    label: "Zero Bias Toggle",
    detail: "Mask names, emails, colleges & PDFs across every view",
  },
  {
    icon: Lock,
    label: "Private Encrypted Storage",
    detail: "Owner-prefixed private buckets protected by strict RLS",
  },
  {
    icon: ShieldCheck,
    label: "Prompt-Injection Shield",
    detail: "Delimited untrusted data blocks & passive-data rules",
  },
  {
    icon: Trash2,
    label: "One-Click Data Deletion",
    detail: "Permanently wipe binaries, parses, scores & audit logs",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-border bg-card">
          <div className="bg-subtle-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_25%,transparent_75%)]" />
          <div className="bg-hero-glow pointer-events-none absolute inset-0" />

          <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <Badge
                variant="default"
                className="mb-5 px-3 py-1 font-medium"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Hybrid ATS · Vercel Hobby &amp; Supabase Free Tier
              </Badge>

              <h1 className="text-balance text-4xl font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[56px] lg:leading-[1.06]">
                Screen 50+ resumes in seconds with{" "}
                <span className="text-primary">
                  hybrid AI &amp; semantic matching
                </span>
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                An editorial hiring dossier for recruiters and a precision audit
                studio for candidates — weighted rules,{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em] text-foreground" translate="no">
                  pgvector
                </code>{" "}
                cosine matching, and blind shortlisting with zero extra servers.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" asChild className="w-full sm:w-auto">
                  <Link href="/try">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Try 2 Free Scans
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="w-full sm:w-auto"
                >
                  <Link href="/signup?role=recruiter">
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    Screen 50+ Resumes
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  asChild
                  className="w-full sm:w-auto"
                >
                  <Link href="/signup?role=candidate">
                    <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Analyze My Resume
                  </Link>
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                No login required for guest scans · Files analyzed in memory and never stored.
              </p>
            </div>

            {/* Interactive Live-Style Product Preview */}
            <HeroProductPreview />
          </div>
        </section>

        {/* BENTO GRID FEATURE SHOWCASE */}
        <section
          id="features"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24"
        >
          <div className="max-w-2xl">
            <Badge variant="secondary" className="mb-3 font-mono text-[11px]">
              Feature Architecture
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Crafted for high-signal hiring &amp; career clarity
            </h2>
            <p className="mt-3 text-muted-foreground">
              Every module runs serverlessly inside Next.js App Router, paired
              with PostgreSQL{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                pgvector
              </code>{" "}
              and zero-bloat client orchestration.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-6">
            {/* Bento 1: Bulk 50+ Resume Engine (wide) */}
            <div className="md:col-span-4 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <FileArchive className="h-5 w-5" />
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">
                  3x concurrent queue
                </Badge>
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                Bulk 50+ Resume Engine
              </h3>
              <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
                Drop PDFs, DOCXs, or a single{" "}
                <code className="font-mono text-xs text-foreground">.ZIP</code>{" "}
                archive. Files unpack in
                the browser, deduplicate via SHA-256, and stream directly to
                private Supabase Storage—bypassing serverless payload limits.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                {[
                  { label: "Queued", pct: "100%", color: "bg-slate-300 dark:bg-zinc-600", count: "50 files" },
                  { label: "Parsing / Scoring", pct: "68%", color: "bg-amber-500", count: "3 active" },
                  { label: "Completed", pct: "94%", color: "bg-emerald-500", count: "47 done" },
                ].map((q) => (
                  <div
                    key={q.label}
                    className="rounded-xl border border-border bg-muted/40 p-3"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-foreground">{q.label}</span>
                      <span className="font-mono text-muted-foreground">{q.count}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                      <div className={`h-full rounded-full ${q.color}`} style={{ width: q.pct }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bento 2: Hybrid ATS Scoring (tall/narrow) */}
            <div className="md:col-span-2 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-emerald-600 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                Hybrid ATS Scoring
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Predictable rule-based precision combined with deep semantic AI
                understanding.
              </p>
              <div className="mt-5 space-y-2.5 rounded-xl border border-border bg-muted/40 p-3.5 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Deterministic Rules</span>
                  <span className="font-bold text-foreground">40%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">AI Rubric + pgvector</span>
                  <span className="font-bold text-primary">60%</span>
                </div>
                <div className="border-t border-border pt-2 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-600 dark:text-emerald-400">Custom weights</span>
                  <span className="text-muted-foreground">sum = 100%</span>
                </div>
              </div>
            </div>

            {/* Bento 3: Blind Screening */}
            <div
              id="for-recruiters"
              className="md:col-span-2 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50 text-amber-600 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                <EyeOff className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                Blind Screening Mode
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                One click anonymizes names, emails, colleges, and PDF previews
                across Leaderboard, Kanban, Compare, and CSV export.
              </p>
              <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50/70 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-300">
                  Anonymized View
                </p>
                <p className="mt-1 font-semibold text-foreground">
                  Candidate #04 · Score 88
                </p>
                <p className="text-[11px] text-muted-foreground">
                  React · Next.js · PostgreSQL · 5.0 yrs
                </p>
              </div>
            </div>

            {/* Bento 4: AI Resume Studio */}
            <div
              id="for-candidates"
              className="md:col-span-2 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-200/80 bg-violet-50 text-violet-600 dark:border-violet-500/25 dark:bg-violet-500/15 dark:text-violet-300">
                <Wand2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                AI Resume Studio
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Radar breakdowns, XYZ bullet rewrites with anti-hallucination{" "}
                <code className="font-mono text-xs text-foreground">[X%]</code>{" "}
                placeholders, interview prep, and A4 PDF export.
              </p>
              <div className="mt-4 space-y-1.5 text-[11px]">
                <div className="rounded-lg border border-rose-200/80 bg-rose-50/60 px-2.5 py-1.5 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
                  − Worked on backend APIs
                </div>
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-2.5 py-1.5 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                  + Cut API latency by <span className="font-mono font-bold">[X%]</span> via Redis caching
                </div>
              </div>
            </div>

            {/* Bento 5: Kanban & Auto-Shortlist */}
            <div className="md:col-span-2 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-300">
                <KanbanSquare className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                Kanban &amp; Auto-Shortlist
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Shortlist Top N or{" "}
                <code className="font-mono text-xs text-foreground">
                  score ≥ cutoff
                </code>{" "}
                in one click, compare 2–3
                finalists side by side, and drag cards with full audit logs.
              </p>
              <div className="mt-4 flex items-center gap-1.5">
                {["New (18)", "Short (12)", "Int (5)", "Hired (2)"].map((col, idx) => (
                  <span
                    key={col}
                    className={
                      idx === 1
                        ? "rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "rounded-md border border-border bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground"
                    }
                  >
                    {col}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3-STEP WORKFLOW STRIP */}
        <section
          id="how-it-works"
          className="border-y border-border bg-card py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto">
              <Badge variant="default" className="mb-3 font-mono text-[11px]">
                3-Step Workflow
              </Badge>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">
                From raw inbox to interview shortlist
              </h2>
            </div>

            <div className="relative mt-12 grid gap-6 md:grid-cols-3">
              {/* Connector line on desktop */}
              <div className="pointer-events-none absolute left-[16.6%] right-[16.6%] top-9 hidden h-px bg-gradient-to-r from-border via-indigo-400/60 to-border md:block" />

              {WORKFLOW_STEPS.map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="relative flex flex-col items-center rounded-2xl border border-border bg-background/70 p-6 text-center"
                  >
                    <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/80 bg-card text-primary shadow-sm dark:border-indigo-500/30">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-4 font-mono text-[11px] font-bold uppercase tracking-widest text-primary">
                      Step {s.step}
                    </span>
                    <h3 className="mt-1 text-lg font-semibold text-foreground">
                      {s.title}
                    </h3>
                    <p className="text-xs font-medium text-muted-foreground">
                      {s.subtitle}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {s.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* TRUST & PRIVACY STRIP */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-16 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_BADGES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 40-SECOND PRODUCT DEMO VIDEO */}
        <ProductDemoVideo />

        {/* FINAL EDITORIAL COBALT DOSSIER CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-2 sm:px-6">
          <div className="overflow-hidden rounded-3xl border border-indigo-900/15 bg-indigo-950 px-6 py-12 text-center text-slate-50 shadow-sm dark:border-indigo-400/20 dark:bg-card dark:text-foreground sm:px-12">
            <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to upgrade how you screen and apply?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-indigo-100/85 dark:text-muted-foreground sm:text-base">
              Launch free on Vercel Hobby &amp; Supabase Free Tier. No credit
              card, no Python servers, zero setup friction.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                size="lg"
                variant="secondary"
                asChild
                className="w-full bg-white text-indigo-950 hover:bg-indigo-50 dark:bg-primary dark:text-primary-foreground dark:hover:bg-indigo-300 sm:w-auto"
              >
                <Link href="/signup?role=recruiter">
                  Screen 50+ Resumes
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="w-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted sm:w-auto"
              >
                <Link href="/signup?role=candidate">Analyze My Resume</Link>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-indigo-100/80 dark:text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                50+ batch uploads
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Blind Screening built-in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Printable A4 PDF audits
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN MULTI-COLUMN FOOTER */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <AppLogo href="/" size="sm" />
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                Dual-mode AI Resume Analyzer &amp; Bulk Recruitment Platform
                engineered for Vercel Hobby, Supabase pgvector &amp; Gemini API.
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-foreground">Product</p>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link href="#features" className="hover:text-foreground">Features</Link></li>
                <li><Link href="#how-it-works" className="hover:text-foreground">How It Works</Link></li>
                <li><Link href="#demo" className="hover:text-foreground">Demo Video</Link></li>
                <li><Link href="/api/health" className="hover:text-foreground">System Health</Link></li>
              </ul>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-foreground">Workspaces</p>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link href="/try" className="hover:text-foreground">Try 2 Free Scans</Link></li>
                <li><Link href="/signup?role=recruiter" className="hover:text-foreground">Recruiter Hub</Link></li>
                <li><Link href="/signup?role=candidate" className="hover:text-foreground">Candidate Studio</Link></li>
                <li><Link href="/login" className="hover:text-foreground">Sign In</Link></li>
              </ul>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-foreground">Security &amp; Stack</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>Supabase RLS &amp; Private Buckets</li>
                <li>Prompt-Injection Defense</li>
                <li>One-Click Resume Deletion</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} HireLens ATS. Built with Next.js App Router.</p>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px]">
              <ScanSearch className="h-3.5 w-3.5 text-primary" />
              Vercel Hobby · 100% Free Edition
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
