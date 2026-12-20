-- =============================================================================
-- Migration: 001_initial_schema.sql
-- Project:   AI Resume Analyzer & Bulk Recruitment (ATS Shortlisting) Platform
-- Stack:     Supabase (PostgreSQL + pgvector + Storage + Auth + RLS)
-- Notes:     Fully idempotent — safe to run multiple times in SQL Editor or CLI.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extensions
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------------------
-- 2. Enum Types (idempotent creation)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'user_role' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.user_role AS ENUM ('candidate', 'recruiter');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'job_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.job_status AS ENUM ('draft', 'active', 'closed');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'processing_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.processing_status AS ENUM (
      'queued',
      'parsing',
      'scoring',
      'completed',
      'failed'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'pipeline_stage' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.pipeline_stage AS ENUM (
      'new',
      'shortlisted',
      'interview',
      'offer',
      'rejected',
      'hired'
    );
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 3. Utility Trigger Function: auto-maintain updated_at (UTC)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Tables
-- -----------------------------------------------------------------------------

-- 4.1 profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text,
  role public.user_role NOT NULL DEFAULT 'candidate',
  company_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4.2 Trigger: auto-create profile row from auth.users metadata on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw_role text;
  v_role public.user_role;
BEGIN
  v_raw_role := lower(trim(COALESCE(NEW.raw_user_meta_data ->> 'role', 'candidate')));
  v_role := CASE
    WHEN v_raw_role = 'recruiter' THEN 'recruiter'::public.user_role
    ELSE 'candidate'::public.user_role
  END;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    role,
    company_name,
    avatar_url
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, NEW.raw_user_meta_data ->> 'email', ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''),
    v_role,
    CASE
      WHEN v_role = 'recruiter'::public.user_role
        THEN NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'company_name', '')), '')
      ELSE NULL
    END,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4.3 jobs (recruiter-owned job descriptions & scoring weights)
CREATE TABLE IF NOT EXISTS public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recruiter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  must_have_skills text[] NOT NULL DEFAULT '{}'::text[],
  nice_to_have_skills text[] NOT NULL DEFAULT '{}'::text[],
  min_experience_years numeric(4, 1) NOT NULL DEFAULT 0 CHECK (min_experience_years >= 0),
  education_requirement text,
  weight_skills integer NOT NULL DEFAULT 40 CHECK (weight_skills BETWEEN 0 AND 100),
  weight_experience integer NOT NULL DEFAULT 30 CHECK (weight_experience BETWEEN 0 AND 100),
  weight_projects integer NOT NULL DEFAULT 20 CHECK (weight_projects BETWEEN 0 AND 100),
  weight_education integer NOT NULL DEFAULT 10 CHECK (weight_education BETWEEN 0 AND 100),
  auto_shortlist_cutoff numeric(5, 2) NOT NULL DEFAULT 75 CHECK (auto_shortlist_cutoff BETWEEN 0 AND 100),
  jd_embedding vector(768),
  status public.job_status NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT jobs_weights_sum_to_100 CHECK (
    weight_skills + weight_experience + weight_projects + weight_education = 100
  )
);

CREATE INDEX IF NOT EXISTS jobs_recruiter_id_idx ON public.jobs (recruiter_id);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON public.jobs (status);
CREATE INDEX IF NOT EXISTS jobs_created_at_idx ON public.jobs (created_at DESC);

DROP TRIGGER IF EXISTS trg_jobs_updated_at ON public.jobs;
CREATE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4.4 batch_uploads (tracks recruiter bulk resume upload batches)
CREATE TABLE IF NOT EXISTS public.batch_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  recruiter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_files integer NOT NULL DEFAULT 0 CHECK (total_files >= 0),
  processed_files integer NOT NULL DEFAULT 0 CHECK (processed_files >= 0),
  failed_files integer NOT NULL DEFAULT 0 CHECK (failed_files >= 0),
  status public.processing_status NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS batch_uploads_job_id_idx ON public.batch_uploads (job_id);
CREATE INDEX IF NOT EXISTS batch_uploads_recruiter_id_idx ON public.batch_uploads (recruiter_id);
CREATE INDEX IF NOT EXISTS batch_uploads_status_idx ON public.batch_uploads (status);

