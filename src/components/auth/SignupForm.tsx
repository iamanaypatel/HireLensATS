"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, getDashboardPath } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { OtpInput } from "@/components/auth/otp-input";
import {
  evaluatePasswordStrength,
  formatOtpAuthError,
} from "@/components/auth/auth-errors";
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

const RESEND_COOLDOWN_SECONDS = 60;

export function SignupForm() {
  const router = useRouter();
  const [step, setStep] = React.useState<"details" | "otp">("details");
  const [role, setRole] = React.useState<UserRole>("candidate");
  const [fullName, setFullName] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [otp, setOtp] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [otpError, setOtpError] = React.useState(false);

  // Sync URL query params safely on client (?role=recruiter or ?verify=1&email=...)
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("role") === "recruiter") {
      setRole("recruiter");
    }
    const verifyFlag = params.get("verify");
    const prefillEmail = params.get("email")?.trim();
    if (verifyFlag === "1" && prefillEmail) {
      setEmail(prefillEmail);
      setStep("otp");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    }
  }, []);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function redirectToRoleDashboard(
    supabase: ReturnType<typeof createClient>,
    userId: string,
    fallbackMetaRole: unknown
  ) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    const inferredRole: UserRole =
      profile?.role ??
      (fallbackMetaRole === "recruiter" ? "recruiter" : role);

    toast.success("Email verified! Welcome to HireLens ATS.");
    router.push(getDashboardPath(inferredRole));
    router.refresh();
  }

  async function handleDetailsSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const cleanedEmail = email.trim();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanedEmail,
        password,
        options: {
          data: {
            role,
            full_name: fullName.trim(),
            company_name: role === "recruiter" ? companyName.trim() : null,
          },
        },
      });

      if (signUpError) {
        setError(formatOtpAuthError(signUpError.message));
        return;
      }

      // Supabase returns an empty identities array for existing emails when confirmation is enabled.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError(
          "An account with this email already exists. Try signing in or resetting your password."
        );
        return;
      }

      // If email confirmation is disabled in Supabase, session arrives immediately.
      if (data.session && data.user) {
        await redirectToRoleDashboard(
          supabase,
          data.user.id,
          data.user.user_metadata?.role
        );
        return;
      }

      setEmail(cleanedEmail);
      setOtp("");
      setOtpError(false);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("otp");
      toast.info(`We sent a 6-digit verification code to ${cleanedEmail}.`);
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error
            ? err.message
            : "Unable to create your account right now."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(codeOverride?: string) {
    const code = (codeOverride ?? otp).replace(/\D/g, "");
    setError(null);
    setOtpError(false);

    if (code.length !== 6) {
      setOtpError(true);
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "signup",
      });

      if (verifyError || !data.user) {
        setOtpError(true);
        setError(formatOtpAuthError(verifyError?.message ?? "Invalid or expired code."));
        return;
      }

      await redirectToRoleDashboard(
        supabase,
        data.user.id,
        data.user.user_metadata?.role
      );
    } catch (err) {
      setOtpError(true);
      setError(
        formatOtpAuthError(
          err instanceof Error ? err.message : "Verification failed."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (cooldown > 0 || resending) return;
    setError(null);
    setOtpError(false);
    setResending(true);

    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });

      if (resendError) {
        setError(formatOtpAuthError(resendError.message));
        return;
      }

      setOtp("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success("A new 6-digit verification code has been sent.");
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error ? err.message : "Could not resend OTP."
        )
      );
    } finally {
      setResending(false);
    }
  }

  const strength = evaluatePasswordStrength(password);

  if (step === "otp") {
    return (
      <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-200">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Step 2 of 2 · Email Verification
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Enter verification code
          </CardTitle>
          <CardDescription className="text-sm">
            We sent a 6-digit code to{" "}
            <span className="font-semibold text-foreground break-all">
              {email}
            </span>
            .{" "}
            <button
              type="button"
              onClick={() => {
                setStep("details");
                setOtp("");
                setError(null);
                setOtpError(false);
              }}
              className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer"
            >
              Edit email
            </button>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerifyOtp();
            }}
            className="space-y-5"
          >
            <OtpInput
              value={otp}
              onChange={(next) => {
                setOtp(next);
                if (otpError) setOtpError(false);
              }}
              disabled={loading}
              error={otpError}
              onComplete={(code) => {
                if (!loading) void handleVerifyOtp(code);
              }}
              idPrefix="signup-otp"
            />

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loading || otp.replace(/\D/g, "").length !== 6}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verifying…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Verify &amp; Launch Workspace
                </>
              )}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Didn&apos;t receive the code?
            </span>
            <button
              type="button"
              onClick={() => void handleResendOtp()}
              disabled={cooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer"
            >
              {resending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {cooldown > 0 ? (
                <span className="font-mono tabular-nums">
                  Resend in {cooldown}s
                </span>
              ) : (
                "Resend OTP"
              )}
            </button>
          </div>
        </CardContent>

        <CardFooter className="justify-center border-t border-border/70 pt-4 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => {
              setStep("details");
              setOtp("");
              setError(null);
              setOtpError(false);
            }}
            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to account details
          </button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
      <CardHeader className="space-y-1">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
          Step 1 of 2 · Account Details
        </p>
        <CardTitle className="text-2xl font-bold tracking-tight">
          Create your account
        </CardTitle>
        <CardDescription>
          Choose your workspace role and verify with a 6-digit email code.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {error ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleDetailsSubmit} className="space-y-4">
          {/* Role Selection Cards */}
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
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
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
                    ? "border-primary bg-primary/8 ring-1 ring-primary/30 dark:bg-indigo-400/12"
                    : "border-border bg-card hover:bg-muted/50"
                )}
              >
                <span
                  className={cn(
                    "mb-2 flex h-8 w-8 items-center justify-center rounded-lg border",
                    role === "recruiter"
                      ? "border-indigo-200 bg-card text-primary dark:border-indigo-400/30 dark:text-indigo-200"
                      : "border-border bg-muted text-muted-foreground"
                  )}
                >
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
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
            <div className="flex items-center justify-between">
              <Label htmlFor="signup-password">Password</Label>
              {password ? (
                <span className={cn("font-mono text-[11px] font-medium", strength.textClass)}>
                  {strength.label}
                </span>
              ) : null}
            </div>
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
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {password ? (
              <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((bar) => (
                  <div
                    key={bar}
                    className={cn(
                      "h-1 rounded-full transition-colors",
                      bar <= strength.score ? strength.barClass : "bg-border"
                    )}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sending verification code…
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Create Account &amp; Send OTP
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
