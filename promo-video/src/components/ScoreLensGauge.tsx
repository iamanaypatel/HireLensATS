import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../styles/theme";

export interface ScoreLensGaugeProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  startFrame?: number;
  durationFrames?: number;
  label?: string;
  dark?: boolean;
}

/**
 * Signature HireLens ATS Score Lens Gauge (animated SVG ring + tabular mono readout).
 */
export const ScoreLensGauge: React.FC<ScoreLensGaugeProps> = ({
  score,
  size = 240,
  strokeWidth = 14,
  startFrame = 10,
  durationFrames = 48,
  label = "ATS FIT SCORE",
  dark = true,
}) => {
  const frame = useCurrentFrame();
  const clamped = Math.max(0, Math.min(100, score));
  const animated = interpolate(
    frame,
    [startFrame, startFrame + Math.max(1, durationFrames)],
    [0, clamped],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    }
  );

  const radius = (size - strokeWidth * 2) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - animated / 100);

  const strokeColor =
    clamped >= 75
      ? COLORS.emeraldBright
      : clamped >= 50
        ? COLORS.amber
        : COLORS.rose;

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={size} height={size} style={{ overflow: "visible" }}>
        <defs>
          <filter id="hl-gauge-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Outer precision ticks */}
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
          const r1 = radius + strokeWidth * 0.72;
          const r2 = radius + strokeWidth * (i % 6 === 0 ? 1.15 : 0.94);
          return (
            <line
              key={i}
              x1={cx + Math.cos(angle) * r1}
              y1={cy + Math.sin(angle) * r1}
              x2={cx + Math.cos(angle) * r2}
              y2={cy + Math.sin(angle) * r2}
              stroke={dark ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.18)"}
              strokeWidth={i % 6 === 0 ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"}
          strokeWidth={strokeWidth}
        />
        {/* Active Arc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${cx} ${cy})`}
          filter="url(#hl-gauge-glow)"
        />
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 4,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontVariantNumeric: "tabular-nums",
              fontSize: Math.round(size * 0.28),
              fontWeight: 800,
              color: dark ? "#F8FAFC" : "#0F172A",
              letterSpacing: "-0.04em",
              lineHeight: 1,
            }}
          >
            {Math.round(animated)}
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: Math.round(size * 0.1),
              fontWeight: 600,
              color: dark ? COLORS.darkMuted : COLORS.lightMuted,
            }}
          >
            /100
          </span>
        </div>
        <span
          style={{
            marginTop: 8,
            fontFamily: FONTS.mono,
            fontSize: Math.max(10, Math.round(size * 0.048)),
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: strokeColor,
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
};
