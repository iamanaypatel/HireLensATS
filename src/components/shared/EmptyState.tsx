import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  phaseLabel?: string;
  highlights?: string[];
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  phaseLabel,
  highlights,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-[0_1px_2px_0_rgb(15_23_42/0.03)]",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-primary">
        <Icon className="h-6 w-6" strokeWidth={1.8} />
      </div>

      {phaseLabel ? (
        <Badge variant="default" className="mb-3">
          {phaseLabel}
        </Badge>
      ) : null}

      <h3 className="text-lg font-semibold tracking-tight text-slate-900">
        {title}
      </h3>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
        {description}
      </p>

      {highlights && highlights.length > 0 ? (
        <ul className="mt-6 grid w-full max-w-xl gap-2 text-left sm:grid-cols-2">
          {highlights.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-600"
            >
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
