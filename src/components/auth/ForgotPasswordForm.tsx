"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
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

type ResetStep = "request" | "verify" | "new_password";

export function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = React.useState<ResetStep>("request");
  const [email, setEmail] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [otpError, setOtpError] = React.useState(false);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleRequestCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanedEmail = email.trim();
    if (!cleanedEmail) {
      setError("Please enter your registered email address.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(cleanedEmail);

      // Only surface rate-limit errors explicitly to avoid leaking account existence.
      if (resetError && /rate limit|too many|security purposes/i.test(resetError.message)) {
        setError(formatOtpAuthError(resetError.message));
        return;
      }

      setEmail(cleanedEmail);
      setOtp("");
      setOtpError(false);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("verify");
      toast.info(
        "If an account exists for that email, a 6-digit recovery code has been sent."
      );
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error ? err.message : "Could not send recovery code."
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
      setError("Please enter the complete 6-digit recovery code.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "recovery",
      });

      if (verifyError) {
        setOtpError(true);
        setError(formatOtpAuthError(verifyError.message));
        return;
      }

      setError(null);
      setStep("new_password");
      toast.success("Code verified. Choose a strong new password.");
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
      const { error: resendError } =
        await supabase.auth.resetPasswordForEmail(email.trim());

      if (resendError && /rate limit|too many|security purposes/i.test(resendError.message)) {
        setError(formatOtpAuthError(resendError.message));
        return;
      }

      setOtp("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success("If an account exists, a new 6-digit code was sent.");
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error ? err.message : "Failed to resend code."
        )
      );
    } finally {
      setResending(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please re-enter both fields.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setError(formatOtpAuthError(updateError.message));
        return;
      }

      toast.success("Password updated successfully!");

      const userId = data.user?.id;
      if (userId) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle();

        const role: UserRole =
          profile?.role ??
          (data.user.user_metadata?.role === "recruiter"
            ? "recruiter"
            : "candidate");

        router.push(getDashboardPath(role));
        router.refresh();
        return;
      }

      router.push("/login");
      router.refresh();
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error ? err.message : "Failed to update password."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  const strength = evaluatePasswordStrength(newPassword);

  if (step === "verify") {
    return (
      <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-200">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Step 2 of 3 · Verify Code
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Check your inbox
          </CardTitle>
          <CardDescription className="text-sm">
            If an account exists for{" "}
            <span className="font-semibold text-foreground break-all">
              {email}
            </span>
            , enter the 6-digit recovery code sent to it.{" "}
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setOtp("");
                setError(null);
                setOtpError(false);
              }}
              className="font-medium text-primary underline-offset-4 hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
              idPrefix="recovery-otp"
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
                  Verify Recovery Code
                </>
              )}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
            <span className="text-muted-foreground">Need another code?</span>
            <button
              type="button"
              onClick={() => void handleResendOtp()}
              disabled={cooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
          <Link href="/login" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to sign in
          </Link>
        </CardFooter>
      </Card>
    );
  }

  if (step === "new_password") {
    return (
      <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
        <CardHeader className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Step 3 of 3 · Reset Password
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Set a new password
          </CardTitle>
          <CardDescription>
            Choose a strong password (minimum 8 characters) for your account.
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

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="reset-new-password">New password</Label>
                {newPassword ? (
                  <span className={cn("font-mono text-[11px] font-medium", strength.textClass)}>
                    {strength.label}
                  </span>
                ) : null}
              </div>
              <div className="relative">
                <Input
                  id="reset-new-password"
                  name="newPassword"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                  disabled={loading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="reset-confirm-password">Confirm new password</Label>
              <div className="relative">
                <Input
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                  disabled={loading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  aria-label={
                    showConfirm ? "Hide confirm password" : "Show confirm password"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Updating password…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Update Password &amp; Continue
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
      <CardHeader className="space-y-1">
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-200">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
          Step 1 of 3 · Password Recovery
        </p>
        <CardTitle className="text-2xl font-bold tracking-tight">
          Forgot your password?
        </CardTitle>
        <CardDescription>
          Enter your account email and we&apos;ll send a 6-digit verification
          code to reset it.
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

        <form onSubmit={handleRequestCode} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">Email address</Label>
            <Input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sending code…
              </>
            ) : (
              <>
                Send 6-Digit Reset Code
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border/70 pt-5 text-sm text-muted-foreground">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
