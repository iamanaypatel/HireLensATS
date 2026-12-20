import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

export interface FlashCutProps {
  /** Frame offsets (within the composition) where a beat-synced flash triggers */
  triggers: number[];
  color?: string;
  durationFrames?: number;
  maxOpacity?: number;
}

/**
 * Crisp beat-synced optical flash transition overlaid across scene boundaries.
 */
export const FlashCut: React.FC<FlashCutProps> = ({
  triggers,
  color = "#FFFFFF",
  durationFrames = 9,
  maxOpacity = 0.78,
}) => {
  const frame = useCurrentFrame();
  let opacity = 0;

  for (const t of triggers) {
    const delta = frame - t;
    if (delta >= -2 && delta <= durationFrames) {
      const local =
        delta < 0
          ? interpolate(delta, [-2, 0], [0, maxOpacity], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(delta, [0, durationFrames], [maxOpacity, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
      opacity = Math.max(opacity, local);
    }
  }

  if (opacity <= 0.005) return null;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: `radial-gradient(circle at 50% 48%, ${color}, rgba(99,102,241,0.55))`,
        opacity,
        mixBlendMode: "screen",
        zIndex: 99,
      }}
    />
  );
};
