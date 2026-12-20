"use client";

import * as React from "react";
import { AlertCircle, Loader2, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Job } from "@/types/database";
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
  const [minYears, setMinYears] = React.useState("2");
  const [educationReq, setEducationReq] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function addSkillsFromRaw(raw: string) {
    const tokens = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setMustHaveSkills((prev) => {
      const existingLower = new Set(prev.map((s) => s.toLowerCase()));
      const next = [...prev];
      for (const token of tokens) {
        if (!existingLower.has(token.toLowerCase())) {
          existingLower.add(token.toLowerCase());
          next.push(token);
        }
      }
      return next;
    });
    setSkillInput("");
  }

  function removeSkill(skillToRemove: string) {
    setMustHaveSkills((prev) => prev.filter((s) => s !== skillToRemove));
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setSkillInput("");
    setMustHaveSkills([]);
    setMinYears("2");
    setEducationReq("");
    setError(null);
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

    // Include any pending typed skill before saving.
    let finalSkills = [...mustHaveSkills];
    if (skillInput.trim()) {
      const extra = skillInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const lowerSet = new Set(finalSkills.map((s) => s.toLowerCase()));
      for (const item of extra) {
        if (!lowerSet.has(item.toLowerCase())) {
          lowerSet.add(item.toLowerCase());
          finalSkills.push(item);
        }
      }
      finalSkills = finalSkills.slice(0, 40);
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: insertError } = await supabase
        .from("jobs")
        .insert({
          recruiter_id: recruiterId,
          title: title.trim(),
          description: description.trim(),
          must_have_skills: finalSkills,
          min_experience_years: numericYears,
          education_requirement: educationReq.trim() || null,
          weight_skills: 40,
          weight_experience: 30,
          weight_projects: 20,
          weight_education: 10,
          auto_shortlist_cutoff: 75,
          status: "active",
        })
        .select("*")
        .single();

      if (insertError || !data) {
        throw new Error(insertError?.message ?? "Failed to create job.");
      }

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

      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Job Requisition</DialogTitle>
          <DialogDescription>
            Create an active role to attach bulk-uploaded resumes (default rubric
            weights: 40 / 30 / 20 / 10).
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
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
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-description">Job description</Label>
            <Textarea
              id="job-description"
              placeholder="Summarize responsibilities, team context, and core outcomes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-skills">Must-have skills</Label>
            <div className="flex gap-2">
              <Input
                id="job-skills"
                placeholder="Type a skill (e.g. React, TypeScript) and press Enter"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addSkillsFromRaw(skillInput);
                  }
                }}
                disabled={loading}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => addSkillsFromRaw(skillInput)}
                disabled={loading || !skillInput.trim()}
              >
                Add
              </Button>
            </div>
            {mustHaveSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1.5">
                {mustHaveSkills.map((skill) => (
                  <Badge key={skill} variant="default" className="pr-1">
                    {skill}
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      className="ml-1 rounded-full p-0.5 hover:bg-indigo-200/70 cursor-pointer"
                      aria-label={`Remove ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : null}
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
