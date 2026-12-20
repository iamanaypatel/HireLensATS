# HireLens ATS — AI Resume Analyzer & Bulk Recruitment Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-hirelensats.vercel.app-3730A3?style=for-the-badge)](https://hirelensats.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js_15-App_Router-000000?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_pgvector-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Google Gemini API](https://img.shields.io/badge/Google-Gemini_API-4285F4?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![Vercel Free Tier](https://img.shields.io/badge/Deploy-Vercel_Free_Tier-000000?style=for-the-badge&logo=vercel)](https://vercel.com/)

## Product Demo

[![HireLens ATS 40s Product Demo Preview](./docs/hirelens-ats-demo.gif)](https://hirelensats.vercel.app)

> **Full HD 1080p Promo Video (with audio):** [Watch / Download `hirelens-ats-promo-bgm.mp4`](./promo-video/out/hirelens-ats-promo-bgm.mp4) · [SFX-Only Cut (`hirelens-ats-promo-sfx-only.mp4`)](./promo-video/out/hirelens-ats-promo-sfx-only.mp4)
>
> *GitHub inline video tip:* Drag and drop `promo-video/out/hirelens-ats-promo-bgm.mp4` directly into GitHub's README web editor to embed an inline `<video>` player.

**HireLens ATS** is a production-ready, dual-mode **AI Resume Analyzer and Bulk Recruitment (ATS Shortlisting) SaaS** engineered to deploy **100% free on Vercel Hobby + Supabase Free Tier + Google Gemini API** (zero separate Python/FastAPI server).

Whether you are a **job seeker** looking to optimize your resume with data-backed ATS audits and XYZ bullet rewrites, or a **recruiter** screening **50+ PDF/DOCX/ZIP resumes** against a Job Description, HireLens ATS turns unstructured resumes into ranked, explainable hiring decisions in seconds.

---

## Table of Contents

- [Product Demo](#product-demo)
- [Live Demo & Key Modes](#live-demo--key-modes)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Database Schema Overview](#database-schema-overview)
- [Environment Variables](#environment-variables)
- [Local Development Setup](#local-development-setup)
- [Deploying Free on Vercel](#deploying-free-on-vercel)
- [Security & Privacy](#security--privacy)
- [API Endpoints](#api-endpoints)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [License](#license)

---

## Live Demo & Key Modes

- **Live URL:** [https://hirelensats.vercel.app](https://hirelensats.vercel.app)
- **GitHub Repo:** [https://github.com/iamanaypatel/HireLensATS](https://github.com/iamanaypatel/HireLensATS)

HireLens ATS supports three seamless user modes:

1. **Guest Trial Mode (`/try`) — No Login Required:** Try **2 free resume scans** instantly in memory with zero sign-up friction and zero file storage.
2. **Candidate Mode (`/candidate/*`):** Full AI Resume Studio with deep ATS scoring, Recharts visual breakdowns, XYZ bullet-point rewriting, missing keyword placement, tailored interview prep, and printable PDF reports.
3. **Recruiter Mode (`/recruiter/*`):** Bulk 50+ resume screening engine with customizable scoring weights, `pgvector` semantic matching, auto-shortlisting (Top N / Cutoff), blind screening, side-by-side comparison, Kanban pipeline, CSV export, demo 50-candidate seeding, and email automation.

---

## Key Features

### Candidate AI Resume Studio
- **2 Free Guest Scans (No Login):** Signed `HttpOnly` cookie (`hl_guest_id`) + salted SHA-256 IP hash quota protection (`public.guest_scans` table), analyzing resumes strictly in memory (`<= 4 MB`) with graceful signed-cookie fallback before migration.
- **Deep ATS Audit Report:** Signature `ScoreLensGauge` (`0–100` with calibrated 5-axis sub-score ticks), Deterministic vs. Semantic breakdown, and Recharts Radar/Area visualizations across Skills, Experience, Projects, Education, and Formatting.
- **Target JD Matching:** Paste any Job Description to get exact matched vs. missing skills and contextual role fit analysis.
- **AI Bullet-Point Rewriter (XYZ Formula):** Transforms weak bullet points into high-impact `Accomplished X as measured by Y by doing Z` statements with strict anti-hallucination `[X%]` placeholders when metrics are missing.
- **Missing Keyword Placement Guide:** Actionable guidance on where and how to integrate relevant missing keywords honestly.
- **Tailored Interview Prep Studio:** Generates role-specific questions (`Project Deep-Dive`, `Technical Core`, `Gap Defense`, `Behavioral STAR`) with interviewer intent, suggested answer outlines, and local practice tracking.
- **Executive PDF Export:** Zero-bloat `@media print` styled A4 audit report (always prints crisp black-on-white regardless of active theme).

### Recruiter Bulk Recruitment Engine
- **Bulk 50+ Resume Upload (PDF / DOCX / ZIP):** Browser-side ZIP extraction via `jszip` with direct **Browser → Supabase Storage** uploads (bypassing Vercel's 4.5 MB request body limit).
- **Client-Driven Concurrent Queue:** Processes 1 resume per lightweight serverless call (3 parallel workers) to avoid Vercel timeouts while displaying a segmented live progress bar (`Queued → Parsing → Scoring → Done`).
- **SHA-256 Deduplication:** Automatically detects and skips duplicate resumes uploaded to the same job (enforced client-side and via unique DB index).
- **OCR Fallback for Scanned PDFs:** Extracts text layer via `unpdf` / `mammoth` and falls back to Gemini multimodal extraction for image-heavy or Canva-style PDFs.
- **Hybrid ATS Scoring Engine:**
  - **Deterministic Layer (40% default):** Normalized alias skill matching (`ReactJS` ↔ `React`, `JS` ↔ `JavaScript`), experience duration check, education match, and ATS readability/formatting audit.
  - **Semantic AI Layer (60% default):** `pgvector` cosine similarity (`gemini-embedding-001`, 768-dim) + Gemini rubric scoring (`gemini-4-hydrogen`) for project impact, strengths, red flags, and explainable summaries.
- **Customizable Scoring Weights & Instant Rescore:** Adjust `Skills`, `Experience`, `Projects`, and `Education` sliders (locked to 100%) and recalculate rankings instantly without re-running Gemini parsing.
- **Auto-Shortlisting (Top N / Cutoff):** Automatically shortlist the Top `N` candidates or everyone above a score cutoff (e.g., `Score >= 75`) with optional bulk rejection of remaining candidates.
- **Blind Screening Toggle:** One-click anonymization that hides candidate names, emails, phones, locations, college/university names, and PDF previews across the Table, Kanban, Drawer, Compare Modal, and CSV export.
- **Side-by-Side Comparison:** Compare 2–3 shortlisted candidates across every metric, skill matrix, strength, and red flag.
- **Kanban Hiring Pipeline:** Native HTML5 drag-and-drop across `New → Shortlisted → Interview → Offer → Rejected → Hired` with internal recruiter notes and a timestamped `pipeline_events` activity log.
- **AI Job Description (JD) Builder:** Generate structured JDs, must-have skills, nice-to-have skills, and recommended weights from just a job title.
- **50-Candidate Demo Seeder:** One-click synthetic candidate generator (`POST`/`DELETE /api/recruiter/jobs/[id]/seed-demo`) to stress-test Leaderboard, Blind Mode, Compare, and Kanban without burning Gemini quota.
- **CSV Export & Candidate Emailing:** RFC-4180 CSV export + personalized email composer supporting **Resend API** (with zero-key **Copy / `mailto:` fallback**).

### Modern SaaS UI/UX
- Cohesive **Light & Dark Mode** powered by semantic *Optical Lens & Editorial Hiring Dossier* tokens (`#3730A3` / `#818CF8` Cobalt accent), `next-themes` (`defaultTheme="light"`, `enableSystem={false}`), and Tailwind v4 `@custom-variant dark`.
- Self-hosted Google Fonts variable `.woff2` pairing via `next/font/local` (immune to build-time Google Fonts CDN flakes): **Inter** (UI & tables), **Plus Jakarta Sans** (display headings), and **JetBrains Mono** with `tabular-nums` (ATS scores & ranks).
- Quick-jump **Command Palette (`⌘K` / `Ctrl+K`)**, responsive collapsible sidebar, route shimmer loading skeletons (`loading.tsx`), and stacked toast notifications (`sonner`).

---

## System Architecture

```mermaid
flowchart LR
    U["Browser (Candidate / Recruiter / Guest)"] -->|"Direct PDF/DOCX/ZIP Upload (bypasses 4.5MB limit)"| ST["Supabase Private Storage (resumes bucket)"]
    U -->|"3-Worker Concurrent Queue (1 resume/req)"| API["Next.js 15 App Router API Routes (Vercel Serverless)"]
    U -->|"Guest /try (<= 4MB in-memory)"| API
    API -->|"Extract Text / OCR Fallback"| P["unpdf / mammoth + Gemini Vision"]
    API -->|"Structured JSON + Rubric + Rewrite"| G["Google Gemini API (gemini-4-hydrogen)"]
    API -->|"768-dim Embeddings"| E["Gemini gemini-embedding-001"]
    API <-->|"RLS + pgvector HNSW Cosine Search"| DB["Supabase PostgreSQL + pgvector"]
    API -->|"Optional Transactional Email"| R["Resend API / mailto fallback"]
```

---

## Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Framework** | Next.js `15.5.31` (App Router, TypeScript `5`, React `19`) | Single full-stack deployable app for UI & API routes |
| **Styling & UI** | Tailwind CSS `v4`, Radix UI primitives, Lucide React, `framer-motion`, `next-themes`, `sonner` | Responsive Light/Dark SaaS interface |
| **Typography** | `Inter`, `Plus Jakarta Sans`, `JetBrains Mono` (self-hosted `.woff2` via `next/font/local`) | Zero-CLS typography & `tabular-nums` alignment |
| **Charts** | Recharts `v3` | Radar, Bar, Area, and Pipeline Funnel visualizations |
| **Database & Vector** | Supabase PostgreSQL + `pgvector` (HNSW cosine index) | Relational data, RLS policies & semantic cosine matching |
| **Auth & Storage** | Supabase Auth (`@supabase/ssr`) + Private Storage Bucket | Role-based auth (`candidate` / `recruiter`) & private PDFs |
| **Parsing & Validation** | `unpdf`, `mammoth`, `jszip`, `zod` `v4`, Web Crypto SHA-256 | Serverless PDF/DOCX extraction, client ZIP unpack & deduplication |
| **AI & Embeddings** | Google Gemini API (`@google/genai` `v3`) | `gemini-4-hydrogen` + `gemini-embedding-001` (768-dim) |
| **Email (Optional)** | Resend API (with `mailto:` / Copy fallback) | Shortlist, interview invite & rejection emails |
| **Hosting** | Vercel Hobby (Free Tier) | Global CDN & serverless API deployment |

---

## Project Structure

```text
Ai-resume-ats/
├── public/
│   ├── logo.png                                          # Full horizontal HireLens ATS logo
│   └── logo-mark.png                                     # Square optical lens icon mark
├── src/
│   ├── app/
│   │   ├── (marketing)/page.tsx                          # Landing page & interactive preview
│   │   ├── (auth)/
│   │   │   ├── layout.tsx                                # Dual-theme split-screen auth shell
│   │   │   ├── login/page.tsx                            # Login page
│   │   │   └── signup/page.tsx                           # Signup with Role Selection
│   │   ├── try/page.tsx                                  # 2 Free Guest Scans (no login)
│   │   ├── auth/callback/route.ts                        # Supabase Auth callback
│   │   ├── candidate/
│   │   │   ├── layout.tsx                                # Candidate shell & sidebar
│   │   │   ├── dashboard/{page,loading}.tsx              # Score trend & KPIs
│   │   │   ├── analyze/page.tsx                          # Single upload & JD matcher
│   │   │   └── reports/
│   │   │       ├── {page,loading}.tsx                    # Searchable reports history
│   │   │       └── [id]/{page,loading}.tsx               # AI Resume Studio + PDF print view
│   │   ├── recruiter/
│   │   │   ├── layout.tsx                                # Recruiter shell & sidebar
│   │   │   ├── dashboard/{page,loading}.tsx              # Hiring analytics & funnel
│   │   │   ├── jobs/{page,loading}.tsx                   # AI JD Builder & weight sliders
│   │   │   ├── upload/{page,loading}.tsx                 # Bulk 50+ upload & live queue
│   │   │   └── pipeline/{page,loading}.tsx               # Leaderboard, Blind mode, Compare & Kanban
│   │   ├── api/
│   │   │   ├── health/route.ts                           # Supabase, Gemini & email health check
│   │   │   ├── guest/
│   │   │   │   ├── quota/route.ts                        # GET remaining guest scans (0–2)
│   │   │   │   └── analyze/route.ts                      # POST in-memory guest resume audit
│   │   │   ├── resumes/
│   │   │   │   ├── parse/route.ts                        # POST parse 1 PDF/DOCX to JSON
│   │   │   │   ├── score/route.ts                        # POST hybrid ATS score + embedding
│   │   │   │   └── [id]/route.ts                         # GET inspect / DELETE resume & file
│   │   │   ├── reports/
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts                          # GET full report + joined metadata
│   │   │   │       ├── rewrite/route.ts                  # POST cached XYZ bullet rewrites
│   │   │   │       └── interview-prep/route.ts           # POST cached interview prep kit
│   │   │   ├── jobs/
│   │   │   │   ├── generate-jd/route.ts                  # POST AI JD & weights builder
│   │   │   │   └── [id]/
│   │   │   │       ├── embed/route.ts                    # POST 768-dim JD embedding
│   │   │   │       └── rescore/route.ts                  # POST instant weight recalculation
│   │   │   └── recruiter/
│   │   │       ├── email/send/route.ts                   # POST Resend or mailto: drafts
│   │   │       ├── jobs/[id]/
│   │   │       │   ├── candidates/route.ts               # GET ranked candidates & events
│   │   │       │   ├── bulk-shortlist/route.ts           # POST auto-shortlist cutoff / Top N
│   │   │       │   └── seed-demo/route.ts                # POST / DELETE 50 demo candidates
│   │   │       └── reports/
│   │   │           ├── bulk-stage/route.ts               # POST bulk stage transitions
│   │   │           └── [id]/
│   │   │               ├── stage/route.ts                # PATCH single stage + audit log
│   │   │               └── notes/route.ts                # PATCH internal recruiter notes
│   │   ├── fonts/
│   │   │   ├── Inter-Variable.woff2                      # Body & UI font (400–700)
│   │   │   ├── PlusJakartaSans-Variable.woff2            # Display heading font (500–800)
│   │   │   └── JetBrainsMono-Variable.woff2              # Numeric/score mono font (400–600)
│   │   ├── icon.png                                      # Browser favicon (256×256)
│   │   ├── apple-icon.png                                # Apple touch icon (180×180)
│   │   ├── error.tsx                                     # Global error boundary
│   │   ├── not-found.tsx                                 # Styled 404 page
│   │   ├── globals.css                                   # Semantic theme tokens & print CSS
│   │   └── layout.tsx                                    # Fonts, ThemeProvider & Toaster
│   ├── components/
│   │   ├── auth/                                         # LoginForm, SignupForm
│   │   ├── candidate/                                    # SingleAnalyzeClient, CandidateReportsClient, ReportStudioClient, charts
│   │   ├── guest/                                        # GuestAnalyzerClient
│   │   ├── marketing/                                    # HeroProductPreview
│   │   ├── recruiter/                                    # BulkUploadClient, PipelineWorkspace, JobsManager, dialogs & charts
│   │   ├── resumes/                                      # ParsedResumeView, ResumeDetailSheet, ScoreBreakdownCard
│   │   ├── shared/                                       # AppLogo, Navbar, Sidebar, CommandPalette, ScoreLensGauge, StatCard, ThemeToggle, Providers, ConfirmDeleteDialog, EmptyState, RoleBadge
│   │   └── ui/                                           # Reusable Radix/Tailwind primitives
│   ├── lib/
│   │   ├── auth/get-current-profile.ts                   # Server role/profile loader
│   │   ├── env.ts                                        # Safe env var helpers
│   │   ├── parsing/{extract-text,gemini-parser}.ts       # PDF/DOCX extraction & Gemini OCR/JSON
│   │   ├── recruiter/{generate-jd,verify-recruiter}.ts   # AI JD builder & ownership guard
│   │   ├── scoring/{deterministic,embeddings,engine,semantic-rubric,skill-normalizer}.ts
│   │   ├── security/{guest-quota,rate-limit}.ts          # Signed guest quota & sliding-window limiter
│   │   ├── studio/{gemini-studio,guest-preview,load-authorized-report}.ts
│   │   ├── supabase/{admin,client,middleware,server}.ts  # Supabase SSR & service-role clients
│   │   ├── upload/{hash,queue,zip-extractor}.ts          # SHA-256 hash, ZIP unpack & 3-worker queue
│   │   └── utils.ts                                      # Shared class/URL/redirect helpers
│   ├── types/{database,guest,recruiter,resume,studio}.ts # Strict TS interfaces & Zod schemas
│   └── middleware.ts                                     # Session refresh & route protection
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql                        # Core schema, pgvector, RLS & storage bucket
│       └── 002_guest_scans.sql                           # Anonymous 2-scan quota tracking table
├── .env.example
├── next.config.ts                                        # Security headers & serverExternalPackages
├── postcss.config.mjs
├── eslint.config.mjs
├── tsconfig.json
└── package.json
```

---

## Database Schema Overview

- **`profiles`:** Linked to `auth.users(id)` via `handle_new_user()` trigger; stores `role` (`candidate` | `recruiter`), `full_name`, `company_name`, and `avatar_url`.
- **`jobs`:** Stores Job Description, `must_have_skills`, `nice_to_have_skills`, scoring weight sliders (checked to sum to `100`), `auto_shortlist_cutoff`, and `jd_embedding` (`vector(768)`).
- **`batch_uploads`:** Tracks 50+ bulk upload progress (`total_files`, `processed_files`, `failed_files`, `status`).
- **`resumes`:** File metadata, SHA-256 hash (unique per job for deduplication), `raw_text`, `parsed_json`, `embedding` (`vector(768)`), and `processing_status`.
- **`analysis_reports`:** Overall/sub-scores, matched/missing skills, strengths, red flags, AI summary, cached `bullet_rewrites`, cached `interview_questions`, `stage`, `recruiter_notes`, and `is_auto_shortlisted`.
- **`pipeline_events`:** Immutable audit trail of every candidate stage transition and sent email.
- **`guest_scans`:** Stores only irreversible SHA-256 hashed guest cookie tokens and salted hashed IPs (zero PII, zero public RLS policies) to enforce the 2-scan trial limit.

---

## Environment Variables

Create `.env.local` in the project root (copy from `.env.example`):

```env
# Supabase (Dashboard -> Project Settings -> API Keys)
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-secret-key>

# Google Gemini API (https://aistudio.google.com/apikey)
GEMINI_API_KEY=<your-gemini-api-key>

# Optional: Guest cookie signing secret (defaults to SUPABASE_SERVICE_ROLE_KEY if omitted)
GUEST_SESSION_SECRET=<random-32-char-secret>

# Optional: Resend Email Automation (falls back to mailto:/Copy if omitted)
RESEND_API_KEY=
EMAIL_FROM=onboarding@resend.dev

# Optional: Override default Gemini model IDs
# GEMINI_PARSER_MODEL=gemini-4-hydrogen
# GEMINI_SCORING_MODEL=gemini-4-hydrogen
# GEMINI_STUDIO_MODEL=gemini-4-hydrogen
# GEMINI_JD_MODEL=gemini-4-hydrogen
# GEMINI_EMBEDDING_MODEL=gemini-embedding-001
```

> **Security Note:** Never commit `.env.local` to GitHub. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `GUEST_SESSION_SECRET` with a `NEXT_PUBLIC_` prefix.

---

## Local Development Setup

### 1. Clone & Install
```bash
git clone https://github.com/iamanaypatel/HireLensATS.git
cd HireLensATS
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
# Fill in your Supabase and Gemini keys inside .env.local
```

### 3. Run Supabase Migrations
1. Create a free project on [Supabase](https://supabase.com/dashboard) (select a nearby region such as `ap-south-1` Mumbai).
2. Open **SQL Editor → New Query** and run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_guest_scans.sql`
3. Under **Authentication → URL Configuration → Redirect URLs**, add:
   ```text
   http://localhost:3000/auth/callback
   ```

### 4. Start Development Server
```bash
npm run dev
```
Open:
- App: [http://localhost:3000](http://localhost:3000)
- Guest Trial: [http://localhost:3000/try](http://localhost:3000/try)
- Health Check: [http://localhost:3000/api/health](http://localhost:3000/api/health)

### 5. Useful Scripts
```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm run build       # production Next.js build
npm run start       # serve production build locally
```

---

## Deploying Free on Vercel

### Option A: GitHub Integration (Recommended)
1. Push your repository to GitHub.
2. Import the repository on [Vercel](https://vercel.com/new).
3. Add all required Environment Variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and optional `GUEST_SESSION_SECRET` / `RESEND_API_KEY`) for **Production**.
4. Click **Deploy**.

### Option B: Vercel CLI
```bash
npx vercel
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
npx vercel env add SUPABASE_SERVICE_ROLE_KEY production
npx vercel env add GEMINI_API_KEY production
npx vercel --prod
```

### Post-Deploy Step (Important!)
In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to `https://hirelensats.vercel.app` (or your Vercel URL).
- Add `https://hirelensats.vercel.app/auth/callback` to **Redirect URLs**.

Verify everything is green:
```bash
curl -s https://hirelensats.vercel.app/api/health
```
Expected response shape:
```json
{
  "status": "ok",
  "supabase": "connected",
  "gemini_configured": true,
  "email_provider": "mailto_fallback",
  "timestamp": "2026-12-20T17:41:26.327Z"
}
```

---

## Security & Privacy

- **Row-Level Security (RLS):** Strictly enabled on every Supabase table; candidates only access their own resumes/reports, and recruiters only access their own jobs/candidates. `guest_scans` has zero public policies.
- **Private Storage Bucket:** Uploaded PDFs/DOCX live in a private `resumes` bucket accessed via short-lived signed URLs.
- **Prompt-Injection Defense:** Untrusted resume/JD text is wrapped inside `<untrusted_resume_text>` delimiters with strict LLM instructions to ignore embedded commands or score manipulation text.
- **Guest Privacy:** Free trial scans (`/try`) analyze files strictly in memory (`<= 4 MB`), never persist raw resumes or PII, and store only salted SHA-256 hashes when `002_guest_scans.sql` is applied.
- **Rate Limiting & Security Headers:** Per-user / per-IP sliding-window limits on AI & guest routes plus `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- **One-Click Deletion:** Users and recruiters can permanently purge resume binaries and cascaded DB records at any time via `DELETE /api/resumes/[id]`.

---

## API Endpoints

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status, supabase, gemini_configured, email_provider, timestamp }` |
| `GET` | `/api/guest/quota` | Public | Remaining free guest scans (`0–2`) & sets signed `hl_guest_id` cookie |
| `POST` | `/api/guest/analyze` | Public | In-memory guest resume parse, hybrid ATS audit & 1–2 rewrite teasers |
| `POST` | `/api/resumes/parse` | Auth | Parse 1 uploaded PDF/DOCX into structured JSON |
| `POST` | `/api/resumes/score` | Auth | Hybrid ATS scoring + `pgvector` embedding match |
| `GET` / `DELETE` | `/api/resumes/[id]` | Auth | Fetch parsed resume & signed URL / permanently delete file & data |
| `GET` | `/api/reports/[id]` | Auth | Fetch full analysis report & joined metadata |
| `POST` | `/api/reports/[id]/rewrite` | Candidate | Generate cached XYZ bullet rewrites & keyword guide (`?force=true` to refresh) |
| `POST` | `/api/reports/[id]/interview-prep` | Candidate | Generate cached tailored interview questions (`?force=true` to refresh) |
| `POST` | `/api/jobs/generate-jd` | Recruiter | AI Job Description & recommended weights builder |
| `POST` | `/api/jobs/[id]/embed` | Recruiter | Generate & store 768-dim JD embedding |
| `POST` | `/api/jobs/[id]/rescore` | Recruiter | Instant weight/cutoff recalculation (no AI cost) |
| `GET` | `/api/recruiter/jobs/[id]/candidates` | Recruiter | Ranked candidates & pipeline activity |
| `POST` | `/api/recruiter/jobs/[id]/bulk-shortlist` | Recruiter | Auto-shortlist by `cutoff` or `top_n` |
| `POST` / `DELETE` | `/api/recruiter/jobs/[id]/seed-demo` | Recruiter | Seed or clear 50 realistic synthetic scored candidates |
| `PATCH` | `/api/recruiter/reports/[id]/stage` | Recruiter | Update candidate pipeline stage + audit log |
| `POST` | `/api/recruiter/reports/bulk-stage` | Recruiter | Bulk update selected candidate stages |
| `PATCH` | `/api/recruiter/reports/[id]/notes` | Recruiter | Save internal recruiter notes |
| `POST` | `/api/recruiter/email/send` | Recruiter | Send emails via Resend or return `mailto:` / Copy drafts |

---

## Troubleshooting

- **`/api/health` shows `supabase: "error"` or `gemini_configured: false`:** Add all 4 required env vars in **Vercel → Settings → Environment Variables**, then redeploy (`npx vercel --prod`).
- **Auth redirect sends users back to `localhost`:** Update **Site URL** and **Redirect URLs** in Supabase **Authentication → URL Configuration**.
- **Guest quota resets when clearing cookies:** Run `supabase/migrations/002_guest_scans.sql` in Supabase **SQL Editor** so salted IP-hash tracking is enabled alongside the signed `HttpOnly` cookie fallback.
- **Duplicate resume skipped during bulk upload:** Expected behavior — HireLens deduplicates identical files per job using SHA-256 hashing.
- **Half-dark / half-light UI glitch:** Ensure `@custom-variant dark (&:where(.dark, .dark *));` is declared at the top of `src/app/globals.css` (Tailwind v4) and `<html suppressHydrationWarning>` is set in `src/app/layout.tsx`.
- **Google Fonts build error on Vercel (`loader.js:122`):** Already resolved in this repo by self-hosting `Inter`, `Plus Jakarta Sans`, and `JetBrains Mono` variable `.woff2` files in `src/app/fonts/` via `next/font/local`.

---

## Roadmap

- Multi-language resume parsing (Hindi / regional language support)
- Custom company interview rubric templates
- Team seats & shared hiring workspaces (RBAC)
- Calendar link scheduling integration for Interview stage
- Automated retention auto-delete policies (30 / 60 / 90 days)

---

## License

MIT License — feel free to use, customize, and deploy for personal or commercial recruitment workflows.