DROP TRIGGER IF EXISTS trg_batch_uploads_updated_at ON public.batch_uploads;
CREATE TRIGGER trg_batch_uploads_updated_at
  BEFORE UPDATE ON public.batch_uploads
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4.5 resumes (candidate single resumes & recruiter bulk uploads)
CREATE TABLE IF NOT EXISTS public.resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
  batch_id uuid REFERENCES public.batch_uploads(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes >= 0),
  file_hash_sha256 text,
  raw_text text,
  parsed_json jsonb,
  embedding vector(768),
  processing_status public.processing_status NOT NULL DEFAULT 'queued',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS resumes_job_id_file_hash_unique
  ON public.resumes (job_id, file_hash_sha256)
  WHERE job_id IS NOT NULL AND file_hash_sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS resumes_owner_id_idx ON public.resumes (owner_id);
CREATE INDEX IF NOT EXISTS resumes_job_id_idx ON public.resumes (job_id);
CREATE INDEX IF NOT EXISTS resumes_batch_id_idx ON public.resumes (batch_id);
CREATE INDEX IF NOT EXISTS resumes_processing_status_idx ON public.resumes (processing_status);
CREATE INDEX IF NOT EXISTS resumes_created_at_idx ON public.resumes (created_at DESC);

DROP TRIGGER IF EXISTS trg_resumes_updated_at ON public.resumes;
CREATE TRIGGER trg_resumes_updated_at
  BEFORE UPDATE ON public.resumes
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4.6 analysis_reports (ATS scores, skills diff, AI audit, pipeline stage)
CREATE TABLE IF NOT EXISTS public.analysis_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resume_id uuid NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
  job_id uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
  overall_ats_score numeric(5, 2) CHECK (overall_ats_score BETWEEN 0 AND 100),
  deterministic_score numeric(5, 2) CHECK (deterministic_score BETWEEN 0 AND 100),
  semantic_score numeric(5, 2) CHECK (semantic_score BETWEEN 0 AND 100),
  skills_score numeric(5, 2) CHECK (skills_score BETWEEN 0 AND 100),
  experience_score numeric(5, 2) CHECK (experience_score BETWEEN 0 AND 100),
  projects_score numeric(5, 2) CHECK (projects_score BETWEEN 0 AND 100),
  education_score numeric(5, 2) CHECK (education_score BETWEEN 0 AND 100),
  formatting_score numeric(5, 2) CHECK (formatting_score BETWEEN 0 AND 100),
  matched_skills text[] NOT NULL DEFAULT '{}'::text[],
  missing_skills text[] NOT NULL DEFAULT '{}'::text[],
  strengths text[] NOT NULL DEFAULT '{}'::text[],
  red_flags text[] NOT NULL DEFAULT '{}'::text[],
  ai_summary text,
  bullet_rewrites jsonb NOT NULL DEFAULT '[]'::jsonb,
  interview_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  stage public.pipeline_stage NOT NULL DEFAULT 'new',
  recruiter_notes text,
  is_auto_shortlisted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS analysis_reports_resume_id_idx
  ON public.analysis_reports (resume_id);
CREATE INDEX IF NOT EXISTS analysis_reports_job_id_idx
  ON public.analysis_reports (job_id);
CREATE INDEX IF NOT EXISTS analysis_reports_job_score_idx
  ON public.analysis_reports (job_id, overall_ats_score DESC);
CREATE INDEX IF NOT EXISTS analysis_reports_stage_idx
  ON public.analysis_reports (stage);
CREATE INDEX IF NOT EXISTS analysis_reports_created_at_idx
  ON public.analysis_reports (created_at DESC);

DROP TRIGGER IF EXISTS trg_analysis_reports_updated_at ON public.analysis_reports;
CREATE TRIGGER trg_analysis_reports_updated_at
  BEFORE UPDATE ON public.analysis_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4.7 pipeline_events (audit trail of stage transitions & notes)
