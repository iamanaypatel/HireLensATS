import React from "react";
import {
  AbsoluteFill,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { Caption } from "../components/Caption";
import { ClipCard } from "../components/ClipCard";
import { PageCam } from "../components/PageCam";
import { ScoreLensGauge } from "../components/ScoreLensGauge";
import { COLORS, FONTS, SCENES } from "../styles/theme";

const SUB_SCORES = [
  { label: "Skills Match", val: 91 },
  { label: "Experience", val: 84 },
  { label: "Projects", val: 88 },
  { label: "Education", val: 82 },
  { label: "ATS Formatting", val: 85 },
];

const SKILLS = ["React", "TypeScript", "Next.js", "PostgreSQL", "AWS"];

export const Scene3GuestScan: React.FC = () => {
  const frame = useCurrentFrame();

  // Quota counter updates from "2 of 2" to "1 of 2" when scan locks
  const scanComplete = frame >= 122;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightBg,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(15,23,42,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.035) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
        }}
      />

      {/* Emerald subtle ambient glow on right side behind gauge */}
      <div
        style={{
          position: "absolute",
          right: -140,
          top: 80,
          width: 900,
          height: 900,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(16,185,129,0.16) 0%, transparent 68%)",
        }}
      />

      {/* Left: Real 2x /try page capture inside PageCam */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 74,
          width: 1080,
          height: 830,
        }}
      >
        <PageCam
          src={staticFile("assets/captures/try-light.png")}
          durationInFrames={SCENES.guestScan.duration}
          browserUrl="https://hirelensats.vercel.app/try"
          darkChrome={false}
          width={1060}
          height={760}
          scaleFrom={1.0}
          scaleTo={1.04}
          xFrom={-10}
          xTo={-26}
          yFrom={10}
          yTo={-10}
          rotateXFrom={3.5}
          rotateXTo={1}
          rotateYFrom={6}
          rotateYTo={3.5}
        />
      </div>

      {/* Right: Floating ClipCard pop-out with Score Lens Gauge */}
      <ClipCard
        delay={42}
        offsetX={90}
        offsetY={32}
        scaleFrom={0.91}
        dark
        borderColor="rgba(52,211,153,0.40)"
        glowColor="rgba(16,185,129,0.34)"
        style={{
          position: "absolute",
          right: 76,
          top: 196,
          width: 660,
          padding: "36px 40px",
          zIndex: 30,
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 26,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Sparkles size={18} color={COLORS.emeraldBright} />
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
              Instant Guest Audit
            </span>
          </div>

          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 13,
              fontWeight: 600,
              padding: "6px 14px",
              borderRadius: 999,
              backgroundColor: scanComplete
                ? "rgba(16,185,129,0.16)"
                : "rgba(99,102,241,0.18)",
              border: `1px solid ${
                scanComplete ? "rgba(52,211,153,0.4)" : "rgba(129,140,248,0.4)"
              }`,
              color: scanComplete ? "#6EE7B7" : "#C7D2FE",
            }}
          >
            {scanComplete ? "1 of 2 free scans left" : "2 of 2 free scans left"}
          </span>
        </div>

        {/* Gauge + Sub-scores side-by-side */}
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <ScoreLensGauge
            score={86}
            size={236}
            strokeWidth={14}
            startFrame={68}
            durationFrames={58}
            label="HIGH FIT"
            dark
          />

          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
            {SUB_SCORES.map((item, idx) => {
              const barProgress = interpolate(
                frame,
                [76 + idx * 6, 118 + idx * 6],
                [0, item.val],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
              );
              return (
                <div key={item.label}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 6,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.sans,
                        fontSize: 14,
                        fontWeight: 500,
                        color: "#CBD5E1",
                      }}
                    >
                      {item.label}
                    </span>
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontVariantNumeric: "tabular-nums",
                        fontSize: 14,
                        fontWeight: 700,
                        color: "#F8FAFC",
                      }}
                    >
                      {Math.round(barProgress)}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 99,
                      backgroundColor: "rgba(255,255,255,0.08)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${barProgress}%`,
                        borderRadius: 99,
                        background: "linear-gradient(90deg, #6366F1, #34D399)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Matched skills strip */}
        <div
          style={{
            marginTop: 28,
            paddingTop: 22,
            borderTop: "1px solid rgba(255,255,255,0.1)",
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 12,
              fontWeight: 600,
              color: "#94A3B8",
              textTransform: "uppercase",
              marginRight: 6,
            }}
          >
            Matched:
          </span>
          {SKILLS.map((skill) => (
            <span
              key={skill}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                borderRadius: 999,
                fontFamily: FONTS.sans,
                fontSize: 13,
                fontWeight: 600,
                color: "#A7F3D0",
                backgroundColor: "rgba(16,185,129,0.14)",
                border: "1px solid rgba(52,211,153,0.3)",
              }}
            >
              <CheckCircle2 size={13} color="#34D399" />
              {skill}
            </span>
          ))}
        </div>

        {/* Privacy note */}
        <div
          style={{
            marginTop: 18,
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "#94A3B8",
            fontFamily: FONTS.sans,
            fontSize: 13,
          }}
        >
          <ShieldCheck size={16} color={COLORS.indigoSoft} />
          <span>Parsed strictly in memory · Never written to disk or DB</span>
        </div>
      </ClipCard>

      <Caption
        text="2 Free Scans. No Login. Zero Data Stored."
        sublabel="/try"
        startFrame={14}
        endFrame={202}
        dark={false}
        accent={COLORS.emerald}
      />
    </AbsoluteFill>
  );
};
