"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  FileSpreadsheet,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanSearch,
  UploadCloud,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { AppLogo } from "@/components/shared/AppLogo";
import { RoleBadge } from "@/components/shared/RoleBadge";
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

const CANDIDATE_NAV: NavItem[] = [
  { href: "/candidate/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    href: "/candidate/analyze",
    label: "Analyze Resume",
    icon: ScanSearch,
  },
  {
    href: "/candidate/reports",
    label: "Past Reports",
    icon: FileText,
  },
];

const RECRUITER_NAV: NavItem[] = [
  { href: "/recruiter/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/recruiter/jobs", label: "Jobs", icon: Briefcase },
  {
    href: "/recruiter/upload",
    label: "Bulk Upload",
    icon: UploadCloud,
    badge: "50+",
  },
  {
    href: "/recruiter/pipeline",
    label: "Pipeline",
    icon: KanbanSquare,
    badge: "P5",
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
  items,
  pathname,
  companyName,
  onNavigate,
}: {
  role: UserRole;
  items: NavItem[];
  pathname: string;
  companyName: string | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <AppLogo
          href={role === "recruiter" ? "/recruiter/dashboard" : "/candidate/dashboard"}
          size="sm"
        />
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-3 px-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {role === "recruiter" ? "Recruiter Workspace" : "Candidate Workspace"}
          </span>
        </div>

        <nav className="space-y-1" aria-label="Workspace navigation">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-800 shadow-[inset_0_0_0_1px_rgb(199_210_254/0.9)]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active
                        ? "text-primary"
                        : "text-slate-400 group-hover:text-slate-600"
                    )}
                    strokeWidth={1.9}
                  />
                  {item.label}
                </span>
                {item.badge ? (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-mono font-medium",
                      active
                        ? "bg-white text-indigo-700 border border-indigo-200"
                        : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <Separator className="my-5" />

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
            Phase 1 Foundation
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Auth, RBAC, Postgres schema &amp; pgvector storage are ready. AI
            parsing and scoring plug in during Phases 2–5.
          </p>
          <Link
            href="/api/health"
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Check API health
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="border-t border-border p-3.5">
        <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-800">
              {companyName || (role === "recruiter" ? "Hiring Team" : "Personal Account")}
            </p>
            <p className="text-[11px] text-slate-500">Vercel Hobby · Free Tier</p>
          </div>
          <RoleBadge role={role} className="shrink-0 text-[10px] px-2 py-0.5" />
        </div>
      </div>
    </div>
  );
}

export function SidebarShell({ role, user, children }: SidebarShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const items = role === "recruiter" ? RECRUITER_NAV : CANDIDATE_NAV;
  const currentNav =
    items.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? items[0];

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
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:flex-col">
        <SidebarNavContent
          role={role}
          items={items}
          pathname={pathname}
          companyName={user.companyName}
        />
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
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
                  items={items}
                  pathname={pathname}
                  companyName={user.companyName}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                  {currentNav?.label ?? "Dashboard"}
                </h1>
                <RoleBadge role={role} className="hidden sm:inline-flex" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-full border border-transparent p-1 pr-2 text-left transition-colors hover:border-border hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer"
                >
                  <Avatar className="h-8 w-8">
                    {user.avatarUrl ? (
                      <AvatarImage src={user.avatarUrl} alt={user.fullName ?? user.email} />
                    ) : null}
                    <AvatarFallback>
                      {getInitials(user.fullName, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900">
                      {user.fullName || user.email.split("@")[0]}
                    </p>
                    <p className="max-w-[140px] truncate text-[11px] text-slate-500">
                      {user.email}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {user.fullName || "Signed-in User"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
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
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out..." : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
