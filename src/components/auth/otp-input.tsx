"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
  idPrefix?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error = false,
  autoFocus = true,
  onComplete,
  idPrefix = "otp-digit",
}: OtpInputProps) {
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const digits = React.useMemo(() => {
    const clean = value.replace(/\D/g, "").slice(0, length);
    return Array.from({ length }, (_, idx) => clean[idx] ?? "");
  }, [value, length]);

  function focusIndex(idx: number) {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  }

  function commitDigits(nextDigits: string[], nextFocusIdx?: number) {
    const joined = nextDigits.join("").slice(0, length);
    onChange(joined);
    if (typeof nextFocusIdx === "number") {
      focusIndex(nextFocusIdx);
    }
    if (joined.length === length && !/\D/.test(joined)) {
      onComplete?.(joined);
    }
  }

  function handleChange(idx: number, raw: string) {
    const onlyDigits = raw.replace(/\D/g, "");
    if (!onlyDigits) {
      const next = [...digits];
      next[idx] = "";
      commitDigits(next);
      return;
    }

    // Handle multi-digit autofill / mobile OS OTP fill cleanly.
    const next = [...digits];
    let cursor = idx;
    for (const ch of onlyDigits) {
      if (cursor >= length) break;
      next[cursor] = ch;
      cursor += 1;
    }
    commitDigits(next, Math.min(cursor, length - 1));
  }

  function handleKeyDown(
    idx: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[idx]) {
        next[idx] = "";
        commitDigits(next, idx);
      } else if (idx > 0) {
        next[idx - 1] = "";
        commitDigits(next, idx - 1);
      }
      return;
    }
    if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      focusIndex(idx - 1);
      return;
    }
    if (e.key === "ArrowRight" && idx < length - 1) {
      e.preventDefault();
      focusIndex(idx + 1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      focusIndex(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      focusIndex(length - 1);
    }
  }

  function handlePaste(idx: number, e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;

    const next = [...digits];
    // Full code paste always fills from box 0 for effortless UX.
    const start = pasted.length >= length ? 0 : idx;
    let cursor = start;
    for (const ch of pasted) {
      if (cursor >= length) break;
      next[cursor] = ch;
      cursor += 1;
    }
    commitDigits(next, Math.min(cursor, length - 1));
  }

  return (
    <div
      className="flex items-center justify-between gap-2 sm:gap-2.5"
      role="group"
      aria-label={`${length}-digit verification code`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          id={`${idPrefix}-${idx + 1}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={idx === 0 ? length : 1}
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && idx === 0}
          disabled={disabled}
          value={digit}
          aria-label={`Digit ${idx + 1} of ${length}`}
          aria-invalid={error || undefined}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.currentTarget.select()}
          className={cn(
            "h-12 w-full min-w-0 rounded-xl border bg-background text-center font-mono text-xl font-bold tabular-nums text-foreground shadow-2xs transition-[border-color,box-shadow,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-14 sm:text-2xl",
            error
              ? "border-destructive focus-visible:ring-destructive/40"
              : digit
                ? "border-primary/60 bg-card"
                : "border-input hover:border-border"
          )}
        />
      ))}
    </div>
  );
}
