"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, getDashboardPath } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get("role");
  const initialRole: UserRole =
    initialRoleParam === "recruiter" ? "recruiter" : "candidate";

  const [role, setRole] = React.useState<UserRole>(initialRole);
  const [fullName, setFullName] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [verificationSent, setVerificationSent] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        getDashboardPath(role)
      )}`;

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            role,
            full_name: fullName.trim(),
            company_name: role === "recruiter" ? companyName.trim() : null,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push(getDashboardPath(role));
        router.refresh();
        return;
      }

      setVerificationSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create your account right now."
      );
    } finally {
      setLoading(false);
    }
  }

  if (verificationSent) {
    return (
      <Card className="border-emerald-200 dark:border-emerald-500/30 shadow-lg">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Check your email</CardTitle>
          <CardDescription>
            We sent a verification link to{" "}
            <span className="font-semibold text-foreground">{email}</span>.
            Click it to activate your{" "}
            <span className="font-semibold capitalize text-foreground">
              {role}
            </span>{" "}
            workspace.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center border-t border-border/70 pt-5">
          <Button variant="outline" asChild>
            <Link href="/login">Return to sign in</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight">
          Create your account
        </CardTitle>
        <CardDescription>
          Choose your workspace role to unlock tailored tools and strict data
          isolation.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {error ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Rich Role Selection Cards */}
          <div className="space-y-2">
            <Label>Select your role</Label>
            <div
              className="grid grid-cols-2 gap-3"
              role="radiogroup"
              aria-label="Account role"
            >
              <button
                type="button"
                role="radio"
                aria-checked={role === "candidate"}
                onClick={() => setRole("candidate")}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  role === "candidate"
                    ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30 dark:bg-emerald-500/12"
                    : "border-border bg-card hover:bg-muted/50"
                )}
              >
                <span
                  className={cn(
                    "mb-2 flex h-8 w-8 items-center justify-center rounded-lg border",
                    role === "candidate"
                      ? "border-emerald-200 bg-card text-emerald-600 dark:border-emerald-500/30 dark:text-emerald-300"
                      : "border-border bg-muted text-muted-foreground"
                  )}
                >
                  <UserCheck className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  Candidate
                </span>
                <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  Resume audit &amp; XYZ rewrites
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={role === "recruiter"}
                onClick={() => setRole("recruiter")}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  role === "recruiter"
                    ? "border-primary bg-primary/8 ring-1 ring-primary/30 dark:bg-indigo-500/12"
                    : "border-border bg-card hover:bg-muted/50"
                )}
              >
                <span
                  className={cn(
                    "mb-2 flex h-8 w-8 items-center justify-center rounded-lg border",
                    role === "recruiter"
                      ? "border-indigo-200 bg-card text-primary dark:border-indigo-500/30 dark:text-indigo-300"
                      : "border-border bg-muted text-muted-foreground"
                  )}
                >
                  <Briefcase className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  Recruiter
                </span>
                <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  Bulk 50+ ATS shortlisting
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-name">Full name</Label>
            <Input
              id="signup-name"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Alex Morgan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          {role === "recruiter" ? (
            <div className="space-y-2">
              <Label htmlFor="signup-company">Company name</Label>
              <Input
                id="signup-company"
                name="companyName"
                type="text"
                autoComplete="organization"
                placeholder="Acme Talent Labs"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                disabled={loading}
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="signup-email">Email address</Label>
            <Input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder={
                role === "recruiter" ? "hiring@company.com" : "you@example.com"
              }
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
                disabled={loading}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account…
              </>
            ) : (
              <>
                Create {role === "recruiter" ? "Recruiter" : "Candidate"} account
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex flex-col gap-2 border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
        <p>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
