import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Caption } from "../components/Caption";
import { DigitRoll } from "../components/DigitRoll";
import { COLORS, FONTS, SPRINGS } from "../styles/theme";

const CARD_CONFIGS = [
  { name: "Alex Morgan", ext: "PDF", angle: -24, x: -580, y: -200, delay: 4, scoreHint: "Senior SWE" },
  { name: "Priya Nair", ext: "DOCX", angle: 19, x: 560, y: -210, delay: 7, scoreHint: "Full-Stack" },
  { name: "David Chen", ext: "PDF", angle: -15, x: -490, y: 170, delay: 10, scoreHint: "Frontend Lead" },
  { name: "Sara Kim", ext: "PDF", angle: 14, x: 520, y: 190, delay: 13, scoreHint: "Backend Eng" },
  { name: "Rohan Verma", ext: "DOCX", angle: -9, x: -330, y: -260, delay: 16, scoreHint: "Platform Eng" },
  { name: "Maya Patel", ext: "PDF", angle: 11, x: 350, y: -250, delay: 19, scoreHint: "ML Engineer" },
  { name: "Noah Brooks", ext: "PDF", angle: -28, x: -690, y: -15, delay: 22, scoreHint: "DevOps" },
  { name: "Zara Ali", ext: "DOCX", angle: 26, x: 690, y: -10, delay: 25, scoreHint: "Product Eng" },
  { name: "Liam Grant", ext: "PDF", angle: -6, x: -250, y: 245, delay: 28, scoreHint: "Data Eng" },
  { name: "Elena Cruz", ext: "PDF", angle: 8, x: 260, y: 240, delay: 31, scoreHint: "QA Lead" },
  { name: "Arjun Rao", ext: "DOCX", angle: -18, x: -430, y: -60, delay: 34, scoreHint: "React Dev" },
  { name: "Hannah Lee", ext: "PDF", angle: 16, x: 430, y: -55, delay: 37, scoreHint: "Staff SWE" },
  { name: "Omar Hassan", ext: "PDF", angle: -4, x: -160, y: -280, delay: 40, scoreHint: "Cloud Arch" },
  { name: "Chloe Tan", ext: "DOCX", angle: 5, x: 170, y: -285, delay: 43, scoreHint: "Systems Eng" },
];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const centerSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: SPRINGS.crisp,
  });

  // Subtle camera push-in building tension into the FlashCut
  const stageScale = interpolate(frame, [0, 150], [0.98, 1.07], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const pulseOpacity = interpolate(
    Math.sin((frame / 30) * Math.PI * 2.5),
    [-1, 1],
    [0.5, 1]
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.darkBg,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Subtle architectural hairline grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />

      {/* Ambient indigo optical glow */}
      <div
        style={{
          position: "absolute",
          width: 1100,
          height: 1100,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(99,102,241,0.22) 0%, rgba(55,48,163,0.08) 42%, transparent 72%)",
          filter: "blur(30px)",
        }}
      />

      {/* Stage container */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${stageScale})`,
        }}
      >
        {/* Fanned stack of flying resume dossier cards */}
        {CARD_CONFIGS.map((card, i) => {
          const enter = spring({
            frame: Math.max(0, frame - card.delay),
            fps,
            config: { damping: 16, stiffness: 130, mass: 0.9 },
          });
          const startX = card.x * 2.2;
          const startY = card.y * 2.2 + 120;
          const tx = interpolate(enter, [0, 1], [startX, card.x]);
          const ty = interpolate(enter, [0, 1], [startY, card.y]);
          const rot = interpolate(enter, [0, 1], [card.angle * 2.1, card.angle]);
          const op = interpolate(frame - card.delay, [0, 6], [0, 0.92], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

          const isPdf = card.ext === "PDF";
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                width: 248,
                height: 300,
                borderRadius: 16,
                backgroundColor: "#141824",
                border: "1px solid rgba(255,255,255,0.12)",
                boxShadow: "0 24px 60px -18px rgba(0,0,0,0.75)",
                padding: 20,
                opacity: op,
                transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 99,
                    background: "linear-gradient(135deg, #3730A3, #6366F1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: FONTS.display,
                    fontWeight: 700,
                    fontSize: 13,
                    color: "#FFFFFF",
                  }}
                >
                  {card.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "4px 9px",
                    borderRadius: 6,
                    color: isPdf ? "#FDA4AF" : "#93C5FD",
                    backgroundColor: isPdf
                      ? "rgba(244,63,94,0.16)"
                      : "rgba(59,130,246,0.16)",
                    border: `1px solid ${
                      isPdf ? "rgba(244,63,94,0.32)" : "rgba(59,130,246,0.32)"
                    }`,
                  }}
                >
                  {card.ext}
                </span>
              </div>

              <div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#F8FAFC",
                  }}
                >
                  {card.name}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    color: "#94A3B8",
                    marginTop: 2,
                  }}
                >
                  {card.scoreHint}
                </div>
              </div>

              {/* Crisp skeleton resume lines */}
              <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 4 }}>
                <div style={{ height: 7, width: "92%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.10)" }} />
                <div style={{ height: 7, width: "78%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)" }} />
                <div style={{ height: 7, width: "86%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)" }} />
                <div style={{ height: 1, width: "100%", backgroundColor: "rgba(255,255,255,0.06)", margin: "4px 0" }} />
                <div style={{ height: 7, width: "68%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.07)" }} />
                <div style={{ height: 7, width: "88%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.06)" }} />
                <div style={{ height: 7, width: "54%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.06)" }} />
              </div>

              <div style={{ marginTop: "auto", display: "flex", gap: 6 }}>
                <span style={{ height: 18, width: 56, borderRadius: 99, backgroundColor: "rgba(99,102,241,0.18)" }} />
                <span style={{ height: 18, width: 48, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.07)" }} />
              </div>
            </div>
          );
        })}

        {/* Central high-contrast Hero Metric Card */}
        <div
          style={{
            position: "relative",
            zIndex: 20,
            padding: "46px 76px",
            borderRadius: 28,
            backgroundColor: "rgba(12, 15, 22, 0.90)",
            border: "1px solid rgba(255,255,255,0.16)",
            backdropFilter: "blur(24px)",
            boxShadow:
              "0 40px 110px -20px rgba(0,0,0,0.92), 0 0 80px -20px rgba(99,102,241,0.45)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            transform: `scale(${interpolate(centerSpring, [0, 1], [0.88, 1])})`,
            opacity: interpolate(frame, [2, 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "7px 16px",
              borderRadius: 999,
              backgroundColor: "rgba(245,158,11,0.14)",
              border: "1px solid rgba(245,158,11,0.34)",
              marginBottom: 18,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 99,
                backgroundColor: COLORS.amber,
                opacity: pulseOpacity,
              }}
            />
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "#FCD34D",
              }}
            >
              1 Open Role · Inbox Overflowing
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
            <DigitRoll
              from={0}
              to={50}
              startFrame={10}
              durationFrames={68}
              fontSize={164}
              fontWeight={800}
              color="#FFFFFF"
            />
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 48,
                fontWeight: 700,
                letterSpacing: "-0.03em",
                color: COLORS.indigoSoft,
              }}
            >
              resumes
            </span>
          </div>
        </div>
      </div>

      <Caption
        text="50 resumes. 1 open role. Still screening manually?"
        startFrame={18}
        endFrame={146}
        accent={COLORS.amber}
        dark
      />
    </AbsoluteFill>
  );
};
