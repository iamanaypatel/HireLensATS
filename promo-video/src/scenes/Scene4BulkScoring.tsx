import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  CheckCircle2,
  Cpu,
  FileArchive,
  Layers,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Caption } from "../components/Caption";
import { ClipCard } from "../components/ClipCard";
import { DigitRoll } from "../components/DigitRoll";
import { COLORS, FONTS, SPRINGS } from "../styles/theme";

const LEADERBOARD_ROWS = [
  { rank: 1, name: "Priya Nair", role: "Full-Stack Engineer · 5.2 yrs", score: 94, det: 92, sem: 95, status: "AUTO-SHORTLISTED" },
  { rank: 2, name: "Alex Morgan", role: "Senior SWE · 6.0 yrs", score: 91, det: 89, sem: 92, status: "AUTO-SHORTLISTED" },
  { rank: 3, name: "Rohan Verma", role: "Platform Engineer · 4.5 yrs", score: 88, det: 86, sem: 89, status: "AUTO-SHORTLISTED" },
  { rank: 4, name: "Maya Patel", role: "Product Engineer · 4.0 yrs", score: 86, det: 83, sem: 88, status: "AUTO-SHORTLISTED" },
  { rank: 5, name: "David Chen", role: "Frontend Lead · 5.5 yrs", score: 84, det: 82, sem: 85, status: "AUTO-SHORTLISTED" },
];

