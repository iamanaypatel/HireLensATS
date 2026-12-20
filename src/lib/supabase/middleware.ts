import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database, UserRole } from "@/types/database";
import { getPublicSupabaseEnv } from "@/lib/env";
import { getDashboardPath } from "@/lib/utils";

function redirectWithCookies(
  request: NextRequest,
  pathname: string,
  sourceResponse: NextResponse,
  query?: Record<string, string>
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
  }

  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Explicitly public guest scan routes (never redirect to /login).
  const isPublicGuestApi =
    pathname === "/api/guest/quota" || pathname === "/api/guest/analyze";
  const isPublicGuestPage = pathname === "/try" || pathname.startsWith("/try/");

  if (isPublicGuestApi || isPublicGuestPage) {
    return NextResponse.next({ request });
  }

  const isCandidateRoute = pathname === "/candidate" || pathname.startsWith("/candidate/");
  const isRecruiterRoute = pathname === "/recruiter" || pathname.startsWith("/recruiter/");
  const isProtectedRoute = isCandidateRoute || isRecruiterRoute;
  const isAuthRoute = pathname === "/login" || pathname === "/signup";
  // Public recovery flow: must remain accessible even after recovery OTP creates a session
  // so users can complete Step 3 (setting a new password) without being redirected away.
  const isForgotPasswordRoute =
    pathname === "/forgot-password" || pathname.startsWith("/forgot-password/");

  const { url, anonKey, configured } = getPublicSupabaseEnv();

  let supabaseResponse = NextResponse.next({ request });

  if (!configured) {
    if (isProtectedRoute) {
      return redirectWithCookies(request, "/login", supabaseResponse, {
        error: "supabase_not_configured",
      });
    }
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always call getUser() (never trust getSession() alone on the server).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (isProtectedRoute) {
      return redirectWithCookies(request, "/login", supabaseResponse, {
        next: pathname,
      });
    }
    return supabaseResponse;
  }

  if (isForgotPasswordRoute) {
    return supabaseResponse;
  }

  if (isProtectedRoute || isAuthRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const metadataRole =
      user.user_metadata?.role === "recruiter" ? "recruiter" : "candidate";
    const role: UserRole = profile?.role ?? metadataRole;

    if (isAuthRoute) {
      return redirectWithCookies(request, getDashboardPath(role), supabaseResponse);
    }

    if (isRecruiterRoute && role === "candidate") {
      return redirectWithCookies(request, "/candidate/dashboard", supabaseResponse);
    }

    if (isCandidateRoute && role === "recruiter") {
      return redirectWithCookies(request, "/recruiter/dashboard", supabaseResponse);
    }
  }

  return supabaseResponse;
}
