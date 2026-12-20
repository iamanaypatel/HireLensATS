"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getDashboardPath, safeInternalRedirect } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { formatOtpAuthError } from "@/components/auth/auth-errors";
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

const ERROR_MESSAGES: Record<string, string> = {
  supabase_not_configured:
    "Supabase environment variables are not configured yet. Copy .env.example to .env.local and add your project URL and anon key.",
  auth_callback_failed:
    "We could not complete your sign-in session. Please try signing in again.",
  auth_verification_failed:
    "Your email verification link is invalid or has expired. Please request a new one.",
  missing_auth_code: "No authentication code was found in the callback URL.",
  session_not_found: "Session could not be established. Please sign in again.",
};

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [resendingOtp, setResendingOtp] = React.useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = React.useState<string | null>(
    null
  );

  const queryError = searchParams.get("error");
  const nextPath = searchParams.get("next");
  const [error, setError] = React.useState<string | null>(
    queryError ? (ERROR_MESSAGES[queryError] ?? "Authentication failed.") : null
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setUnconfirmedEmail(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const cleanedEmail = email.trim();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: cleanedEmail,
          password,
        });

      if (signInError || !data.user) {
        const message = signInError?.message ?? "Invalid email or password.";
        if (/email not confirmed/i.test(message)) {
          setUnconfirmedEmail(cleanedEmail);
          setError(
            "Your email address is not verified yet. Request a 6-digit OTP code to activate your account."
          );
          return;
        }
        setError(message);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      const fallbackRole: UserRole =
        data.user.user_metadata?.role === "recruiter"
          ? "recruiter"
          : "candidate";
      const role: UserRole = profile?.role ?? fallbackRole;
      const defaultTarget = getDashboardPath(role);
      const safeNext = safeInternalRedirect(nextPath, defaultTarget);

      const allowedNext =
        (role === "recruiter" && !safeNext.startsWith("/candidate")) ||
        (role === "candidate" && !safeNext.startsWith("/recruiter"));

      router.push(allowedNext ? safeNext : defaultTarget);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyWithOtp() {
    if (!unconfirmedEmail) return;
    setResendingOtp(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: unconfirmedEmail,
      });

      if (resendError) {
        setError(formatOtpAuthError(resendError.message));
        return;
      }

      toast.success("Verification code sent! Enter the 6-digit OTP.");
      router.push(
        `/signup?verify=1&email=${encodeURIComponent(unconfirmedEmail)}`
      );
    } catch (err) {
      setError(
        formatOtpAuthError(
          err instanceof Error
            ? err.message
            : "Unable to send verification code. Please try again."
        )
      );
    } finally {
      setResendingOtp(false);
    }
  }

  return (
    <Card className="border-border shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-none">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight">
          Welcome back
        </CardTitle>
        <CardDescription>
          Sign in to continue to your Candidate Studio or Recruiter Hub.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {error ? (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {unconfirmedEmail ? (
              <div className="mt-3 pl-6">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleVerifyWithOtp}
                  disabled={resendingOtp || loading}
                  className="h-8 border-rose-300 bg-background text-xs text-foreground hover:bg-muted dark:border-rose-500/40"
                >
                  {resendingOtp ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Sending OTP…
                    </>
                  ) : (
                    <>
                      <MailCheck className="h-3.5 w-3.5" />
                      Verify with OTP
                    </>
                  )}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="you@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (unconfirmedEmail) setUnconfirmedEmail(null);
              }}
              required
              disabled={loading || resendingOtp}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/forgot-password"
                className="rounded-sm text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading || resendingOtp}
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

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={loading || resendingOtp}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                Sign in
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex flex-col gap-2 border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
        <p>
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