export const Scene4BulkScoring: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const barPct = interpolate(frame, [18, 92], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.darkBg,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: -120,
          left: "30%",
          width: 980,
          height: 620,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(99,102,241,0.22) 0%, transparent 70%)",
          filter: "blur(30px)",
        }}
      />

      {/* Top Split Row: Bulk Upload Queue + Hybrid Formula Card */}
      <div
        style={{
          position: "absolute",
          top: 66,
          left: 96,
          right: 96,
          display: "flex",
          gap: 32,
        }}
      >
        {/* Left: Bulk 50/50 Upload Queue */}
        <ClipCard
          delay={6}
          offsetX={-40}
          offsetY={26}
          dark
          borderColor="rgba(129,140,248,0.34)"
          style={{ flex: 1.25, padding: "30px 36px" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: "rgba(99,102,241,0.18)",
                  border: "1px solid rgba(129,140,248,0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FileArchive size={20} color={COLORS.indigoSoft} />
              </div>
              <div>
                <div style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 700, color: "#F8FAFC" }}>
                  Bulk Resume Queue
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 13, color: "#94A3B8" }}>
                  PDF · DOCX · ZIP · 3 Parallel Workers
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <DigitRoll
                from={0}
                to={50}
                startFrame={16}
                durationFrames={74}
                fontSize={48}
                fontWeight={800}
                color={barPct >= 99 ? COLORS.emeraldBright : "#FFFFFF"}
              />
              <span style={{ fontFamily: FONTS.mono, fontSize: 22, color: "#64748B" }}>/ 50</span>
            </div>
          </div>

          {/* Segmented progress bar */}
          <div
            style={{
              marginTop: 26,
              height: 18,
              borderRadius: 99,
              backgroundColor: "rgba(255,255,255,0.08)",
              overflow: "hidden",
              display: "flex",
              padding: 2,
            }}
          >
            <div
              style={{
                width: `${barPct}%`,
                height: "100%",
                borderRadius: 99,
                background: "linear-gradient(90deg, #6366F1 0%, #818CF8 55%, #34D399 100%)",
                boxShadow: "0 0 22px rgba(52,211,153,0.45)",
              }}
            />
          </div>

          <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between" }}>
            {["Queued", "Parsing", "Scoring", "Done"].map((stage, i) => {
              const reached = barPct >= i * 32;
              return (
                <span
                  key={stage}
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: reached ? (i === 3 ? COLORS.emeraldBright : "#C7D2FE") : "#64748B",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 99,
                      backgroundColor: reached ? (i === 3 ? COLORS.emeraldBright : COLORS.indigoBright) : "#475569",
                    }}
                  />
                  {stage}
                </span>
              );
            })}
          </div>
        </ClipCard>

        {/* Right: Hybrid Scoring Formula Card */}
        <ClipCard
          delay={64}
          offsetX={50}
          offsetY={26}
          dark
          borderColor="rgba(52,211,153,0.34)"
          glowColor="rgba(99,102,241,0.32)"
          style={{ flex: 0.95, padding: "30px 34px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Cpu size={18} color={COLORS.emeraldBright} />
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: COLORS.emeraldBright,
              }}
            >
              Hybrid ATS Formula
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              margin: "18px 0",
            }}
          >
            <div
              style={{
                flex: 1,
                padding: "16px 18px",
                borderRadius: 14,
                backgroundColor: "rgba(99,102,241,0.16)",
                border: "1px solid rgba(129,140,248,0.38)",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: FONTS.mono, fontSize: 38, fontWeight: 800, color: "#FFFFFF" }}>40%</div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 14, fontWeight: 600, color: "#C7D2FE", marginTop: 2 }}>
                Rules &amp; Skills
              </div>
            </div>

            <span style={{ fontFamily: FONTS.mono, fontSize: 30, fontWeight: 700, color: "#94A3B8" }}>+</span>

            <div
              style={{
                flex: 1,
                padding: "16px 18px",
                borderRadius: 14,
                backgroundColor: "rgba(16,185,129,0.16)",
                border: "1px solid rgba(52,211,153,0.40)",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: FONTS.mono, fontSize: 38, fontWeight: 800, color: "#FFFFFF" }}>60%</div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 14, fontWeight: 600, color: "#A7F3D0", marginTop: 2 }}>
                Semantic AI
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: FONTS.mono,
              fontSize: 12,
              color: "#94A3B8",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Layers size={14} color={COLORS.indigoSoft} />
              pgvector (768-dim)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={14} color={COLORS.emeraldBright} />
              Gemini Auto-Fallback
            </span>
          </div>
        </ClipCard>
      </div>

      {/* Bottom: Ranked Leaderboard snapping Top 10 Auto-Shortlisted */}
      <ClipCard
        delay={108}
        offsetY={44}
        dark
        borderColor="rgba(255,255,255,0.14)"
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          top: 344,
          bottom: 142,
          padding: "26px 34px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Trophy size={22} color={COLORS.emeraldBright} />
            <span style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 700, color: "#F8FAFC" }}>
              Ranked Leaderboard
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                fontWeight: 700,
                color: "#6EE7B7",
                backgroundColor: "rgba(16,185,129,0.16)",
                border: "1px solid rgba(52,211,153,0.38)",
                padding: "4px 12px",
                borderRadius: 999,
              }}
            >
              Top 10 Auto-Shortlisted
            </span>
          </div>

          <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: "#94A3B8" }}>
            Cutoff ≥ 75 · Sorted by ATS Score ↓
          </span>
        </div>

        {/* Rows snapping into place */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {LEADERBOARD_ROWS.map((row, idx) => {
            const rowDelay = 122 + idx * 10;
            const p = spring({
              frame: Math.max(0, frame - rowDelay),
              fps,
              config: SPRINGS.snap,
            });
            const rowOpacity = interpolate(frame - rowDelay, [0, 8], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const tx = interpolate(p, [0, 1], [60, 0]);
            return (
              <div
                key={row.rank}
                style={{
                  display: "grid",
                  gridTemplateColumns: "68px 1.4fr 140px 260px 200px",
                  alignItems: "center",
                  padding: "14px 20px",
                  borderRadius: 12,
                  backgroundColor:
                    idx === 0 ? "rgba(16,185,129,0.10)" : "rgba(255,255,255,0.03)",
                  border: `1px solid ${
                    idx === 0 ? "rgba(52,211,153,0.30)" : "rgba(255,255,255,0.07)"
                  }`,
                  opacity: rowOpacity,
                  transform: `translate3d(${tx}px, 0, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 18,
                    fontWeight: 700,
                    color: idx < 3 ? COLORS.emeraldBright : "#94A3B8",
                  }}
                >
                  #{String(row.rank).padStart(2, "0")}
                </span>
                <div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 18, fontWeight: 700, color: "#F8FAFC" }}>
                    {row.name}
                  </div>
                  <div style={{ fontFamily: FONTS.sans, fontSize: 13, color: "#94A3B8" }}>
                    {row.role}
                  </div>
                </div>
                <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: "#CBD5E1" }}>
                  Det {row.det} · Sem {row.sem}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div
                    style={{
                      flex: 1,
                      height: 8,
                      borderRadius: 99,
                      backgroundColor: "rgba(255,255,255,0.08)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${row.score}%`,
                        height: "100%",
                        borderRadius: 99,
                        backgroundColor: COLORS.emeraldBright,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontVariantNumeric: "tabular-nums",
                      fontSize: 22,
                      fontWeight: 800,
                      color: COLORS.emeraldBright,
                      minWidth: 44,
                      textAlign: "right",
                    }}
                  >
                    {row.score}
                  </span>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      fontWeight: 700,
                      padding: "6px 12px",
                      borderRadius: 999,
                      color: "#6EE7B7",
                      backgroundColor: "rgba(16,185,129,0.16)",
                      border: "1px solid rgba(52,211,153,0.34)",
                    }}
                  >
                    <CheckCircle2 size={13} color={COLORS.emeraldBright} />
                    SHORTLISTED
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </ClipCard>

      <Caption
        text="Screen 50+ resumes in seconds. Auto-shortlist by ATS score."
        sublabel="Recruiter Hub"
        startFrame={14}
        endFrame={232}
        dark
        accent={COLORS.indigoBright}
      />
    </AbsoluteFill>
  );
};
