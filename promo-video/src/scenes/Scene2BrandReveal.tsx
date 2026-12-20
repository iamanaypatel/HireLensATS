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
import { Caption } from "../components/Caption";
import { PageCam } from "../components/PageCam";
import { COLORS, FONTS, SCENES, SPRINGS } from "../styles/theme";

export const Scene2BrandReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: SPRINGS.crisp,
  });

  // Top floating lockup stays clean and uncrowded above browser frame
  const badgeOpacity = interpolate(frame, [2, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightBg,
        overflow: "hidden",
      }}
    >
      {/* Crisp editorial light canvas grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.04) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />

      {/* Subtle cobalt radial aura */}
      <div
        style={{
          position: "absolute",
          top: -260,
          left: "50%",
          transform: "translateX(-50%)",
          width: 1400,
          height: 820,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(55,48,163,0.14) 0%, rgba(99,102,241,0.04) 55%, transparent 75%)",
        }}
      />

      {/* Real 2x Retina Landing Page inside PageCam 2.5D rig */}
      <div style={{ position: "absolute", inset: "118px 60px 128px 60px" }}>
        <PageCam
          src={staticFile("assets/captures/landing-full-light.png")}
          durationInFrames={SCENES.brand.duration}
          browserUrl="https://hirelensats.vercel.app"
          darkChrome={false}
          width={1420}
          height={756}
          scaleFrom={0.98}
          scaleTo={1.03}
          yFrom={12}
          yTo={-4}
          rotateXFrom={5}
          rotateXTo={1}
          rotateYFrom={-3}
          rotateYTo={1.5}
          imageScrollYFrom={0}
          imageScrollYTo={620}
        />
      </div>

      {/* Top Brand Lockup */}
      <div
        style={{
          position: "absolute",
          top: 26,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          zIndex: 40,
          opacity: badgeOpacity,
          transform: `translate3d(0, ${interpolate(badgeSpring, [0, 1], [-18, 0])}px, 0)`,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 20,
            padding: "12px 26px",
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.94)",
            border: `1px solid ${COLORS.lightBorder}`,
            boxShadow: "0 16px 40px -16px rgba(15,23,42,0.16)",
          }}
        >
          <Img
            src={staticFile("assets/logo.png")}
            style={{ height: 42, width: "auto", objectFit: "contain" }}
          />
          <span
            style={{
              height: 24,
              width: 1,
              backgroundColor: COLORS.lightBorderStrong,
            }}
          />
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: COLORS.indigo,
            }}
          >
            Live Product Capture
          </span>
        </div>
      </div>

      <Caption
        text="AI Resume Analyzer & Bulk Shortlisting Engine."
        sublabel="HireLens ATS"
        startFrame={16}
        endFrame={172}
        dark={false}
        accent={COLORS.indigo}
      />
    </AbsoluteFill>
  );
};
