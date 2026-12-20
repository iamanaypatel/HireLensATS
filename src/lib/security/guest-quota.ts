import "server-only";

import { createHash, createHmac, randomUUID, timingSafeEqual } from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_GUEST_SCANS } from "@/types/guest";

export { MAX_GUEST_SCANS };

const GUEST_COOKIE_NAME = "hl_guest_id";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSigningSecret(): string {
  const secret =
    process.env.GUEST_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  if (secret && !secret.includes("your-supabase-service-role-key")) {
    return secret;
  }
  return "hirelens-local-dev-guest-secret-not-for-prod";
}

function hmacHex(payload: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
}

function sha256Salted(namespace: "tok" | "ip", value: string): string {
  return createHash("sha256")
    .update(`${getSigningSecret()}:${namespace}:${value}`)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

function encodeGuestCookie(guestToken: string, usedCount: number): string {
  const safeCount = Math.max(0, Math.floor(usedCount));
  const payload = `v1.${guestToken}.${safeCount}`;
  const sig = hmacHex(payload);
  return `${payload}.${sig}`;
}

function decodeGuestCookie(
  rawCookie: string | undefined
): { guestToken: string; cookieUsed: number } | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 4) return null;

  const [version, token, countStr, sig] = parts;
  if (version !== "v1" || !token || !countStr || !sig) return null;
  if (!/^[0-9a-f-]{20,64}$/i.test(token)) return null;
  if (!/^\d{1,3}$/.test(countStr)) return null;
  if (!/^[0-9a-f]{64}$/i.test(sig)) return null;

  const expectedSig = hmacHex(`v1.${token}.${countStr}`);
  if (!safeEqualHex(sig.toLowerCase(), expectedSig.toLowerCase())) {
    return null;
  }

  return {
    guestToken: token,
    cookieUsed: Number.parseInt(countStr, 10),
  };
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 96);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 96);
  return "unknown-client";
}

export function hashClientIp(ip: string): string {
  return sha256Salted("ip", ip.toLowerCase());
}

export interface GuestQuotaCheck {
  allowed: boolean;
  used: number;
  remaining: number;
  guestToken: string;
  ipHash: string;
  isNewToken: boolean;
  source: "database" | "cookie_fallback";
}

/**
 * Checks remaining free guest scans against Supabase `guest_scans` (matching
 * signed token hash OR salted client IP hash to prevent simple cookie-clearing bypass).
 * Gracefully falls back to the HMAC-signed HttpOnly cookie counter if migration
 * `002_guest_scans.sql` has not yet been applied.
 */
export async function checkGuestQuota(
  req: NextRequest
): Promise<GuestQuotaCheck> {
  const decoded = decodeGuestCookie(req.cookies.get(GUEST_COOKIE_NAME)?.value);
  const guestToken = decoded?.guestToken ?? randomUUID();
  const cookieUsed = decoded?.cookieUsed ?? 0;
  const isNewToken = decoded === null;

  const tokenHash = sha256Salted("tok", guestToken);
  const ipHash = hashClientIp(getClientIp(req));

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("guest_scans")
      .select("id", { count: "exact", head: true })
      .or(`guest_token_hash.eq.${tokenHash},ip_hash.eq.${ipHash}`);

    if (!error && typeof count === "number") {
      const used = count;
      return {
        allowed: used < MAX_GUEST_SCANS,
        used,
        remaining: Math.max(0, MAX_GUEST_SCANS - used),
        guestToken,
        ipHash,
        isNewToken,
        source: "database",
      };
    }
  } catch {
    // Table missing or admin env unavailable — fall through to signed cookie counter.
  }

  return {
    allowed: cookieUsed < MAX_GUEST_SCANS,
    used: cookieUsed,
    remaining: Math.max(0, MAX_GUEST_SCANS - cookieUsed),
    guestToken,
    ipHash,
    isNewToken,
    source: "cookie_fallback",
  };
}

/**
 * Records 1 completed guest scan (irreversible hashes only, zero PII).
 * Should ONLY be called after analysis completes successfully.
 */
export async function recordGuestScan(
  guestToken: string,
  ipHash: string
): Promise<{ recordedInDb: boolean }> {
  const tokenHash = sha256Salted("tok", guestToken);
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("guest_scans").insert({
      guest_token_hash: tokenHash,
      ip_hash: ipHash,
    });
    return { recordedInDb: !error };
  } catch {
    return { recordedInDb: false };
  }
}

export function attachGuestCookie(
  res: NextResponse,
  guestToken: string,
  usedCount: number
): void {
  res.cookies.set(GUEST_COOKIE_NAME, encodeGuestCookie(guestToken, usedCount), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}
