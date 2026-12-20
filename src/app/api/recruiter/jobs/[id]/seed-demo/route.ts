import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsJob,
} from "@/lib/recruiter/verify-recruiter";
import type { Json, PipelineStage } from "@/types/database";

export const runtime = "nodejs";
export const maxDuration = 60;

const UuidSchema = z.string().uuid("Invalid job ID.");

const FIRST_NAMES = [
  "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Neha", "Kabir", "Meera",
  "Arjun", "Isha", "Siddharth", "Kavya", "Dev", "Riya", "Aditya", "Tanvi",
  "Maya", "Liam", "Noah", "Emma", "Sophia", "Lucas", "Olivia", "Ethan",
  "Zara", "Omar", "Elena", "Marcus", "Chloe", "Daniel", "Hannah", "Samir",
  "Kiran", "Diya", "Nikhil", "Sneha", "Raj", "Tara", "Yash", "Sanya",
  "Leo", "Aria", "Miles", "Nadia", "Kunal", "Pooja", "Harsh", "Aditi",
  "Clara", "Felix",
];

const LAST_NAMES = [
  "Sharma", "Patel", "Verma", "Nair", "Iyer", "Kapoor", "Mehta", "Desai",
  "Reddy", "Gupta", "Joshi", "Rao", "Singh", "Malhotra", "Kulkarni", "Bose",
  "Chen", "Kim", "Nguyen", "Garcia", "Miller", "Davis", "Wilson", "Lopez",
  "Khan", "Ali", "Brown", "Taylor", "Anderson", "Thomas", "Moore", "Jackson",
  "Martin", "Lee", "Perez", "White", "Harris", "Clark", "Lewis", "Walker",
  "Hall", "Allen", "Young", "King", "Wright", "Scott", "Torres", "Hill",
  "Green", "Adams",
];

const SKILL_POOL = [
  "TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "Python",
  "Docker", "AWS", "GraphQL", "Tailwind CSS", "Redis", "Kubernetes",
  "CI/CD", "FastAPI", "SQL", "Git", "REST API", "Jest", "Terraform", "Prisma",
];

const UNIVERSITIES = [
  "IIT Bombay", "BITS Pilani", "NIT Surathkal", "Delhi Technological University",
  "University of Waterloo", "Georgia Tech", "UC San Diego", "UT Austin",
  "University of Toronto", "VIT Vellore",
];

const COMPANIES = [
  "Acme Cloud", "FinPulse Labs", "DataStream Inc", "NovaCommerce",
  "Vertex Systems", "PixelForge", "BrightPay", "CloudGrid", "Orbit AI", "StackFlow",
];

const CITIES = [
  "Bengaluru, India", "Mumbai, India", "Hyderabad, India", "Pune, India",
  "San Francisco, CA", "Toronto, Canada", "Remote", "Austin, TX",
];

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 9999.13) * 10000;
  return x - Math.floor(x);
}

