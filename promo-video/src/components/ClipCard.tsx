import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, SPRINGS } from "../styles/theme";

export interface ClipCardProps {
  children: React.ReactNode;
  delay?: number;
  offsetX?: number;
  offsetY?: number;
  scaleFrom?: number;
  dark?: boolean;
  borderColor?: string;
  glowColor?: string;
  style?: React.CSSProperties;
}

/**
 * Floating elevated UI cutout card with hairline borders, subtle depth shadow,
 * and crisp spring entrance physics.
 */
export const ClipCard: React.FC<ClipCardProps> = ({
  children,
  delay = 0,
  offsetX = 0,
  offsetY = 38,
  scaleFrom = 0.94,
  dark = true,
  borderColor,
  glowColor,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: SPRINGS.crisp,
  });

  const opacity = interpolate(frame - delay, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const tx = interpolate(p, [0, 1], [offsetX, 0]);
  const ty = interpolate(p, [0, 1], [offsetY, 0]);
  const scale = interpolate(p, [0, 1], [scaleFrom, 1]);

  return (
    <div
      style={{
        backgroundColor: dark ? COLORS.darkSurfaceElevated : COLORS.lightSurface,
        border: `1px solid ${
          borderColor ?? (dark ? COLORS.darkBorderStrong : COLORS.lightBorder)
        }`,
        borderRadius: 20,
        boxShadow: glowColor
          ? `0 28px 80px -22px rgba(0,0,0,0.65), 0 0 60px -18px ${glowColor}`
          : dark
            ? "0 28px 80px -24px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.06)"
            : "0 24px 64px -22px rgba(15,23,42,0.16)",
        opacity,
        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
        willChange: "transform, opacity",
        ...style,
      }}
    >
      {children}
    </div>
  );
};
