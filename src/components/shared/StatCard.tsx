import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  tone?: "indigo" | "emerald" | "amber" | "rose" | "slate";
  statusTag?: string;
}

const toneStyles: Record<
  NonNullable<StatCardProps["tone"]>,
  { iconWrap: string; iconText: string; valueText: string }
> = {
  indigo: {
    iconWrap:
      "bg-indigo-50 border-indigo-200/80 dark:bg-indigo-500/15 dark:border-indigo-500/25",
    iconText: "text-indigo-600 dark:text-indigo-300",
    valueText: "text-foreground",
  },
  emerald: {
    iconWrap:
      "bg-emerald-50 border-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/25",
    iconText: "text-emerald-600 dark:text-emerald-300",
    valueText: "text-emerald-600 dark:text-emerald-400",
  },
  amber: {
    iconWrap:
      "bg-amber-50 border-amber-200/80 dark:bg-amber-500/15 dark:border-amber-500/25",
    iconText: "text-amber-600 dark:text-amber-300",
    valueText: "text-amber-600 dark:text-amber-400",
  },
  rose: {
    iconWrap:
      "bg-rose-50 border-rose-200/80 dark:bg-rose-500/15 dark:border-rose-500/25",
    iconText: "text-rose-600 dark:text-rose-300",
    valueText: "text-rose-600 dark:text-rose-400",
  },
  slate: {
    iconWrap:
      "bg-slate-100 border-slate-200/80 dark:bg-white/[0.06] dark:border-white/10",
    iconText: "text-slate-600 dark:text-zinc-300",
    valueText: "text-foreground",
  },
};

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = "indigo",
  statusTag,
}: StatCardProps) {
  const styles = toneStyles[tone];

  return (
    <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300/70 hover:shadow-md dark:hover:border-indigo-500/35">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
            <p
              className={cn(
                "font-mono text-3xl font-bold tracking-tight tabular-nums leading-none",
                styles.valueText
              )}
            >
              {value}
            </p>
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
              styles.iconWrap
            )}
          >
            <Icon className={cn("h-5 w-5", styles.iconText)} strokeWidth={1.9} />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
          <p className="truncate text-xs text-muted-foreground">{helper}</p>
          {statusTag ? (
            <Badge variant="secondary" className="text-[10px] font-mono shrink-0">
              {statusTag}
            </Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
