/**
 * Shared client-side auth error formatting & password strength utilities.
 */
export function formatOtpAuthError(rawMessage: string | undefined): string {
  const msg = (rawMessage ?? "").trim();
  const lower = msg.toLowerCase();

  if (!msg) return "Something went wrong. Please try again.";
  if (
    lower.includes("token has expired") ||
    lower.includes("otp_expired") ||
    lower.includes("invalid") ||
    lower.includes("expired")
  ) {
    return "Invalid or expired code. Double-check the 6-digit code or request a new one.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("over_email_send_rate_limit") ||
    lower.includes("security purposes")
  ) {
    return "Rate limit exceeded. Please wait a minute before requesting another code.";
  }
  if (
    lower.includes("already registered") ||
    lower.includes("already exists") ||
    lower.includes("user already")
  ) {
    return "An account with this email already exists. Try signing in or resetting your password.";
  }
  if (lower.includes("same password") || lower.includes("different from the old")) {
    return "Please choose a new password that differs from your current password.";
  }
  return msg;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return {
      score: 0,
      label: "Min 8 characters",
      barClass: "bg-border",
      textClass: "text-muted-foreground",
    };
  }

  let pts = 0;
  if (password.length >= 8) pts += 1;
  if (password.length >= 12) pts += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) pts += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) pts += 1;
  else if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) pts += 0.5;

  const rounded = Math.max(1, Math.min(4, Math.floor(pts))) as 1 | 2 | 3 | 4;

  if (password.length < 8 || rounded === 1) {
    return {
      score: 1,
      label: "Weak",
      barClass: "bg-rose-500",
      textClass: "text-rose-600 dark:text-rose-400",
    };
  }
  if (rounded === 2) {
    return {
      score: 2,
      label: "Fair",
      barClass: "bg-amber-500",
      textClass: "text-amber-600 dark:text-amber-400",
    };
  }
  if (rounded === 3) {
    return {
      score: 3,
      label: "Good",
      barClass: "bg-emerald-500",
      textClass: "text-emerald-600 dark:text-emerald-400",
    };
  }
  return {
    score: 4,
    label: "Strong",
    barClass: "bg-emerald-600 dark:bg-emerald-400",
    textClass: "text-emerald-700 dark:text-emerald-300",
  };
}
