import React from "react";
import { Easing, Img, interpolate, useCurrentFrame } from "remotion";
import { COLORS } from "../styles/theme";

export interface PageCamProps {
  src: string;
  /** Duration of this scene's local timeline (frames) */
  durationInFrames: number;
  /** Camera start & end scale */
  scaleFrom?: number;
  scaleTo?: number;
  /** Camera translate in px */
  xFrom?: number;
  xTo?: number;
  yFrom?: number;
  yTo?: number;
  /** Subtle 2.5D perspective tilt (deg) */
  rotateXFrom?: number;
  rotateXTo?: number;
  rotateYFrom?: number;
  rotateYTo?: number;
  /** Optional browser chrome frame */
  browserUrl?: string;
  darkChrome?: boolean;
  /** Container width/height inside stage */
  width?: number;
  height?: number;
  /** Vertical scroll offset inside viewport image (0..1 or px) */
  imageScrollYFrom?: number;
  imageScrollYTo?: number;
  borderRadius?: number;
}

/**
 * Reusable 2.5D camera rig for smooth pan, tilt, scroll, and push-in moves
 * over 2x Retina real page captures.
 */
export const PageCam: React.FC<PageCamProps> = ({
  src,
  durationInFrames,
  scaleFrom = 1.04,
  scaleTo = 1.12,
  xFrom = 0,
  xTo = 0,
  yFrom = 12,
  yTo = -14,
  rotateXFrom = 5,
  rotateXTo = 1.5,
  rotateYFrom = -4,
  rotateYTo = 2,
  browserUrl,
  darkChrome = true,
  width = 1480,
  height = 840,
  imageScrollYFrom = 0,
  imageScrollYTo = 0,
  borderRadius = 20,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const scale = interpolate(progress, [0, 1], [scaleFrom, scaleTo]);
  const x = interpolate(progress, [0, 1], [xFrom, xTo]);
  const y = interpolate(progress, [0, 1], [yFrom, yTo]);
  const rotateX = interpolate(progress, [0, 1], [rotateXFrom, rotateXTo]);
  const rotateY = interpolate(progress, [0, 1], [rotateYFrom, rotateYTo]);
  const imageScrollY = interpolate(progress, [0, 1], [imageScrollYFrom, imageScrollYTo]);

  const chromeBg = darkChrome ? "#151923" : "#F1F5F9";
  const borderColor = darkChrome ? COLORS.darkBorderStrong : COLORS.lightBorderStrong;
  const barText = darkChrome ? "#94A3B8" : "#475569";
  const pillBg = darkChrome ? "rgba(255,255,255,0.06)" : "#FFFFFF";
  const chromeHeight = browserUrl ? 44 : 0;

  return (
    <div
      style={{
        perspective: 1800,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
      }}
    >
      <div
        style={{
          width,
          height,
          borderRadius,
          overflow: "hidden",
          border: `1px solid ${borderColor}`,
          backgroundColor: darkChrome ? "#0E1117" : "#FFFFFF",
          boxShadow: darkChrome
            ? "0 45px 120px -30px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.04), 0 0 90px -25px rgba(99,102,241,0.30)"
            : "0 40px 100px -28px rgba(15,23,42,0.22), 0 0 0 1px rgba(15,23,42,0.04)",
          transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          transformStyle: "preserve-3d",
          willChange: "transform",
        }}
      >
        {browserUrl ? (
          <div
            style={{
              height: chromeHeight,
              backgroundColor: chromeBg,
              borderBottom: `1px solid ${borderColor}`,
              display: "flex",
              alignItems: "center",
              padding: "0 18px",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              <span
                style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#F43F5E" }}
              />
              <span
                style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#F59E0B" }}
              />
              <span
                style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#10B981" }}
              />
            </div>
            <div
              style={{
                flex: 1,
                maxWidth: 540,
                height: 26,
                borderRadius: 99,
                backgroundColor: pillBg,
                border: `1px solid ${borderColor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 12,
                color: barText,
                letterSpacing: "0.01em",
              }}
            >
              {browserUrl}
            </div>
          </div>
        ) : null}

        <div
          style={{
            position: "relative",
            width: "100%",
            height: height - chromeHeight,
            overflow: "hidden",
            backgroundColor: darkChrome ? "#0B0D12" : "#F8FAFC",
          }}
        >
          <Img
            src={src}
            style={{
              width: "100%",
              height: "auto",
              display: "block",
              transform: `translate3d(0, ${-imageScrollY}px, 0)`,
              imageRendering: "auto",
            }}
          />
        </div>
      </div>
    </div>
  );
};
