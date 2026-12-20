export function getPublicSupabaseEnv(): {
  url: string;
  anonKey: string;
  configured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const configured =
    Boolean(url) &&
    Boolean(anonKey) &&
    !url.includes("your-project-ref") &&
    !anonKey.includes("your-supabase-anon-key");

  return { url, anonKey, configured };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseEnv().configured;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  return Boolean(key) && !key.includes("your-google-gemini-api-key");
}

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim() ?? "";
  return Boolean(key) && !key.includes("your-resend-api-key");
}
