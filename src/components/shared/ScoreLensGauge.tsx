"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface LensSubTick {
  label: string;
  value: number;
}

export interface ScoreLensGaugeProps {
  score: number;
  size?: "xs" | "md" | "lg";
  subTicks?: LensSubTick[];
  className?: string;
}

function getLensColors(score: number) {
  if (score >= 75) {
    return {
      stroke: "var(--score-high)",
      text: "text-emerald-700 dark:text-emerald-400",
      surface:
        "border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-400/25 dark:bg-emerald-400/[0.06]",
      tick: "bg-emerald-500",
    };
  }
  if (score >= 50) {
    return {
      stroke: "var(--score-medium)",
      text: "text-amber-700 dark:text-amber-400",
      surface:
        "border-amber-200/80 bg-amber-50/50 dark:border-amber-400/25 dark:bg-amber-400/[0.06]",
      tick: "bg-amber-500",
    };
  }
  return {
    stroke: "var(--score-low)",
    text: "text-rose-700 dark:text-rose-400",
    surface:
      "border-rose-200/80 bg-rose-50/50 dark:border-rose-400/25 dark:bg-rose-400/[0.06]",
    tick: "bg-rose-500",
  };
}

const SIZE_MAP = {
  xs: { box: 42, strokeWidth: 3.25, ticks: 12, outerTickLen: 2.2 },
  md: { box: 136, strokeWidth: 8.5, ticks: 24, outerTickLen: 5 },
  lg: { box: 156, strokeWidth: 9.5, ticks: 28, outerTickLen: 5.5 },
} as const;

/**
 * Signature visual element of HireLens ATS:
 * Precision optical lens gauge with calibrated reticle ticks, tabular numeric readout,
 * and optional 5-axis hairline sub-score tick strip.
 */
export function ScoreLensGauge({
  score,
  size = "md",
  subTicks,
  className,
}: ScoreLensGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const tone = getLensColors(clamped);
  const spec = SIZE_MAP[size];
  const center = spec.box / 2;
  const outerR = center - 1.5;
  const ringR = outerR - spec.outerTickLen - spec.strokeWidth / 2 - (size === "xs" ? 1 : 3);
  const circumference = 2 * Math.PI * ringR;
  const offset = circumference - (clamped / 100) * circumference;

  const tickAngles = Array.from(
    { length: spec.ticks },
    (_, i) => (i * 360) / spec.ticks
  );

  const svg = (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center",
        size === "xs" && "h-[42px] w-[42px]",
        size === "md" && "h-[136px] w-[136px]",
        size === "lg" && "h-[156px] w-[156px]"
      )}
    >
      <svg
        width={spec.box}
        height={spec.box}
        viewBox={`0 0 ${spec.box} ${spec.box}`}
        aria-label={`Overall ATS score ${Math.round(clamped)} out of 100`}
        role="img"
      >
        {/* Optical reticle ticks around outer lens bezel */}
        <g aria-hidden="true">
          {tickAngles.map((deg, idx) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const isMajor = idx % (spec.ticks / 4) === 0;
            const len = isMajor ? spec.outerTickLen : spec.outerTickLen * 0.55;
            const x1 = center + Math.cos(rad) * (outerR - len);
            const y1 = center + Math.sin(rad) * (outerR - len);
            const x2 = center + Math.cos(rad) * outerR;
            const y2 = center + Math.sin(rad) * outerR;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                strokeWidth={isMajor ? 1.25 : 0.85}
                strokeLinecap="round"
                className={
                  isMajor
                    ? "stroke-slate-400/75 dark:stroke-white/28"
                    : "stroke-slate-300/80 dark:stroke-white/12"
                }
              />
            );
          })}
        </g>

        {/* Hairline recessed track */}
        <circle
          cx={center}
          cy={center}
          r={ringR}
          fill="none"
          strokeWidth={spec.strokeWidth}
          className="stroke-slate-200/85 dark:stroke-white/[0.09]"
        />

        {/* Animated calibrated arc */}
        <motion.circle
          cx={center}
          cy={center}
          r={ringR}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={spec.strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </svg>

      {/* Tabular numeric center readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            "font-mono font-bold tabular-nums leading-none",
            size === "xs" && "text-[11px]",
            size === "md" && "text-3xl tracking-tight",
            size === "lg" && "text-4xl tracking-tight",
            tone.text
          )}
        >
          {Math.round(clamped)}
        </span>
        {size !== "xs" ? (
          <span className="mt-1 font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
            / 100 ATS
          </span>
        ) : null}
      </div>
    </div>
  );

  if (size === "xs") {
    return <div className={cn("inline-flex", className)}>{svg}</div>;
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col items-center justify-center rounded-2xl border p-3.5",
        tone.surface,
        className
      )}
    >
      {svg}
      {subTicks && subTicks.length > 0 ? (
        <div
          className="mt-2.5 flex w-full items-end justify-center gap-2 border-t border-border/70 pt-2.5"
          aria-label="Sub-score calibration ticks"
        >
          {subTicks.slice(0, 5).map((tick) => {
            const pct = Math.max(8, Math.min(100, tick.value));
            const tickTone = getLensColors(tick.value);
            return (
              <div
                key={tick.label}
                className="flex flex-col items-center gap-1"
                title={`${tick.label}: ${tick.value.toFixed(0)}/100`}
              >
                <div className="flex h-6 w-1.5 items-end overflow-hidden rounded-full bg-border">
                  <div
                    className={cn("w-full rounded-full", tickTone.tick)}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[9px] font-medium text-muted-foreground">
                  {tick.label}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
