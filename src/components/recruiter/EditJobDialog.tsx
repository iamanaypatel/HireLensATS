"use client";

import * as React from "react";
import { AlertCircle, Loader2, SlidersHorizontal, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Job } from "@/types/database";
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

interface EditJobDialogProps {
  job: Job;
  onUpdated: (
    updatedJob: Job,
    stats?: { updatedCount: number; shortlistedCount: number }
  ) => void;
}

export function EditJobDialog({ job, onUpdated }: EditJobDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState(job.title);
  const [description, setDescription] = React.useState(job.description);
  const [skillInput, setSkillInput] = React.useState("");
  const [mustHaveSkills, setMustHaveSkills] = React.useState<string[]>(
    job.must_have_skills
  );
  const [niceInput, setNiceInput] = React.useState("");
  const [niceToHaveSkills, setNiceToHaveSkills] = React.useState<string[]>(
    job.nice_to_have_skills
  );
  const [minYears, setMinYears] = React.useState(
    String(job.min_experience_years)
  );
  const [educationReq, setEducationReq] = React.useState(
    job.education_requirement ?? ""
  );
  const [weights, setWeights] = React.useState<WeightValues>({
    weight_skills: job.weight_skills,
    weight_experience: job.weight_experience,
    weight_projects: job.weight_projects,
    weight_education: job.weight_education,
    auto_shortlist_cutoff: Number(job.auto_shortlist_cutoff),
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setTitle(job.title);
      setDescription(job.description);
      setMustHaveSkills(job.must_have_skills);
      setNiceToHaveSkills(job.nice_to_have_skills);
      setMinYears(String(job.min_experience_years));
      setEducationReq(job.education_requirement ?? "");
      setWeights({
        weight_skills: job.weight_skills,
        weight_experience: job.weight_experience,
        weight_projects: job.weight_projects,
        weight_education: job.weight_education,
        auto_shortlist_cutoff: Number(job.auto_shortlist_cutoff),
      });
      setError(null);
    }
  }, [open, job]);

  function addSkills(
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void
  ) {
    const tokens = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (tokens.length === 0) return;
    setter((prev) => {
      const seen = new Set(prev.map((s) => s.toLowerCase()));
      const next = [...prev];
      for (const t of tokens) {
        if (!seen.has(t.toLowerCase())) {
          seen.add(t.toLowerCase());
          next.push(t);
        }
      }
      return next.slice(0, 40);
    });
    clearInput();
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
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

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: savedMeta, error: updateErr } = await supabase
        .from("jobs")
        .update({
          title: title.trim(),
          description: description.trim(),
          must_have_skills: mustHaveSkills,
          nice_to_have_skills: niceToHaveSkills,
          min_experience_years: numericYears,
          education_requirement: educationReq.trim() || null,
        })
        .eq("id", job.id)
        .select("*")
        .single();

      if (updateErr || !savedMeta) {
        throw new Error(updateErr?.message ?? "Failed to update job details.");
      }

      // Persist weights + instantly recalculate stored analysis_reports (no Gemini cost).
      const rescoreRes = await fetch(`/api/jobs/${job.id}/rescore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(weights),
      });

      const rescorePayload = (await rescoreRes.json().catch(() => null)) as {
        job?: Job;
        updatedCount?: number;
        shortlistedCount?: number;
        error?: string;
      } | null;

      if (!rescoreRes.ok || !rescorePayload?.job) {
        throw new Error(
          rescorePayload?.error ?? "Weights update / rescore failed."
        );
      }

      // Refresh pgvector embedding if job content changed.
      const jdChanged =
        title.trim() !== job.title ||
        description.trim() !== job.description ||
        mustHaveSkills.join("|") !== job.must_have_skills.join("|") ||
        niceToHaveSkills.join("|") !== job.nice_to_have_skills.join("|") ||
        numericYears !== Number(job.min_experience_years) ||
        (educationReq.trim() || null) !== job.education_requirement;

      if (jdChanged) {
        void fetch(`/api/jobs/${job.id}/embed`, { method: "POST" }).catch(
          () => null
        );
      }

      onUpdated(rescorePayload.job, {
        updatedCount: rescorePayload.updatedCount ?? 0,
        shortlistedCount: rescorePayload.shortlistedCount ?? 0,
      });
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Edit &amp; Weights
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Job &amp; Scoring Weights</DialogTitle>
          <DialogDescription>
            Saving recalculates all existing ATS scores for this job instantly
            without extra Gemini API calls.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`edit-title-${job.id}`}>Job title *</Label>
            <Input
              id={`edit-title-${job.id}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`edit-desc-${job.id}`}>Job description</Label>
            <Textarea
              id={`edit-desc-${job.id}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              disabled={loading}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`edit-must-${job.id}`}>Must-have skills</Label>
              <div className="flex gap-2">
                <Input
                  id={`edit-must-${job.id}`}
                  placeholder="Add skill..."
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
                        aria-label={`Remove ${skill}`}
                        className="ml-1 rounded-full p-0.5 hover:bg-indigo-200/70 dark:hover:bg-indigo-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`edit-nice-${job.id}`}>Nice-to-have skills</Label>
              <div className="flex gap-2">
                <Input
                  id={`edit-nice-${job.id}`}
                  placeholder="Add optional skill..."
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
                        aria-label={`Remove ${skill}`}
                        className="ml-1 rounded-full p-0.5 hover:bg-slate-300/70 dark:hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`edit-exp-${job.id}`}>Min experience (years)</Label>
              <Input
                id={`edit-exp-${job.id}`}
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
              <Label htmlFor={`edit-edu-${job.id}`}>Education requirement</Label>
              <Input
                id={`edit-edu-${job.id}`}
                value={educationReq}
                onChange={(e) => setEducationReq(e.target.value)}
                placeholder="Optional"
                disabled={loading}
              />
            </div>
          </div>

          <WeightSliders
            value={weights}
            onChange={setWeights}
            disabled={loading}
          />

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
                  Saving &amp; Recalculating...
                </>
              ) : (
                "Save & Recalculate Scores"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
