import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  getPublicSupabaseEnv,
  isGeminiConfigured,
  isResendConfigured,
} from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const { url, anonKey, configured } = getPublicSupabaseEnv();
  const gemini_configured = isGeminiConfigured();
  const email_provider = isResendConfigured() ? "resend" : "mailto_fallback";
  const timestamp = new Date().toISOString();

  if (!configured) {
    return NextResponse.json(
      {
        status: "degraded",
        supabase: "error",
        gemini_configured,
        email_provider,
        timestamp,
      },
      { status: 503 }
    );
  }

  try {
    const client = createSupabaseClient<Database>(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Head-only RLS-safe probe verifies Postgres + PostgREST + migrated schema.
    const { error } = await client
      .from("profiles")
      .select("id", { head: true, count: "exact" });

    if (error) {
      return NextResponse.json(
        {
          status: "degraded",
          supabase: "error",
          gemini_configured,
          email_provider,
          timestamp,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        supabase: "connected",
        gemini_configured,
        email_provider,
        timestamp,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        supabase: "error",
        gemini_configured,
        email_provider,
        timestamp,
      },
      { status: 503 }
    );
  }
}
