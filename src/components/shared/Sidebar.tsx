"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Briefcase,
  ChevronRight,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScanSearch,
  Search,
  UploadCloud,
  type LucideIcon,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { AppLogo } from "@/components/shared/AppLogo";
import { RoleBadge } from "@/components/shared/RoleBadge";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { CommandPalette } from "@/components/shared/CommandPalette";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const CANDIDATE_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/candidate/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "AI Resume Studio",
    items: [
      { href: "/candidate/analyze", label: "Analyze Resume", icon: ScanSearch },
      { href: "/candidate/reports", label: "Past Reports", icon: FileText },
    ],
  },
];

const RECRUITER_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/recruiter/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Hiring Hub",
    items: [
      { href: "/recruiter/jobs", label: "Jobs & AI JD", icon: Briefcase },
      {
        href: "/recruiter/upload",
        label: "Bulk Upload",
        icon: UploadCloud,
        badge: "50+",
      },
      { href: "/recruiter/pipeline", label: "Pipeline", icon: KanbanSquare },
    ],
  },
];

export interface SidebarUser {
  id: string;
  email: string;
  fullName: string | null;
  companyName: string | null;
  avatarUrl: string | null;
  role: UserRole;
}

interface SidebarShellProps {
  role: UserRole;
  user: SidebarUser;
  children: React.ReactNode;
}

function SidebarNavContent({
  role,
  groups,
  pathname,
  companyName,
  collapsed = false,
  onNavigate,
}: {
  role: UserRole;
  groups: NavGroup[];
  pathname: string;
  companyName: string | null;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-16 items-center border-b border-border",
          collapsed ? "justify-center px-2" : "justify-between px-5"
        )}
      >
        <AppLogo
          href={
            role === "recruiter"
              ? "/recruiter/dashboard"
              : "/candidate/dashboard"
          }
          size="sm"
          collapsed={collapsed}
        />
      </div>

      <div className={cn("flex-1 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}>
        {groups.map((group, gIdx) => (
          <div key={group.title} className={gIdx > 0 ? "mt-5" : ""}>
            {!collapsed ? (
              <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                {group.title}
              </p>
            ) : null}

            <nav className="space-y-1" aria-label={group.title}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      collapsed
                        ? "h-10 w-10 mx-auto justify-center"
                        : "justify-between px-2.5 py-2",
                      active
                        ? "bg-primary/10 text-primary dark:bg-indigo-400/15 dark:text-indigo-200"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {active && !collapsed ? (
                      <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary" />
                    ) : null}
                    <span className={cn("flex items-center", !collapsed && "gap-2.5")}>
                      <Icon
                        aria-hidden="true"
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-primary dark:text-indigo-200"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                        strokeWidth={1.9}
                      />
                      {!collapsed ? <span>{item.label}</span> : null}
                    </span>
                    {!collapsed && item.badge ? (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                          active
                            ? "bg-card text-primary border border-indigo-200/80 dark:border-indigo-500/30 dark:text-indigo-200"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        {!collapsed ? (
          <>
            <Separator className="my-5" />
            <div className="rounded-xl border border-border bg-muted/50 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                System Status
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                Hybrid ATS Engine, private storage &amp; AI Studio active on
                Vercel Hobby.
              </p>
              <Link
                href="/api/health"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Inspect /api/health
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </>
        ) : null}
      </div>

      <div className={cn("border-t border-border", collapsed ? "p-2 flex justify-center" : "p-3.5")}>
        {collapsed ? (
          <span
            title={role === "recruiter" ? "Recruiter" : "Candidate"}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-[10px] font-mono font-bold uppercase text-primary"
          >
            {role === "recruiter" ? "RC" : "CD"}
          </span>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {companyName ||
                  (role === "recruiter" ? "Hiring Team" : "Personal Studio")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Free Tier · Production
              </p>
            </div>
            <RoleBadge role={role} className="shrink-0 text-[10px] px-2 py-0.5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function SidebarShell({ role, user, children }: SidebarShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const groups = role === "recruiter" ? RECRUITER_GROUPS : CANDIDATE_GROUPS;
  const allItems = groups.flatMap((g) => g.items);
  const currentNav =
    allItems.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? allItems[0];

  const workspaceLabel = role === "recruiter" ? "Recruiter" : "Candidate";

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore client env errors and proceed to login redirect.
    } finally {
      router.push("/login");
      router.refresh();
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background print:bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border bg-card transition-[width] duration-200 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:flex-col print:hidden",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <SidebarNavContent
          role={role}
          groups={groups}
          pathname={pathname}
          companyName={user.companyName}
          collapsed={collapsed}
        />
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[padding] duration-200 print:pl-0",
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        )}
      >
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 backdrop-blur-xl sm:px-6 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Drawer */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navigation Menu</SheetTitle>
                </SheetHeader>
                <SidebarNavContent
                  role={role}
                  groups={groups}
                  pathname={pathname}
                  companyName={user.companyName}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            {/* Desktop Collapse Toggle */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((p) => !p)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>

            {/* Dynamic Breadcrumb */}
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="hidden text-muted-foreground sm:inline">
                {workspaceLabel}
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground/60 sm:inline" />
              <h1 className="truncate font-semibold text-foreground">
                {currentNav?.label ?? "Dashboard"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick jump…</span>
              <kbd className="ml-2 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                ⌘&nbsp;K
              </kbd>
            </button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="sm:hidden"
              aria-label="Open command palette"
              onClick={() => setPaletteOpen(true)}
            >
              <Search className="h-4 w-4" />
            </Button>

            <ThemeToggle className="h-9 w-9 rounded-lg" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-transparent p-1 pr-2 text-left transition-colors hover:border-border hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <Avatar className="h-8 w-8">
                    {user.avatarUrl ? (
                      <AvatarImage
                        src={user.avatarUrl}
                        alt={user.fullName ?? user.email}
                      />
                    ) : null}
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {getInitials(user.fullName, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden min-w-0 md:block">
                    <p className="max-w-[130px] truncate text-xs font-semibold text-foreground">
                      {user.fullName || user.email.split("@")[0]}
                    </p>
                    <p className="max-w-[130px] truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {user.fullName || "Signed-in User"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                    <div className="pt-1">
                      <RoleBadge role={role} />
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/">Landing page</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/api/health">System health</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="text-rose-600 focus:bg-rose-500/10 focus:text-rose-600 dark:text-rose-400"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out…" : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Body */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>

      <CommandPalette
        role={role}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />
    </div>
  );
}
