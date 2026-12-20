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
    iconWrap: "bg-indigo-50 border-indigo-100",
    iconText: "text-indigo-700",
    valueText: "text-slate-900",
  },
  emerald: {
    iconWrap: "bg-emerald-50 border-emerald-100",
    iconText: "text-emerald-700",
    valueText: "text-emerald-700",
  },
  amber: {
    iconWrap: "bg-amber-50 border-amber-100",
    iconText: "text-amber-700",
    valueText: "text-amber-700",
  },
  rose: {
    iconWrap: "bg-rose-50 border-rose-100",
    iconText: "text-rose-700",
    valueText: "text-rose-700",
  },
  slate: {
    iconWrap: "bg-slate-100 border-slate-200",
    iconText: "text-slate-700",
    valueText: "text-slate-900",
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
    <Card className="transition-colors hover:border-slate-300">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {label}
            </p>
            <p
              className={cn(
                "text-3xl font-semibold tracking-tight tabular-nums",
                styles.valueText
              )}
            >
              {value}
            </p>
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
              styles.iconWrap
            )}
          >
            <Icon className={cn("h-5 w-5", styles.iconText)} strokeWidth={1.8} />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">{helper}</p>
          {statusTag ? (
            <Badge variant="secondary" className="text-[11px] font-medium">
              {statusTag}
            </Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
