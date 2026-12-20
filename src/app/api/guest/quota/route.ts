import { NextRequest, NextResponse } from "next/server";
import {
  attachGuestCookie,
  checkGuestQuota,
  MAX_GUEST_SCANS,
} from "@/lib/security/guest-quota";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const ipHashKey =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const rl = checkRateLimit("guest_quota", ipHashKey, 30);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl, "guest quota checks");
  }

  const quota = await checkGuestQuota(req);

  const response = NextResponse.json(
    {
      max_scans: MAX_GUEST_SCANS,
      used: quota.used,
      remaining: quota.remaining,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );

  // Set or refresh signed HttpOnly cookie when absent.
  if (quota.isNewToken) {
    attachGuestCookie(response, quota.guestToken, quota.used);
  }

  return response;
}
