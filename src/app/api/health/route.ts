import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv, isGeminiConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const { url, anonKey, configured } = getPublicSupabaseEnv();
  const geminiConfigured = isGeminiConfigured();

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const serviceRoleConfigured =
    Boolean(serviceRoleKey) &&
    !serviceRoleKey.includes("your-supabase-service-role-key");

  if (!configured) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "ai-resume-ats",
        phase: "phase-1-foundation",
        timestamp: new Date().toISOString(),
        checks: {
          env: {
            supabase_url_and_anon_key: false,
            supabase_service_role_key: serviceRoleConfigured,
            gemini_api_key: geminiConfigured,
          },
          database: {
            status: "not_configured",
            latency_ms: 0,
            message:
              "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable database connectivity checks.",
          },
        },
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

    // Head-only query verifies Postgres + PostgREST reachability and schema migration
    // without exposing any rows (RLS returns count 0 for anon).
    const { error } = await client
      .from("profiles")
      .select("id", { head: true, count: "exact" });

    const latencyMs = Date.now() - startedAt;

    if (error) {
      const schemaMissing =
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message.toLowerCase().includes("does not exist");

      return NextResponse.json(
        {
          status: "degraded",
          service: "ai-resume-ats",
          phase: "phase-1-foundation",
          timestamp: new Date().toISOString(),
          checks: {
            env: {
              supabase_url_and_anon_key: true,
              supabase_service_role_key: serviceRoleConfigured,
              gemini_api_key: geminiConfigured,
            },
            database: {
              status: schemaMissing ? "schema_missing" : "error",
              latency_ms: latencyMs,
              message: schemaMissing
                ? "Connected to Supabase, but table 'public.profiles' was not found. Run supabase/migrations/001_initial_schema.sql."
                : "Database health check failed.",
              code: error.code,
            },
          },
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        service: "ai-resume-ats",
        phase: "phase-1-foundation",
        timestamp: new Date().toISOString(),
        checks: {
          env: {
            supabase_url_and_anon_key: true,
            supabase_service_role_key: serviceRoleConfigured,
            gemini_api_key: geminiConfigured,
          },
          database: {
            status: "connected",
            latency_ms: latencyMs,
          },
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "ai-resume-ats",
        phase: "phase-1-foundation",
        timestamp: new Date().toISOString(),
        checks: {
          env: {
            supabase_url_and_anon_key: true,
            supabase_service_role_key: serviceRoleConfigured,
            gemini_api_key: geminiConfigured,
          },
          database: {
            status: "unreachable",
            latency_ms: Date.now() - startedAt,
            message:
              err instanceof Error
                ? "Failed to reach Supabase endpoint."
                : "Unexpected connectivity error.",
          },
        },
      },
      { status: 503 }
    );
  }
}
