"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScoreLensGauge } from "@/components/shared/ScoreLensGauge";
import { cn } from "@/lib/utils";

const MOCK_CANDIDATES = [
  {
    id: "01",
    name: "Aarav Sharma",
    email: "aarav.sharma@domain.io",
    role: "Staff Full-Stack · 6.5 yrs",
    blindRole: "Anonymized Profile · 6.5 yrs",
    score: 91,
    det: 88,
    sem: 93,
    skills: ["TypeScript", "Next.js", "PostgreSQL"],
    shortlisted: true,
  },
  {
    id: "02",
    name: "Maya Chen",
    email: "maya.chen@domain.io",
    role: "Senior Frontend · 4.5 yrs",
    blindRole: "Anonymized Profile · 4.5 yrs",
    score: 82,
    det: 79,
    sem: 84,
    skills: ["React", "TypeScript", "Tailwind"],
    shortlisted: true,
  },
  {
    id: "03",
    name: "Lucas Miller",
    email: "lucas.m@domain.io",
    role: "Backend Engineer · 2.5 yrs",
    blindRole: "Anonymized Profile · 2.5 yrs",
    score: 64,
    det: 58,
    sem: 68,
    skills: ["Node.js", "Docker"],
    shortlisted: false,
  },
];

export function HeroProductPreview() {
  const [blind, setBlind] = React.useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.1, ease: "easeOut" }}
      className="mx-auto mt-14 max-w-4xl"
    >
      <div className="relative rounded-2xl border border-border bg-card/80 p-2 shadow-sm sm:p-3">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {/* Mock App Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  Senior Full-Stack Engineer
                </span>
                <Badge variant="outline" className="hidden font-mono text-[10px] sm:inline-flex">
                  52 screened · cutoff ≥ 75
                </Badge>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBlind((b) => !b)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                blind
                  ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              {blind ? (
                <EyeOff className="h-3 w-3" />
              ) : (
                <Eye className="h-3 w-3" />
              )}
              Blind Screening {blind ? "ON" : "OFF"}
            </button>
          </div>

          {/* Ranked Candidate Rows */}
          <div className="divide-y divide-border/70">
            {MOCK_CANDIDATES.map((cand, idx) => (
              <motion.div
                key={cand.id}
                layout
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-6 shrink-0 font-mono text-xs font-semibold text-muted-foreground">
                    #{idx + 1}
                  </span>
                  <ScoreLensGauge score={cand.score} size="xs" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {blind ? `Candidate #${cand.id}` : cand.name}
                      </p>
                      {cand.shortlisted ? (
                        <Badge variant="success" className="text-[10px]">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Shortlisted
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">
                          Review
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {blind ? cand.blindRole : `${cand.role} · ${cand.email}`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-0">
                  <div className="flex flex-wrap gap-1">
                    {cand.skills.map((skill) => (
                      <Badge
                        key={skill}
                        variant="outline"
                        className="font-mono text-[10px]"
                      >
                        <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
                        {skill}
                      </Badge>
                    ))}
                  </div>
                  <span className="rounded-md bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                    D:{cand.det} · S:{cand.sem}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Live Status Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-2.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3 w-3 text-primary" />
              Interactive preview — toggle Blind Screening above to test PII masking
            </span>
            <span className="font-mono text-[10px]">
              40% rules + 60% semantic vector
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
