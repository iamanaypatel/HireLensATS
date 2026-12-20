import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS, SPRINGS } from "../styles/theme";

export interface CaptionProps {
  text: string;
  sublabel?: string;
  startFrame?: number;
  endFrame?: number;
  dark?: boolean;
  accent?: string;
}

/**
 * Editorial bottom-third kinetic caption bar with crisp glass pill backdrop
 * guaranteeing high legibility and zero clipping over both light & dark scenes.
 */
export const Caption: React.FC<CaptionProps> = ({
  text,
  sublabel,
  startFrame = 8,
  endFrame,
  dark = true,
  accent = COLORS.indigoBright,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const finalEnd = endFrame ?? durationInFrames - 8;

  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: SPRINGS.crisp,
  });

  const exitOpacity = interpolate(frame, [finalEnd - 12, finalEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const enterOpacity = interpolate(frame - startFrame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const opacity = enterOpacity * exitOpacity;
  const ty = interpolate(enter, [0, 1], [24, 0]);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 48,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 50,
        paddingLeft: 80,
        paddingRight: 80,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 18,
          padding: "16px 32px",
          borderRadius: 999,
          backgroundColor: dark
            ? "rgba(11, 13, 18, 0.86)"
            : "rgba(255, 255, 255, 0.92)",
          border: `1px solid ${
            dark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.12)"
          }`,
          backdropFilter: "blur(18px)",
          boxShadow: dark
            ? "0 20px 60px -16px rgba(0,0,0,0.8)"
            : "0 18px 50px -16px rgba(15,23,42,0.18)",
          opacity,
          transform: `translate3d(0, ${ty}px, 0)`,
          maxWidth: 1480,
        }}
      >
        <span
          style={{
            width: 9,
            height: 9,
            borderRadius: 99,
            backgroundColor: accent,
            boxShadow: `0 0 14px ${accent}`,
            flexShrink: 0,
          }}
        />
        {sublabel ? (
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: accent,
              whiteSpace: "nowrap",
            }}
          >
            {sublabel}
          </span>
        ) : null}
        <span
          style={{
            fontFamily: FONTS.sans,
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            lineHeight: 1.2,
            color: dark ? "#F8FAFC" : "#0F172A",
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
};
