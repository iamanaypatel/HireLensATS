-- ============================================================================
-- HireLens ATS — Phase 7: Guest Free Scans Quota Tracking (Privacy-First)
-- Idempotent migration. Stores ONLY irreversible SHA-256 hashes & timestamps
-- (NO raw IP, NO resume bytes, NO extracted text, NO PII).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.guest_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_token_hash text NOT NULL,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fast lookups for per-token and per-IP quota enforcement
CREATE INDEX IF NOT EXISTS idx_guest_scans_token_created
  ON public.guest_scans (guest_token_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guest_scans_ip_created
  ON public.guest_scans (ip_hash, created_at DESC);

-- Strict RLS: NO public/anon/authenticated policies.
-- Accessed exclusively via server-side Supabase service-role client inside /api/guest/*.
ALTER TABLE public.guest_scans ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.guest_scans FROM anon, authenticated;
