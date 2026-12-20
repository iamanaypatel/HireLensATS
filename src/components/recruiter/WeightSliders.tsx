"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

export interface WeightValues {
  weight_skills: number;
  weight_experience: number;
  weight_projects: number;
  weight_education: number;
  auto_shortlist_cutoff: number;
}

type WeightKey =
  | "weight_skills"
  | "weight_experience"
  | "weight_projects"
  | "weight_education";

const WEIGHT_FIELDS: Array<{ key: WeightKey; label: string }> = [
  { key: "weight_skills", label: "Skills" },
  { key: "weight_experience", label: "Experience" },
  { key: "weight_projects", label: "Projects" },
  { key: "weight_education", label: "Education" },
];

/**
 * Proportionally rebalances the other 3 weights so the sum always equals exactly 100.
 */
function rebalanceWeights(
  current: WeightValues,
  changedKey: WeightKey,
  newValueRaw: number
): WeightValues {
  const newValue = Math.max(0, Math.min(100, Math.round(newValueRaw)));
  const remaining = 100 - newValue;

  const otherKeys = WEIGHT_FIELDS.map((f) => f.key).filter(
    (k) => k !== changedKey
  );
  const currentOtherSum = otherKeys.reduce((acc, k) => acc + current[k], 0);

  const next: WeightValues = { ...current, [changedKey]: newValue };

  if (currentOtherSum === 0) {
    const base = Math.floor(remaining / otherKeys.length);
    let remainder = remaining - base * otherKeys.length;
    for (const k of otherKeys) {
      next[k] = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
    }
    return next;
  }

  // Largest-remainder rounding guarantees exact sum = 100 with integer weights.
  const scaled = otherKeys.map((k) => {
    const exact = (current[k] / currentOtherSum) * remaining;
    return {
      key: k,
      floor: Math.floor(exact),
      frac: exact - Math.floor(exact),
    };
  });

  let allocated = scaled.reduce((acc, item) => acc + item.floor, 0);
  const byRemainder = [...scaled].sort((a, b) => b.frac - a.frac);
  let idx = 0;
  while (allocated < remaining && idx < byRemainder.length) {
    const entry = byRemainder[idx];
    if (entry) {
      entry.floor += 1;
      allocated += 1;
    }
    idx += 1;
  }

  for (const item of scaled) {
    next[item.key] = item.floor;
  }

  return next;
}

interface WeightSlidersProps {
  value: WeightValues;
  onChange: (next: WeightValues) => void;
  disabled?: boolean;
}

export function WeightSliders({
  value,
  onChange,
  disabled,
}: WeightSlidersProps) {
  const sum =
    value.weight_skills +
    value.weight_experience +
    value.weight_projects +
    value.weight_education;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/45 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
            Scoring Weights
          </p>
          <p className="text-[11px] text-muted-foreground">
            Adjust sliders — remaining weights rebalance automatically to 100%.
          </p>
        </div>
        <Badge
          variant={sum === 100 ? "success" : "destructive"}
          className="font-mono text-[11px]"
        >
          Total: {sum}%
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {WEIGHT_FIELDS.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label
                htmlFor={`slider-${field.key}`}
                className="text-xs text-foreground/85"
              >
                {field.label}
              </Label>
              <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                {value[field.key]}%
              </span>
            </div>
            <Slider
              id={`slider-${field.key}`}
              min={0}
              max={100}
              step={1}
              value={value[field.key]}
              disabled={disabled}
              onValueChange={(val) =>
                onChange(rebalanceWeights(value, field.key, val))
              }
            />
          </div>
        ))}
      </div>

      <div className="border-t border-border pt-3.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <Label
            htmlFor="slider-auto-cutoff"
            className="text-xs font-semibold text-foreground"
          >
            Auto-Shortlist Cutoff Score
          </Label>
          <Badge variant="default" className="font-mono text-[11px] tabular-nums">
            ≥ {value.auto_shortlist_cutoff}
          </Badge>
        </div>
        <Slider
          id="slider-auto-cutoff"
          min={50}
          max={95}
          step={1}
          value={value.auto_shortlist_cutoff}
          disabled={disabled}
          onValueChange={(val) =>
            onChange({ ...value, auto_shortlist_cutoff: Math.round(val) })
          }
        />
        <p className="text-[11px] text-muted-foreground">
          Resumes scoring at or above this threshold are automatically marked{" "}
          <span className="font-medium text-emerald-600 dark:text-emerald-400">Shortlisted</span>.
        </p>
      </div>
    </div>
  );
}
