"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Activity,
  Briefcase,
  FileText,
  Home,
  KanbanSquare,
  LayoutDashboard,
  Moon,
  ScanSearch,
  Search,
  Sun,
  UploadCloud,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "@/types/database";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandAction {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon: LucideIcon;
  perform: () => void;
}

interface CommandPaletteProps {
  role: UserRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({
  role,
  open,
  onOpenChange,
}: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  // Global Cmd+K / Ctrl+K listener
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const actions = React.useMemo<CommandAction[]>(() => {
    const go = (href: string) => () => {
      onOpenChange(false);
      router.push(href);
    };

    const roleActions: CommandAction[] =
      role === "recruiter"
        ? [
            {
              id: "rec-dash",
              label: "Recruiter Dashboard",
              group: "Workspace",
              hint: "KPIs & Funnel",
              icon: LayoutDashboard,
              perform: go("/recruiter/dashboard"),
            },
            {
              id: "rec-jobs",
              label: "Jobs & AI JD Builder",
              group: "Workspace",
              hint: "Weights & Rescore",
              icon: Briefcase,
              perform: go("/recruiter/jobs"),
            },
            {
              id: "rec-upload",
              label: "Bulk Upload (50+ Resumes)",
              group: "Workspace",
              hint: "PDF / DOCX / ZIP",
              icon: UploadCloud,
              perform: go("/recruiter/upload"),
            },
            {
              id: "rec-pipeline",
              label: "Hiring Pipeline & Leaderboard",
              group: "Workspace",
              hint: "Kanban · Blind Mode",
              icon: KanbanSquare,
              perform: go("/recruiter/pipeline"),
            },
          ]
        : [
            {
              id: "cand-dash",
              label: "Candidate Dashboard",
              group: "Workspace",
              hint: "Score Progress",
              icon: LayoutDashboard,
              perform: go("/candidate/dashboard"),
            },
            {
              id: "cand-analyze",
              label: "Analyze Resume",
              group: "Workspace",
              hint: "General or JD Match",
              icon: ScanSearch,
              perform: go("/candidate/analyze"),
            },
            {
              id: "cand-reports",
              label: "Past Reports & AI Studio",
              group: "Workspace",
              hint: "Rewrites & Prep",
              icon: FileText,
              perform: go("/candidate/reports"),
            },
          ];

    return [
      ...roleActions,
      {
        id: "toggle-theme",
        label:
          resolvedTheme === "dark"
            ? "Switch to Light Mode"
            : "Switch to Dark Mode",
        group: "Preferences",
        hint: "Appearance",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        perform: () => {
          setTheme(resolvedTheme === "dark" ? "light" : "dark");
          onOpenChange(false);
        },
      },
      {
        id: "home",
        label: "Landing Page",
        group: "System",
        icon: Home,
        perform: go("/"),
      },
      {
        id: "health",
        label: "API Health Check",
        group: "System",
        hint: "/api/health",
        icon: Activity,
        perform: go("/api/health"),
      },
    ];
  }, [role, resolvedTheme, setTheme, router, onOpenChange]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.hint ?? "").toLowerCase().includes(q)
    );
  }, [actions, query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex]!.perform();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Quick Jump Command Palette</DialogTitle>
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to a page, tool, or toggle theme..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No commands matching &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.perform}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer",
                    active
                      ? "bg-primary/10 text-primary dark:bg-indigo-500/20 dark:text-indigo-200"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 opacity-80" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  {item.hint ? (
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {item.hint}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
