"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ScoreTrendPoint {
  id: string;
  label: string;
  fileName: string;
  score: number;
  dateLabel: string;
}

export function ScoreProgressChart({ data }: { data: ScoreTrendPoint[] }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex h-[240px] w-full animate-pulse items-center justify-center rounded-xl bg-muted/60 text-xs text-muted-foreground">
        Loading score chart…
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0";
  const tickColor = isDark ? "#94a3b8" : "#475569";
  const strokeColor = isDark ? "#818cf8" : "#3730a3";

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="atsScoreFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={isDark ? 0.35 : 0.28} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: tickColor, fontSize: 11 }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: tickColor, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            labelFormatter={(_label, payload) => {
              const item = payload?.[0]?.payload as ScoreTrendPoint | undefined;
              return item ? `${item.fileName} (${item.dateLabel})` : "";
            }}
            formatter={(value) => [`${Number(value ?? 0).toFixed(1)} / 100`, "ATS Score"]}
            contentStyle={{
              backgroundColor: isDark ? "#161a23" : "#ffffff",
              borderColor: gridColor,
              borderRadius: "10px",
              fontSize: "12px",
              color: isDark ? "#f1f5f9" : "#0f172a",
              boxShadow: "0 4px 16px rgba(11, 13, 18, 0.14)",
            }}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke={strokeColor}
            strokeWidth={2.5}
            fill="url(#atsScoreFill)"
            activeDot={{ r: 5, fill: strokeColor, stroke: isDark ? "#12151c" : "#ffffff", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
