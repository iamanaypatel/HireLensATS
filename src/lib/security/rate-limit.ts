import "server-only";

import { NextResponse } from "next/server";

/**
 * Lightweight per-user sliding-window rate limiter.
 *
 * NOTE: Because state lives in process memory, counters reset per serverless
 * cold start / instance. That is intentional for 100% free Vercel Hobby
 * protection (zero Redis dependency). For multi-region strict quotas, upgrade
 * to Upstash Redis in a future paid deployment.
 */

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 5_000;

const buckets = new Map<string, number[]>();

export const RATE_LIMITS = {
  parsePerMinute: 60,
  scorePerMinute: 60,
  studioPerMinute: 15,
  jdGenPerMinute: 10,
  emailPerMinute: 20,
} as const;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  namespace: string,
  userId: string,
  limit: number,
  windowMs: number = WINDOW_MS
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const key = `${namespace}:${userId}`;

  // Simple bounded cleanup to prevent unbounded memory growth.
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, stamps] of buckets.entries()) {
      const fresh = stamps.filter((t) => t > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, timestamps);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitExceededResponse(
  result: RateLimitResult,
  actionLabel: string
): NextResponse {
  return NextResponse.json(
    {
      error: `Rate limit exceeded for ${actionLabel} (max ${result.limit} requests/minute). Please retry in ${result.retryAfterSeconds}s.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}