/**
 * Inserts 50 realistic synthetic scored candidates (scores 38–96)
 * into a recruiter-owned job using zero Gemini quota.
 * All demo rows carry `file_path` starting with `demo/<jobId>/` so DELETE
 * only ever clears demo rows and never touches real resumes.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { confirm?: boolean } | null;
  if (!body?.confirm) {
    return NextResponse.json(
      { error: "Explicit confirmation ({ confirm: true }) is required to seed demo candidates." },
      { status: 400 }
    );
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const owns = await verifyRecruiterOwnsJob(auth.supabase, auth.userId, parsedId.data);
  if (!owns.ok) {
    return NextResponse.json({ error: owns.error }, { status: owns.status });
  }

  const { data: job } = await auth.supabase
    .from("jobs")
    .select("id, must_have_skills, auto_shortlist_cutoff")
    .eq("id", owns.jobId)
    .single();

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  // Prevent duplicate seeding if demo rows already exist for this job.
  const { count: existingDemoCount } = await auth.supabase
    .from("resumes")
    .select("id", { head: true, count: "exact" })
    .eq("job_id", job.id)
    .like("file_path", `demo/${job.id}/%`);

  if ((existingDemoCount ?? 0) > 0) {
    return NextResponse.json(
      {
        error: `This job already has ${existingDemoCount} demo candidates. Clear demo candidates first to re-seed.`,
      },
      { status: 409 }
    );
  }

  const targetSkills =
    job.must_have_skills.length > 0 ? job.must_have_skills : SKILL_POOL.slice(0, 8);
  const cutoff = Number(job.auto_shortlist_cutoff ?? 75);

  const resumeInserts = [];
  const scoreMeta: Array<{
    overall: number;
    det: number;
    sem: number;
    skills: number;
    exp: number;
    proj: number;
    edu: number;
    fmt: number;
    matched: string[];
    missing: string[];
    strengths: string[];
    redFlags: string[];
    summary: string;
    stage: PipelineStage;
    autoShortlisted: boolean;
  }> = [];

  for (let i = 0; i < 50; i += 1) {
    const r = deterministicRand(i + 7);
    const first = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const last = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length]!;
    const fullName = `${first} ${last}`;
    const email = `${first.toLowerCase()}.${last.toLowerCase()}.${i + 1}@demo-candidate.local`;
    const company = COMPANIES[(i * 3) % COMPANIES.length]!;
    const university = UNIVERSITIES[i % UNIVERSITIES.length]!;
    const city = CITIES[i % CITIES.length]!;

    // Spread scores evenly across 38–96 range
    const overall = Math.round((38 + (i / 49) * 58 + (r - 0.5) * 4) * 10) / 10;
    const clampedOverall = Math.max(38, Math.min(96, overall));
    const det = Math.max(30, Math.min(98, Math.round((clampedOverall + (r - 0.5) * 10) * 10) / 10));
    const sem = Math.max(32, Math.min(98, Math.round((clampedOverall - (r - 0.5) * 8) * 10) / 10));
    const skills = Math.max(25, Math.min(100, Math.round(clampedOverall + (r - 0.3) * 12)));
    const exp = Math.max(30, Math.min(100, Math.round(clampedOverall + (r - 0.6) * 14)));
    const proj = Math.max(35, Math.min(100, Math.round(clampedOverall + (r - 0.4) * 12)));
    const edu = Math.round(62 + r * 36);
    const fmt = Math.round(74 + r * 24);

    const matchCount = Math.max(
      1,
      Math.min(targetSkills.length, Math.round((clampedOverall / 100) * targetSkills.length))
    );
    const matched = targetSkills.slice(0, matchCount);
    const missing = targetSkills.slice(matchCount);
    const expYears = Math.round((0.5 + (clampedOverall / 100) * 7.5 + r) * 2) / 2;

    const autoShortlisted = clampedOverall >= cutoff;
    let stage: PipelineStage = autoShortlisted ? "shortlisted" : "new";
    if (i === 48) stage = "offer";
    else if (i === 47 || i === 45) stage = "interview";
    else if (i === 49) stage = "hired";
    else if (i < 5) stage = "rejected";

    const parsedJson = {
      full_name: fullName,
      email,
      phone: `+1-555-01${String(i).padStart(2, "0")}`,
      location: city,
      links: {
        linkedin: `https://linkedin.com/in/${first.toLowerCase()}-${last.toLowerCase()}-${i}`,
        github: `https://github.com/${first.toLowerCase()}${i}`,
        portfolio: null,
      },
      summary: `${expYears}-year software engineer specializing in ${matched.slice(0, 3).join(", ")}. (Demo seeded profile)`,
      total_experience_years: expYears,
      hard_skills: Array.from(new Set([...matched, SKILL_POOL[i % SKILL_POOL.length]!])),
      soft_skills: ["Ownership", "Cross-functional Collaboration", "Communication"],
      experience: [
        {
          company,
          role: expYears >= 4 ? "Senior Software Engineer" : "Software Engineer",
          start_date: "2022-01",
          end_date: "Present",
          duration_months: Math.max(12, Math.round(expYears * 12)),
          highlights: [
            `Built production services using ${matched.slice(0, 2).join(" and ")}.`,
            `Collaborated with product teams to improve API reliability and delivery velocity.`,
          ],
        },
      ],
      education: [
        {
          institution: university,
          degree: "B.Tech",
          field: "Computer Science",
          start_year: "2016",
          end_year: "2020",
          grade: "8.4 CGPA",
        },
      ],
      projects: [
        {
          title: `Cloud Workflow Platform ${i + 1}`,
          tech_stack: matched.slice(0, 3),
          description: "End-to-end scalable SaaS demo project built for stress-testing.",
          highlights: ["Designed modular API layer and automated CI checks."],
          url: null,
        },
      ],
      certifications: clampedOverall >= 80 ? ["AWS Certified Developer"] : [],
      languages: ["English"],
      parse_confidence: clampedOverall >= 70 ? "high" : "medium",
      extraction_method: "text_layer",
      formatting_warnings:
        clampedOverall < 55
          ? ["Demo warning: sparse quantified metrics on experience bullets."]
          : [],
    };

    resumeInserts.push({
      owner_id: auth.userId,
      job_id: job.id,
      batch_id: null,
      file_name: `${first}_${last}_Resume_DEMO.pdf`,
      file_path: `demo/${job.id}/${String(i + 1).padStart(2, "0")}_${first}_${last}.pdf`,
      file_size_bytes: 185000 + i * 1200,
      file_hash_sha256: `demo-seed-${job.id.slice(0, 8)}-${String(i + 1).padStart(3, "0")}`,
      raw_text: `[DEMO DATA] ${fullName} — ${expYears} yrs experience with ${matched.join(", ")}.`,
      parsed_json: parsedJson as unknown as Json,
      processing_status: "completed" as const,
      error_message: null,
    });

    scoreMeta.push({
      overall: clampedOverall,
      det,
      sem,
      skills,
      exp,
      proj,
      edu,
      fmt,
      matched,
      missing,
      strengths: [
        `Hands-on overlap with ${matched.slice(0, 2).join(" & ")}.`,
        `${expYears} years of relevant engineering progression.`,
        clampedOverall >= 75
          ? "Consistent project execution aligned with target stack."
          : "Clear foundational structure with room for deeper specialization.",
      ],
      redFlags:
        missing.length > 0
          ? [`Missing required skills: ${missing.slice(0, 3).join(", ")}.`]
          : [],
      summary: `${fullName} scored ${clampedOverall}/100 (Demo seed profile) with ${matchCount}/${targetSkills.length} target skills matched and ${expYears} years of experience.`,
      stage,
      autoShortlisted,
    });
  }

  const { data: insertedResumes, error: resInsertErr } = await auth.supabase
    .from("resumes")
    .insert(resumeInserts)
    .select("id");

  if (resInsertErr || !insertedResumes || insertedResumes.length !== 50) {
    return NextResponse.json(
      { error: resInsertErr?.message ?? "Failed to insert demo resumes." },
      { status: 500 }
    );
  }

  const reportInserts = insertedResumes.map((resRow, idx) => {
    const m = scoreMeta[idx]!;
    return {
      resume_id: resRow.id,
      job_id: job.id,
      overall_ats_score: m.overall,
      deterministic_score: m.det,
      semantic_score: m.sem,
      skills_score: m.skills,
      experience_score: m.exp,
      projects_score: m.proj,
      education_score: m.edu,
      formatting_score: m.fmt,
      matched_skills: m.matched,
      missing_skills: m.missing,
      strengths: m.strengths,
      red_flags: m.redFlags,
      ai_summary: m.summary,
      stage: m.stage,
      is_auto_shortlisted: m.autoShortlisted,
    };
  });

  const { error: repInsertErr } = await auth.supabase
    .from("analysis_reports")
    .insert(reportInserts);

  if (repInsertErr) {
    // Roll back demo resumes if report insert fails.
    await auth.supabase
      .from("resumes")
      .delete()
      .eq("job_id", job.id)
      .like("file_path", `demo/${job.id}/%`);
    return NextResponse.json(
      { error: repInsertErr.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ seeded: 50, jobId: job.id }, { status: 201 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const owns = await verifyRecruiterOwnsJob(auth.supabase, auth.userId, parsedId.data);
  if (!owns.ok) {
    return NextResponse.json({ error: owns.error }, { status: owns.status });
  }

  const { data: deletedRows, error: delErr } = await auth.supabase
    .from("resumes")
    .delete()
    .eq("job_id", owns.jobId)
    .like("file_path", `demo/${owns.jobId}/%`)
    .select("id");

  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  return NextResponse.json(
    { cleared: deletedRows?.length ?? 0 },
    { status: 200 }
  );
}
