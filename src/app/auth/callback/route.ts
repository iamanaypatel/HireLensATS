import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getDashboardPath, safeInternalRedirect } from "@/lib/utils";
import type { UserRole } from "@/types/database";

function buildOrigin(request: NextRequest, requestUrl: URL): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  if (!isLocalEnv && forwardedHost) {
    return `https://${forwardedHost}`;
  }
  return requestUrl.origin;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const origin = buildOrigin(request, requestUrl);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const requestedNext = requestUrl.searchParams.get("next");

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      `${origin}/login?error=supabase_not_configured`
    );
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${origin}/login?error=auth_callback_failed`
      );
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      return NextResponse.redirect(
        `${origin}/login?error=auth_verification_failed`
      );
    }
  } else {
    return NextResponse.redirect(`${origin}/login?error=missing_auth_code`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=session_not_found`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const fallbackRole: UserRole =
    user.user_metadata?.role === "recruiter" ? "recruiter" : "candidate";
  const role: UserRole = profile?.role ?? fallbackRole;
  const defaultDestination = getDashboardPath(role);

  const safeNext = safeInternalRedirect(requestedNext, defaultDestination);
  const roleMatchesNext =
    (role === "recruiter" && !safeNext.startsWith("/candidate")) ||
    (role === "candidate" && !safeNext.startsWith("/recruiter"));

  return NextResponse.redirect(
    `${origin}${roleMatchesNext ? safeNext : defaultDestination}`
  );
}