CREATE TABLE IF NOT EXISTS public.pipeline_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_report_id uuid NOT NULL REFERENCES public.analysis_reports(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_stage public.pipeline_stage,
  to_stage public.pipeline_stage NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS pipeline_events_report_id_idx
  ON public.pipeline_events (analysis_report_id, created_at DESC);
CREATE INDEX IF NOT EXISTS pipeline_events_actor_id_idx
  ON public.pipeline_events (actor_id);

DROP TRIGGER IF EXISTS trg_pipeline_events_updated_at ON public.pipeline_events;
CREATE TRIGGER trg_pipeline_events_updated_at
  BEFORE UPDATE ON public.pipeline_events
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Vector Indexes (HNSW Cosine Similarity for pgvector 768-d embeddings)
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS resumes_embedding_hnsw_idx
  ON public.resumes USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS jobs_jd_embedding_hnsw_idx
  ON public.jobs USING hnsw (jd_embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 6. RLS Helper Functions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_recruiter()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'recruiter'::public.user_role
  );
$$;

REVOKE ALL ON FUNCTION public.is_recruiter() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_recruiter() TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. Row-Level Security (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_events ENABLE ROW LEVEL SECURITY;

-- 7.1 profiles: users can read and update ONLY their own row; role cannot be escalated
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND role = 'candidate'::public.user_role
  );

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 7.2 jobs: only recruiters can CRUD their own jobs
DROP POLICY IF EXISTS jobs_select_own_recruiter ON public.jobs;
CREATE POLICY jobs_select_own_recruiter
  ON public.jobs
  FOR SELECT
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

DROP POLICY IF EXISTS jobs_insert_own_recruiter ON public.jobs;
CREATE POLICY jobs_insert_own_recruiter
  ON public.jobs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

DROP POLICY IF EXISTS jobs_update_own_recruiter ON public.jobs;
CREATE POLICY jobs_update_own_recruiter
  ON public.jobs
  FOR UPDATE
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  )
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

DROP POLICY IF EXISTS jobs_delete_own_recruiter ON public.jobs;
CREATE POLICY jobs_delete_own_recruiter
  ON public.jobs
  FOR DELETE
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

-- 7.3 batch_uploads: only recruiters can CRUD batches for their own jobs
DROP POLICY IF EXISTS batch_uploads_select_own_recruiter ON public.batch_uploads;
CREATE POLICY batch_uploads_select_own_recruiter
  ON public.batch_uploads
  FOR SELECT
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

DROP POLICY IF EXISTS batch_uploads_insert_own_recruiter ON public.batch_uploads;
CREATE POLICY batch_uploads_insert_own_recruiter
  ON public.batch_uploads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
    AND EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = batch_uploads.job_id
        AND j.recruiter_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS batch_uploads_update_own_recruiter ON public.batch_uploads;
CREATE POLICY batch_uploads_update_own_recruiter
  ON public.batch_uploads
  FOR UPDATE
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  )
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
    AND EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = batch_uploads.job_id
        AND j.recruiter_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS batch_uploads_delete_own_recruiter ON public.batch_uploads;
CREATE POLICY batch_uploads_delete_own_recruiter
  ON public.batch_uploads
  FOR DELETE
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_recruiter()
  );

-- 7.4 resumes: owner OR owner of the linked job
DROP POLICY IF EXISTS resumes_select_authorized ON public.resumes;
CREATE POLICY resumes_select_authorized
  ON public.resumes
  FOR SELECT
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = resumes.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS resumes_insert_authorized ON public.resumes;
CREATE POLICY resumes_insert_authorized
  ON public.resumes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND (
      job_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = resumes.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
    AND (
      batch_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.batch_uploads b
        WHERE b.id = resumes.batch_id
          AND b.recruiter_id = auth.uid()
          AND (resumes.job_id IS NULL OR b.job_id = resumes.job_id)
      )
    )
  );

DROP POLICY IF EXISTS resumes_update_authorized ON public.resumes;
CREATE POLICY resumes_update_authorized
  ON public.resumes
  FOR UPDATE
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = resumes.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    (
      owner_id = auth.uid()
      AND (
        job_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = resumes.job_id
            AND j.recruiter_id = auth.uid()
        )
      )
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = resumes.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS resumes_delete_authorized ON public.resumes;
CREATE POLICY resumes_delete_authorized
  ON public.resumes
  FOR DELETE
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = resumes.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  );

-- 7.5 analysis_reports: owner of linked resume OR owner of linked job
DROP POLICY IF EXISTS analysis_reports_select_authorized ON public.analysis_reports;
CREATE POLICY analysis_reports_select_authorized
  ON public.analysis_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.resumes r
      WHERE r.id = analysis_reports.resume_id
        AND r.owner_id = auth.uid()
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = analysis_reports.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS analysis_reports_insert_authorized ON public.analysis_reports;
CREATE POLICY analysis_reports_insert_authorized
  ON public.analysis_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.resumes r
      WHERE r.id = analysis_reports.resume_id
        AND r.owner_id = auth.uid()
        AND (
          analysis_reports.job_id IS NULL
          OR r.job_id = analysis_reports.job_id
        )
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = analysis_reports.job_id
          AND j.recruiter_id = auth.uid()
      )
      AND EXISTS (
        SELECT 1 FROM public.resumes r
        WHERE r.id = analysis_reports.resume_id
          AND r.job_id = analysis_reports.job_id
      )
    )
  );

