"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ScoreBucketPoint {
  bucket: string;
  count: number;
  fill: string;
}

export interface FunnelStagePoint {
  stage: string;
  count: number;
  fill: string;
}

export function ScoreDistributionChart({
  data,
}: {
  data: ScoreBucketPoint[];
}) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="flex h-[240px] animate-pulse items-center justify-center rounded-xl bg-muted/60 text-xs text-muted-foreground">
        Loading distribution chart…
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0";
  const tickColor = isDark ? "#94a3b8" : "#475569";

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="bucket"
            tick={{ fill: tickColor, fontSize: 11 }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: tickColor, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
            formatter={(value) => [Number(value ?? 0), "Candidates"]}
            contentStyle={{
              backgroundColor: isDark ? "#161a23" : "#ffffff",
              borderColor: gridColor,
              borderRadius: "10px",
              fontSize: "12px",
              color: isDark ? "#f1f5f9" : "#0f172a",
              boxShadow: "0 4px 16px rgba(11, 13, 18, 0.14)",
            }}
          />
          <Bar dataKey="count" radius={[8, 8, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.bucket} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PipelineFunnelChart({ data }: { data: FunnelStagePoint[] }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="flex h-[240px] animate-pulse items-center justify-center rounded-xl bg-muted/60 text-xs text-muted-foreground">
        Loading funnel chart…
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0";
  const labelColor = isDark ? "#f1f5f9" : "#334155";
  const tickColor = isDark ? "#94a3b8" : "#475569";

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 16, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: tickColor, fontSize: 11 }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="stage"
            width={78}
            tick={{ fill: labelColor, fontSize: 11, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
            formatter={(value) => [Number(value ?? 0), "Candidates"]}
            contentStyle={{
              backgroundColor: isDark ? "#161a23" : "#ffffff",
              borderColor: gridColor,
              borderRadius: "10px",
              fontSize: "12px",
              color: isDark ? "#f1f5f9" : "#0f172a",
              boxShadow: "0 4px 16px rgba(11, 13, 18, 0.14)",
            }}
          />
          <Bar dataKey="count" radius={[0, 8, 8, 0]}>
            {data.map((entry) => (
              <Cell key={entry.stage} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
