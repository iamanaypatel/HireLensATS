import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ArrowRight } from "lucide-react";
import { VerticalTicker } from "../components/VerticalTicker";
import { COLORS, FONTS, SPRINGS } from "../styles/theme";

const TICKER_ITEMS = [
  "Next.js 15 App Router  ·  Supabase pgvector  ·  Gemini Fallback Engine",
  "Blind Screening Mode  ·  Bulk 50+ PDF/DOCX/ZIP  ·  Vercel Free Tier",
  "2 Free Guest Scans  ·  Zero Data Stored  ·  XYZ Bullet Rewriter",
  "Hybrid 40/60 Scoring  ·  Auto-Shortlist Leaderboard  ·  Kanban Pipeline",
];

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lockup = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: SPRINGS.smooth,
  });

  const cta = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: SPRINGS.crisp,
  });

  const fadeOut = interpolate(frame, [186, 210], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.darkBg,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        opacity: fadeOut,
      }}
    >
      {/* Crisp subtle hairline grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />

      {/* Soft radial cobalt lens halo */}
      <div
        style={{
          position: "absolute",
          width: 1180,
          height: 1180,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(99,102,241,0.28) 0%, rgba(55,48,163,0.09) 42%, transparent 72%)",
          filter: "blur(36px)",
        }}
      />

      {/* Main End Card Content */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          transform: `scale(${interpolate(lockup, [0, 1], [0.94, 1])})`,
          opacity: interpolate(frame, [0, 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {/* Clean Logo Pill */}
        <div
          style={{
            padding: "20px 44px",
            borderRadius: 24,
            backgroundColor: "#FFFFFF",
            boxShadow:
              "0 30px 90px -24px rgba(0,0,0,0.85), 0 0 60px -18px rgba(99,102,241,0.5)",
            marginBottom: 42,
          }}
        >
          <Img
            src={staticFile("assets/logo.png")}
            style={{ height: 78, width: "auto", objectFit: "contain", display: "block" }}
          />
        </div>

        {/* Bold URL */}
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 64,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            color: "#FFFFFF",
            lineHeight: 1.08,
          }}
        >
          hirelensats.vercel.app
        </div>

        <div
          style={{
            marginTop: 14,
            fontFamily: FONTS.sans,
            fontSize: 24,
            color: COLORS.darkMuted,
            letterSpacing: "-0.01em",
          }}
        >
          Optical Precision AI Resume Analysis &amp; Bulk Shortlisting
        </div>

        {/* Glowing CTA Pill */}
        <div
          style={{
            marginTop: 42,
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "20px 44px",
            borderRadius: 999,
            background: "linear-gradient(135deg, #4F46E5 0%, #6366F1 55%, #818CF8 100%)",
            color: "#FFFFFF",
            fontFamily: FONTS.display,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            boxShadow:
              "0 24px 70px -16px rgba(99,102,241,0.75), inset 0 1px 0 rgba(255,255,255,0.28)",
            transform: `translate3d(0, ${interpolate(cta, [0, 1], [22, 0])}px, 0) scale(${interpolate(cta, [0, 1], [0.95, 1])})`,
            opacity: interpolate(frame - 24, [0, 12], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <span>Try 2 Free Scans</span>
          <ArrowRight size={26} />
        </div>

        {/* Subtle Vertical Ticker */}
        <div
          style={{
            marginTop: 58,
            paddingTop: 24,
            borderTop: "1px solid rgba(255,255,255,0.10)",
            width: 960,
          }}
        >
          <VerticalTicker items={TICKER_ITEMS} speedPxPerFrame={0.85} dark height={40} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
