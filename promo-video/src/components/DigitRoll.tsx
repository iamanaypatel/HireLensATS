import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { FONTS } from "../styles/theme";

export interface DigitRollProps {
  from?: number;
  to: number;
  startFrame?: number;
  durationFrames?: number;
  suffix?: string;
  prefix?: string;
  fontSize?: number;
  color?: string;
  fontWeight?: number;
  decimals?: number;
  style?: React.CSSProperties;
}

/**
 * Mechanical-smooth tabular-nums counter animation for scores & resume counts.
 */
export const DigitRoll: React.FC<DigitRollProps> = ({
  from = 0,
  to,
  startFrame = 0,
  durationFrames = 45,
  suffix = "",
  prefix = "",
  fontSize = 84,
  color = "#F8FAFC",
  fontWeight = 700,
  decimals = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const value = interpolate(
    frame,
    [startFrame, startFrame + Math.max(1, durationFrames)],
    [from, to],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    }
  );

  const formatted =
    decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();

  return (
    <span
      style={{
        fontFamily: FONTS.mono,
        fontVariantNumeric: "tabular-nums",
        fontSize,
        fontWeight,
        color,
        letterSpacing: "-0.04em",
        lineHeight: 1,
        display: "inline-flex",
        alignItems: "baseline",
        ...style,
      }}
    >
      {prefix ? <span style={{ marginRight: 4 }}>{prefix}</span> : null}
      <span>{formatted}</span>
      {suffix ? (
        <span style={{ opacity: 0.72, fontWeight: 500 }}>{suffix}</span>
      ) : null}
    </span>
  );
};