DROP POLICY IF EXISTS analysis_reports_update_authorized ON public.analysis_reports;
CREATE POLICY analysis_reports_update_authorized
  ON public.analysis_reports
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.resumes r
      WHERE r.id = analysis_reports.resume_id
        AND r.owner_id = auth.uid()
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = analysis_reports.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.resumes r
      WHERE r.id = analysis_reports.resume_id
        AND r.owner_id = auth.uid()
        AND (
          analysis_reports.job_id IS NULL
          OR r.job_id = analysis_reports.job_id
        )
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = analysis_reports.job_id
          AND j.recruiter_id = auth.uid()
      )
      AND EXISTS (
        SELECT 1 FROM public.resumes r
        WHERE r.id = analysis_reports.resume_id
          AND r.job_id = analysis_reports.job_id
      )
    )
  );

DROP POLICY IF EXISTS analysis_reports_delete_authorized ON public.analysis_reports;
CREATE POLICY analysis_reports_delete_authorized
  ON public.analysis_reports
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.resumes r
      WHERE r.id = analysis_reports.resume_id
        AND r.owner_id = auth.uid()
    )
    OR (
      job_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = analysis_reports.job_id
          AND j.recruiter_id = auth.uid()
      )
    )
  );

-- 7.6 pipeline_events: accessible only by owner of linked resume or linked job
DROP POLICY IF EXISTS pipeline_events_select_authorized ON public.pipeline_events;
CREATE POLICY pipeline_events_select_authorized
  ON public.pipeline_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.analysis_reports ar
      JOIN public.resumes r ON r.id = ar.resume_id
      LEFT JOIN public.jobs j ON j.id = ar.job_id
      WHERE ar.id = pipeline_events.analysis_report_id
        AND (
          r.owner_id = auth.uid()
          OR j.recruiter_id = auth.uid()
        )
    )
  );

DROP POLICY IF EXISTS pipeline_events_insert_authorized ON public.pipeline_events;
CREATE POLICY pipeline_events_insert_authorized
  ON public.pipeline_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.analysis_reports ar
      JOIN public.resumes r ON r.id = ar.resume_id
      LEFT JOIN public.jobs j ON j.id = ar.job_id
      WHERE ar.id = pipeline_events.analysis_report_id
        AND (
          r.owner_id = auth.uid()
          OR j.recruiter_id = auth.uid()
        )
    )
  );

DROP POLICY IF EXISTS pipeline_events_update_authorized ON public.pipeline_events;
CREATE POLICY pipeline_events_update_authorized
  ON public.pipeline_events
  FOR UPDATE
  TO authenticated
  USING (
    actor_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.analysis_reports ar
      JOIN public.resumes r ON r.id = ar.resume_id
      LEFT JOIN public.jobs j ON j.id = ar.job_id
      WHERE ar.id = pipeline_events.analysis_report_id
        AND (
          r.owner_id = auth.uid()
          OR j.recruiter_id = auth.uid()
        )
    )
  )
  WITH CHECK (
    actor_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.analysis_reports ar
      JOIN public.resumes r ON r.id = ar.resume_id
      LEFT JOIN public.jobs j ON j.id = ar.job_id
      WHERE ar.id = pipeline_events.analysis_report_id
        AND (
          r.owner_id = auth.uid()
          OR j.recruiter_id = auth.uid()
        )
    )
  );

DROP POLICY IF EXISTS pipeline_events_delete_authorized ON public.pipeline_events;
CREATE POLICY pipeline_events_delete_authorized
  ON public.pipeline_events
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.analysis_reports ar
      JOIN public.resumes r ON r.id = ar.resume_id
      LEFT JOIN public.jobs j ON j.id = ar.job_id
      WHERE ar.id = pipeline_events.analysis_report_id
        AND (
          r.owner_id = auth.uid()
          OR j.recruiter_id = auth.uid()
        )
    )
  );

-- -----------------------------------------------------------------------------
-- 8. Private Storage Bucket ('resumes') + Owner-Prefix RLS
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'resumes',
  'resumes',
  false,
  52428800, -- 50 MB max per object (Supabase Free Tier limit)
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS resumes_storage_select_own ON storage.objects;
CREATE POLICY resumes_storage_select_own
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_storage_insert_own ON storage.objects;
CREATE POLICY resumes_storage_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_storage_update_own ON storage.objects;
CREATE POLICY resumes_storage_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS resumes_storage_delete_own ON storage.objects;
CREATE POLICY resumes_storage_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
