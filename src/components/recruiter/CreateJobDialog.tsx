"use client";

import * as React from "react";
import { AlertCircle, ChevronDown, Loader2, Plus, Sparkles, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Job } from "@/types/database";
import type { GeneratedJd } from "@/types/recruiter";
import {
  WeightSliders,
  type WeightValues,
} from "@/components/recruiter/WeightSliders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const DEFAULT_WEIGHTS: WeightValues = {
  weight_skills: 40,
  weight_experience: 30,
  weight_projects: 20,
  weight_education: 10,
  auto_shortlist_cutoff: 75,
};

interface CreateJobDialogProps {
  recruiterId: string;
  onCreated?: (job: Job) => void;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
  triggerSize?: "default" | "sm" | "lg";
}

export function CreateJobDialog({
  recruiterId,
  onCreated,
  triggerLabel = "Create Job",
  triggerVariant = "default",
  triggerSize = "default",
}: CreateJobDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [skillInput, setSkillInput] = React.useState("");
  const [mustHaveSkills, setMustHaveSkills] = React.useState<string[]>([]);
  const [niceInput, setNiceInput] = React.useState("");
  const [niceToHaveSkills, setNiceToHaveSkills] = React.useState<string[]>([]);
  const [minYears, setMinYears] = React.useState("2");
  const [educationReq, setEducationReq] = React.useState("");
  const [weights, setWeights] = React.useState<WeightValues>(DEFAULT_WEIGHTS);
  const [showAdvancedWeights, setShowAdvancedWeights] = React.useState(false);
  const [experienceLevel, setExperienceLevel] = React.useState("Mid-level");
  const [roughKeywords, setRoughKeywords] = React.useState("");
  const [generatingJd, setGeneratingJd] = React.useState(false);
  const [aiNotice, setAiNotice] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function addSkills(
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void
  ) {
    const tokens = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setter((prev) => {
      const existingLower = new Set(prev.map((s) => s.toLowerCase()));
      const next = [...prev];
      for (const token of tokens) {
        if (!existingLower.has(token.toLowerCase())) {
          existingLower.add(token.toLowerCase());
          next.push(token);
        }
      }
      return next.slice(0, 40);
    });
    clearInput();
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setSkillInput("");
    setMustHaveSkills([]);
    setNiceInput("");
    setNiceToHaveSkills([]);
    setMinYears("2");
    setEducationReq("");
    setWeights(DEFAULT_WEIGHTS);
    setExperienceLevel("Mid-level");
    setRoughKeywords("");
    setAiNotice(null);
    setError(null);
  }

  async function handleGenerateJdWithAi() {
    setError(null);
    setAiNotice(null);

    if (!title.trim()) {
      setError("Enter a job title first before generating with AI.");
      return;
    }

    setGeneratingJd(true);
    try {
      const res = await fetch("/api/jobs/generate-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          experience_level: experienceLevel,
          rough_keywords: roughKeywords.trim() || undefined,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | (GeneratedJd & { error?: string })
        | null;

      if (!res.ok || !payload?.description) {
        throw new Error(
          payload?.error ?? "Unable to generate job description."
        );
      }

      setDescription(payload.description);
      setMustHaveSkills(payload.must_have_skills);
      setNiceToHaveSkills(payload.nice_to_have_skills);
      setMinYears(String(payload.min_experience_years));
      setEducationReq(payload.education_requirement);
      setWeights((prev) => ({
        ...prev,
        weight_skills: payload.recommended_weights.skills,
        weight_experience: payload.recommended_weights.experience,
        weight_projects: payload.recommended_weights.projects,
        weight_education: payload.recommended_weights.education,
      }));
      setAiNotice(
        "AI populated description, skills, requirements & recommended weights. Review before saving."
      );
      setShowAdvancedWeights(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate JD with AI."
      );
    } finally {
      setGeneratingJd(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Job title is required.");
      return;
    }

    const numericYears = Number.parseFloat(minYears);
    if (!Number.isFinite(numericYears) || numericYears < 0) {
      setError("Minimum experience years must be 0 or greater.");
      return;
    }

    const mergePending = (list: string[], pending: string): string[] => {
      const out = [...list];
      if (!pending.trim()) return out;
      const lower = new Set(out.map((s) => s.toLowerCase()));
      for (const token of pending.split(",").map((s) => s.trim()).filter(Boolean)) {
        if (!lower.has(token.toLowerCase())) {
          lower.add(token.toLowerCase());
          out.push(token);
        }
      }
      return out.slice(0, 40);
    };

    const finalMustHave = mergePending(mustHaveSkills, skillInput);
    const finalNiceToHave = mergePending(niceToHaveSkills, niceInput);

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: insertError } = await supabase
        .from("jobs")
        .insert({
          recruiter_id: recruiterId,
          title: title.trim(),
          description: description.trim(),
          must_have_skills: finalMustHave,
          nice_to_have_skills: finalNiceToHave,
          min_experience_years: numericYears,
          education_requirement: educationReq.trim() || null,
          weight_skills: weights.weight_skills,
          weight_experience: weights.weight_experience,
          weight_projects: weights.weight_projects,
          weight_education: weights.weight_education,
          auto_shortlist_cutoff: weights.auto_shortlist_cutoff,
          status: "active",
        })
        .select("*")
        .single();

      if (insertError || !data) {
        throw new Error(insertError?.message ?? "Failed to create job.");
      }

      // Automatically trigger pgvector jd_embedding generation (non-blocking if Gemini unset).
      void fetch(`/api/jobs/${data.id}/embed`, { method: "POST" }).catch(() => null);

      onCreated?.(data);
      resetForm();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create job.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize}>
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Job Requisition</DialogTitle>
          <DialogDescription>
            Define skills, scoring weights, and the auto-shortlist cutoff. A
            768-d embedding is generated automatically after save.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="job-title">Job title *</Label>
            <Input
              id="job-title"
              placeholder="Senior Full-Stack Engineer"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={loading || generatingJd}
            />
          </div>

          {/* AI JD Builder */}
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 space-y-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                AI JD Builder
              </div>
              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={loading || generatingJd || !title.trim()}
                onClick={() => void handleGenerateJdWithAi()}
              >
                {generatingJd ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating JD...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate JD with AI
                  </>
                )}
              </Button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <select
                aria-label="Experience level"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                disabled={loading || generatingJd}
                className="h-9 rounded-lg border border-indigo-200 bg-card px-2.5 text-xs text-foreground focus:border-primary focus:outline-none dark:border-indigo-500/30"
              >
                <option value="Intern / Fresher">Intern / Fresher</option>
                <option value="Junior (1-2 yrs)">Junior (1–2 yrs)</option>
                <option value="Mid-level">Mid-level (2–4 yrs)</option>
                <option value="Senior (4-7 yrs)">Senior (4–7 yrs)</option>
                <option value="Staff / Lead (7+ yrs)">Staff / Lead (7+ yrs)</option>
              </select>
              <Input
                placeholder="Optional keywords (e.g. Next.js, Postgres, AWS)"
                value={roughKeywords}
                onChange={(e) => setRoughKeywords(e.target.value)}
                disabled={loading || generatingJd}
                className="h-9 text-xs"
              />
            </div>
            {aiNotice ? (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {aiNotice}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-description">Job description</Label>
            <Textarea
              id="job-description"
              placeholder="Summarize responsibilities, stack, and core outcomes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              disabled={loading}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="job-skills">Must-have skills</Label>
              <div className="flex gap-2">
                <Input
                  id="job-skills"
                  placeholder="React, TypeScript..."
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addSkills(skillInput, setMustHaveSkills, () =>
                        setSkillInput("")
                      );
                    }
                  }}
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    addSkills(skillInput, setMustHaveSkills, () =>
                      setSkillInput("")
                    )
                  }
                  disabled={loading || !skillInput.trim()}
                >
                  Add
                </Button>
              </div>
              {mustHaveSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {mustHaveSkills.map((skill) => (
                    <Badge key={skill} variant="default" className="pr-1">
                      {skill}
                      <button
                        type="button"
                        onClick={() =>
                          setMustHaveSkills((p) => p.filter((s) => s !== skill))
                        }
                        className="ml-1 rounded-full p-0.5 hover:bg-indigo-200/70 dark:hover:bg-indigo-500/30 cursor-pointer"
                        aria-label={`Remove ${skill}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="job-nice-skills">Nice-to-have skills</Label>
              <div className="flex gap-2">
                <Input
                  id="job-nice-skills"
                  placeholder="Docker, GraphQL..."
                  value={niceInput}
                  onChange={(e) => setNiceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addSkills(niceInput, setNiceToHaveSkills, () =>
                        setNiceInput("")
                      );
                    }
                  }}
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    addSkills(niceInput, setNiceToHaveSkills, () =>
                      setNiceInput("")
                    )
                  }
                  disabled={loading || !niceInput.trim()}
                >
                  Add
                </Button>
              </div>
              {niceToHaveSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {niceToHaveSkills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="pr-1">
                      {skill}
                      <button
                        type="button"
                        onClick={() =>
                          setNiceToHaveSkills((p) =>
                            p.filter((s) => s !== skill)
                          )
                        }
                        className="ml-1 rounded-full p-0.5 hover:bg-slate-300/70 dark:hover:bg-white/15 cursor-pointer"
                        aria-label={`Remove ${skill}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="job-min-exp">Min experience (years)</Label>
              <Input
                id="job-min-exp"
                type="number"
                min="0"
                max="40"
                step="0.5"
                value={minYears}
                onChange={(e) => setMinYears(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="job-education">Education requirement</Label>
              <Input
                id="job-education"
                placeholder="e.g. B.S. Computer Science (optional)"
                value={educationReq}
                onChange={(e) => setEducationReq(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-3">
            <button
              type="button"
              aria-expanded={showAdvancedWeights}
              onClick={() => setShowAdvancedWeights((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md cursor-pointer"
            >
              <span>
                Advanced Scoring Weights
                <span className="ml-2 font-mono font-normal text-muted-foreground tabular-nums">
                  {weights.weight_skills}/{weights.weight_experience}/
                  {weights.weight_projects}/{weights.weight_education} · Cutoff ≥{" "}
                  {weights.auto_shortlist_cutoff}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                  showAdvancedWeights ? "rotate-180" : ""
                }`}
              />
            </button>
            {showAdvancedWeights ? (
              <WeightSliders
                value={weights}
                onChange={setWeights}
                disabled={loading}
              />
            ) : null}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Active Job"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
