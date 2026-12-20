import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KanbanSquare } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Pipeline",
};

export default function RecruiterPipelinePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
          Hiring Pipeline &amp; Leaderboard
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ranked applicant leaderboard, blind screening toggle, and stage
          transitions tracked in{" "}
          <code className="font-mono text-xs">pipeline_events</code>.
        </p>
      </div>

      <EmptyState
        icon={KanbanSquare}
        phaseLabel="Placeholder · Phase 5"
        title="Auto-Shortlisting Leaderboard & Kanban"
        description="Every stage transition (new, shortlisted, interview, offer, rejected, hired) and recruiter note is already modeled in PostgreSQL with full audit history."
        highlights={[
          "Sorted hybrid ATS leaderboard (0–100 score bands)",
          "One-click blind screening toggle for unbiased review",
          "Kanban stage transitions with immutable event logs",
          "Auto-shortlist badges based on job cutoff threshold",
        ]}
        action={
          <Button variant="outline" asChild>
            <Link href="/recruiter/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
            </Link>
          </Button>
        }
      />
    </div>
  );
}
