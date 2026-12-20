import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  ArrowRight,
  Check,
  EyeOff,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Caption } from "../components/Caption";
import { ClipCard } from "../components/ClipCard";
import { COLORS, FONTS, SPRINGS } from "../styles/theme";

const BLIND_CANDIDATES = [
  { id: "Candidate #01", real: "Priya Nair", email: "priya.nair@gmail.com", school: "IIT Bombay", score: 94, skills: ["React", "TypeScript", "PostgreSQL"] },
  { id: "Candidate #02", real: "Alex Morgan", email: "alex.morgan@dev.io", school: "Stanford Univ.", score: 91, skills: ["Next.js", "Node.js", "AWS"] },
  { id: "Candidate #03", real: "Rohan Verma", email: "rohan.v@outlook.com", school: "NIT Trichy", score: 88, skills: ["Python", "pgvector", "Docker"] },
];

export const Scene5BlindStudio: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Beat 1: Blind Screening toggle flips ON at local frame 39 (27.3s exact SFX sync)
  const toggleOn = frame >= 39;
  const toggleAnim = spring({
    frame: Math.max(0, frame - 39),
    fps,
    config: SPRINGS.snap,
  });

  // Beat 2: Smooth glide to AI Bullet Rewriter at local frame 102 (~29.4s whoosh SFX)
  const showRewriter = interpolate(frame, [96, 118], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blindOpacity = interpolate(frame, [94, 112], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const copiedShown = frame >= 145;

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

      {/* Ambient glow shifts from indigo/amber -> emerald when Rewriter enters */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: toggleOn
            ? "radial-gradient(circle at 50% 42%, rgba(245,158,11,0.12), transparent 60%)"
            : "radial-gradient(circle at 50% 42%, rgba(99,102,241,0.16), transparent 60%)",
        }}
      />

      {/* BEAT 1: Blind Screening Mode */}
      <div
        style={{
          position: "absolute",
          inset: "82px 180px 140px 180px",
          opacity: blindOpacity,
          transform: `translate3d(${interpolate(showRewriter, [0, 1], [0, -120])}px, 0, 0)`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <ClipCard
          delay={0}
          offsetY={26}
          dark
          borderColor={toggleOn ? "rgba(245,158,11,0.45)" : "rgba(255,255,255,0.14)"}
          glowColor={toggleOn ? "rgba(245,158,11,0.22)" : "rgba(99,102,241,0.20)"}
          style={{ padding: "38px 46px" }}
        >
          {/* Header + Toggle Switch */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: 24,
              borderBottom: "1px solid rgba(255,255,255,0.10)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: toggleOn
                    ? "rgba(245,158,11,0.18)"
                    : "rgba(99,102,241,0.18)",
                  border: `1px solid ${
                    toggleOn ? "rgba(245,158,11,0.4)" : "rgba(129,140,248,0.35)"
                  }`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <EyeOff size={24} color={toggleOn ? "#FCD34D" : COLORS.indigoSoft} />
              </div>
              <div>
                <div style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 700, color: "#F8FAFC" }}>
                  Blind Screening Mode
                </div>
                <div style={{ fontFamily: FONTS.sans, fontSize: 16, color: "#94A3B8" }}>
                  Anonymize names, emails, phones &amp; colleges in one click
                </div>
              </div>
            </div>

            {/* Interactive pill toggle */}
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 16,
                  fontWeight: 700,
                  color: toggleOn ? "#FCD34D" : "#94A3B8",
                }}
              >
                {toggleOn ? "ON" : "OFF"}
              </span>
              <div
                style={{
                  width: 78,
                  height: 42,
                  borderRadius: 99,
                  backgroundColor: toggleOn ? COLORS.amber : "#334155",
                  padding: 4,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 99,
                    backgroundColor: "#FFFFFF",
                    transform: `translateX(${interpolate(toggleAnim, [0, 1], [0, 36])}px)`,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Active Banner */}
          {toggleOn ? (
            <div
              style={{
                marginTop: 20,
                padding: "12px 18px",
                borderRadius: 12,
                backgroundColor: "rgba(245,158,11,0.12)",
                border: "1px solid rgba(245,158,11,0.30)",
                display: "flex",
                alignItems: "center",
                gap: 10,
                color: "#FDE68A",
                fontFamily: FONTS.mono,
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              <ShieldAlert size={18} color="#FBBF24" />
              <span>BLIND SCREENING ACTIVE — Reviewing strictly on skills, projects &amp; ATS score</span>
            </div>
          ) : null}

          {/* Candidate rows cross-blurring to anonymized IDs */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
            {BLIND_CANDIDATES.map((c) => {
              const piiBlur = interpolate(toggleAnim, [0, 1], [0, 10]);
              return (
                <div
                  key={c.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.4fr 1.2fr 1.4fr 100px",
                    alignItems: "center",
                    padding: "22px 26px",
                    borderRadius: 16,
                    backgroundColor: "rgba(255,255,255,0.035)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: toggleOn ? FONTS.mono : FONTS.display,
                        fontSize: 22,
                        fontWeight: 700,
                        color: toggleOn ? "#FDE68A" : "#F8FAFC",
                      }}
                    >
                      {toggleOn ? c.id : c.real}
                    </div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 14,
                        color: "#94A3B8",
                        filter: toggleOn ? `blur(${piiBlur}px)` : "none",
                        opacity: toggleOn ? 0.35 : 1,
                        marginTop: 4,
                      }}
                    >
                      {toggleOn ? "redacted@anonymous.local" : c.email}
                    </div>
                  </div>

                  <div
                    style={{
                      fontFamily: FONTS.sans,
                      fontSize: 16,
                      color: "#CBD5E1",
                      filter: toggleOn ? `blur(${piiBlur}px)` : "none",
                      opacity: toggleOn ? 0.32 : 1,
                    }}
                  >
                    {toggleOn ? "University Hidden" : c.school}
                  </div>

                  <div style={{ display: "flex", gap: 8 }}>
                    {c.skills.map((s) => (
                      <span
                        key={s}
                        style={{
                          fontFamily: FONTS.sans,
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#A7F3D0",
                          backgroundColor: "rgba(16,185,129,0.14)",
                          border: "1px solid rgba(52,211,153,0.3)",
                          padding: "6px 12px",
                          borderRadius: 999,
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 28,
                      fontWeight: 800,
                      color: COLORS.emeraldBright,
                      textAlign: "right",
                    }}
                  >
                    {c.score}
                  </div>
                </div>
              );
            })}
          </div>
        </ClipCard>
      </div>

      {/* BEAT 2: Before → After XYZ Bullet Rewriter */}
      <div
        style={{
          position: "absolute",
          inset: "82px 130px 140px 130px",
          opacity: showRewriter,
          transform: `translate3d(${interpolate(showRewriter, [0, 1], [140, 0])}px, 0, 0)`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            backgroundColor: COLORS.darkSurfaceElevated,
            border: "1px solid rgba(52,211,153,0.36)",
            borderRadius: 24,
            padding: "40px 46px",
            boxShadow: "0 36px 100px -24px rgba(0,0,0,0.85), 0 0 80px -24px rgba(16,185,129,0.28)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 28,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Sparkles size={24} color={COLORS.emeraldBright} />
              <div>
                <div style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 700, color: "#F8FAFC" }}>
                  AI Bullet Rewriter · XYZ Formula
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 14, color: "#94A3B8" }}>
                  Zero hallucination · Bracket placeholders for real metrics
                </div>
              </div>
            </div>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: 999,
                fontFamily: FONTS.mono,
                fontSize: 14,
                fontWeight: 700,
                backgroundColor: copiedShown ? "rgba(16,185,129,0.2)" : "rgba(99,102,241,0.2)",
                border: `1px solid ${copiedShown ? "rgba(52,211,153,0.45)" : "rgba(129,140,248,0.4)"}`,
                color: copiedShown ? "#6EE7B7" : "#C7D2FE",
              }}
            >
              {copiedShown ? <Check size={16} /> : null}
              {copiedShown ? "Copied to Clipboard" : "Copy Rewritten"}
            </span>
          </div>

          {/* Side-by-Side Diff Card */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 56px 1.2fr", gap: 18, alignItems: "stretch" }}>
            {/* Original (Rose tint) */}
            <div
              style={{
                padding: "30px 28px",
                borderRadius: 18,
                backgroundColor: "rgba(244,63,94,0.09)",
                border: "1px solid rgba(244,63,94,0.34)",
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "#FDA4AF",
                  marginBottom: 14,
                }}
              >
                Before · Original
              </div>
              <p
                style={{
                  fontFamily: FONTS.sans,
                  fontSize: 22,
                  lineHeight: 1.5,
                  color: "#FFE4E6",
                  margin: 0,
                  textDecoration: "line-through",
                  textDecorationColor: "rgba(244,63,94,0.5)",
                }}
              >
                Worked on backend APIs and improved database query performance for the dashboard.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 99,
                  backgroundColor: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.14)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowRight size={22} color="#F8FAFC" />
              </div>
            </div>

            {/* XYZ Rewritten (Emerald tint) */}
            <div
              style={{
                padding: "30px 28px",
                borderRadius: 18,
                backgroundColor: "rgba(16,185,129,0.10)",
                border: "1px solid rgba(52,211,153,0.40)",
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "#6EE7B7",
                  marginBottom: 14,
                }}
              >
                After · XYZ Formula Rewritten
              </div>
              <p
                style={{
                  fontFamily: FONTS.sans,
                  fontSize: 22,
                  lineHeight: 1.5,
                  color: "#ECFDF5",
                  margin: 0,
                }}
              >
                Reduced dashboard API p95 latency by{" "}
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 19,
                    fontWeight: 700,
                    padding: "2px 9px",
                    borderRadius: 6,
                    color: "#FDE68A",
                    backgroundColor: "rgba(245,158,11,0.22)",
                    border: "1px solid rgba(245,158,11,0.45)",
                  }}
                >
                  [X%]
                </span>{" "}
                for{" "}
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 19,
                    fontWeight: 700,
                    padding: "2px 9px",
                    borderRadius: 6,
                    color: "#FDE68A",
                    backgroundColor: "rgba(245,158,11,0.22)",
                    border: "1px solid rgba(245,158,11,0.45)",
                  }}
                >
                  [N users]
                </span>{" "}
                by indexing PostgreSQL queries and redesigning Next.js data loaders.
              </p>
            </div>
          </div>

          {/* 5-Axis Mini Score Strip */}
          <div
            style={{
              marginTop: 26,
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              gap: 14,
            }}
          >
            {[
              { k: "Skills", v: 92 },
              { k: "Experience", v: 86 },
              { k: "Projects", v: 90 },
              { k: "Education", v: 84 },
              { k: "Formatting", v: 94 },
            ].map((axis) => (
              <div
                key={axis.k}
                style={{
                  padding: "14px 18px",
                  borderRadius: 12,
                  backgroundColor: "rgba(255,255,255,0.035)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontFamily: FONTS.sans, fontSize: 14, color: "#94A3B8" }}>
                  {axis.k}
                </span>
                <span style={{ fontFamily: FONTS.mono, fontSize: 18, fontWeight: 700, color: COLORS.emeraldBright }}>
                  {axis.v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Caption
        text="Zero bias hiring. Stronger, metric-ready resumes."
        sublabel="Fairness + Studio"
        startFrame={12}
        endFrame={202}
        dark
        accent={toggleOn ? COLORS.amber : COLORS.emeraldBright}
      />
    </AbsoluteFill>
  );
};
