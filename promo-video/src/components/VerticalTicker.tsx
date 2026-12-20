import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../styles/theme";

export interface VerticalTickerProps {
  items: string[];
  speedPxPerFrame?: number;
  dark?: boolean;
  height?: number;
}

/**
 * Subtle vertical feature/stack ticker for the outro end card.
 */
export const VerticalTicker: React.FC<VerticalTickerProps> = ({
  items,
  speedPxPerFrame = 0.85,
  dark = true,
  height = 44,
}) => {
  const frame = useCurrentFrame();
  const rowHeight = height;
  const totalHeight = items.length * rowHeight;
  const offset = (frame * speedPxPerFrame) % totalHeight;

  // Render 3 cycles so scrolling stays seamless
  const activeIdx = Math.floor(offset / rowHeight) % items.length;
  const progressInRow = (offset % rowHeight) / rowHeight;

  const currentItem = items[activeIdx];
  const nextItem = items[(activeIdx + 1) % items.length];

  const yCurrent = interpolate(progressInRow, [0.65, 1], [0, -rowHeight], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const yNext = interpolate(progressInRow, [0.65, 1], [rowHeight, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opCurrent = interpolate(progressInRow, [0.65, 0.96], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opNext = interpolate(progressInRow, [0.65, 0.96], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const textStyle: React.CSSProperties = {
    position: "absolute",
    left: 0,
    right: 0,
    height: rowHeight,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: FONTS.mono,
    fontSize: 18,
    fontWeight: 500,
    letterSpacing: "0.04em",
    color: dark ? COLORS.darkMuted : COLORS.lightMuted,
    whiteSpace: "nowrap",
  };

  return (
    <div
      style={{
        position: "relative",
        height: rowHeight,
        width: "100%",
        maxWidth: 920,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          ...textStyle,
          transform: `translate3d(0, ${yCurrent}px, 0)`,
          opacity: opCurrent,
        }}
      >
        {currentItem}
      </div>
      <div
        style={{
          ...textStyle,
          transform: `translate3d(0, ${yNext}px, 0)`,
          opacity: opNext,
        }}
      >
        {nextItem}
      </div>
    </div>
  );
};
