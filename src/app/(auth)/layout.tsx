import Link from "next/link";
import { CheckCircle2, EyeOff, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { AppLogo } from "@/components/shared/AppLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Left: Form Column */}
      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border/70 px-6">
          <AppLogo href="/" size="sm" />
          <ThemeToggle className="h-9 w-9 rounded-lg" />
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>

        <footer className="flex items-center justify-between px-6 py-4 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground hover:underline">
            ← Back to HireLens ATS
          </Link>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Protected by Supabase RLS
          </span>
        </footer>
      </div>

      {/* Right: Cohesive Light/Dark Brand Showcase Panel */}
      <aside className="relative hidden overflow-hidden border-l border-border bg-gradient-to-br from-indigo-50 via-white to-slate-100 p-12 text-foreground dark:border-white/10 dark:from-indigo-950/50 dark:via-zinc-950 dark:to-zinc-900 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-45"
          style={{
            background:
              "radial-gradient(65% 55% at 20% 15%, rgba(99, 102, 241, 0.22), transparent 65%), radial-gradient(50% 45% at 90% 85%, rgba(124, 58, 237, 0.16), transparent 65%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-25"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <AppLogo href="/" size="sm" />
          <span className="rounded-full border border-indigo-200/80 bg-card/80 px-3 py-1 font-mono text-[11px] font-medium text-indigo-700 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-white/10 dark:text-indigo-200">
            Dual-Mode ATS
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-3xl font-bold tracking-tight leading-tight text-foreground">
            Fair, evidence-backed screening — and sharper resumes in minutes.
          </h2>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {[
              { icon: Sparkles, text: "40% deterministic rules + 60% semantic AI & pgvector matching" },
              { icon: EyeOff, text: "One-click Blind Screening hides identity across every view" },
              { icon: Lock, text: "Private encrypted Storage with owner-prefixed RLS isolation" },
              { icon: CheckCircle2, text: "Zero hallucinated metrics in Candidate XYZ bullet rewrites" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.text} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-indigo-200/80 bg-indigo-100/80 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span>{item.text}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Clean Metric Card (no fake stock photos) */}
        <div className="relative z-10 rounded-2xl border border-border bg-card/85 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] dark:shadow-none">
          <div className="grid grid-cols-3 gap-4 border-b border-border pb-4 dark:border-white/10">
            <div>
              <p className="font-mono text-2xl font-bold text-foreground tabular-nums">50+</p>
              <p className="text-[11px] text-muted-foreground">Resumes / batch</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">768-d</p>
              <p className="text-[11px] text-muted-foreground">pgvector cosine</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">$0</p>
              <p className="text-[11px] text-muted-foreground">Infra on Free Tier</p>
            </div>
          </div>
          <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
            Engineered to run end-to-end on Vercel Hobby + Supabase Free Tier +
            Gemini API with zero separate backend servers.
          </p>
        </div>
      </aside>
    </div>
  );
}
