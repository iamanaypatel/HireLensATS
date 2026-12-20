"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export interface RadarMetricPoint {
  dimension: string;
  score: number;
  fullMark: number;
}

export function ScoreRadarChart({ data }: { data: RadarMetricPoint[] }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex h-[300px] w-full animate-pulse items-center justify-center rounded-xl bg-muted/60 text-xs text-muted-foreground">
        Loading visual radar…
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "rgba(255,255,255,0.09)" : "#e2e8f0";
  const labelColor = isDark ? "#f1f5f9" : "#334155";
  const tickColor = isDark ? "#94a3b8" : "#64748b";
  const accent = isDark ? "#818cf8" : "#3730a3";

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="74%" data={data}>
          <PolarGrid stroke={gridColor} />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: labelColor, fontSize: 12, fontWeight: 500 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ fill: tickColor, fontSize: 10 }}
            tickCount={5}
            axisLine={false}
          />
          <Radar
            name="ATS Score"
            dataKey="score"
            stroke={accent}
            strokeWidth={2.2}
            fill={accent}
            fillOpacity={isDark ? 0.25 : 0.18}
          />
          <Tooltip
            formatter={(val) => [`${Number(val ?? 0).toFixed(1)} / 100`, "Score"]}
            contentStyle={{
              backgroundColor: isDark ? "#161a23" : "#ffffff",
              borderColor: gridColor,
              borderRadius: "10px",
              fontSize: "12px",
              color: isDark ? "#f1f5f9" : "#0f172a",
              boxShadow: "0 4px 16px rgba(11, 13, 18, 0.14)",
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
