import { NextResponse } from "next/server";
import { z } from "zod";
import { isResendConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  requireRecruiterApi,
  verifyRecruiterOwnsReport,
} from "@/lib/recruiter/verify-recruiter";
import {
  RATE_LIMITS,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { ParsedResumeSchema } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 60;

const EmailSendSchema = z.object({
  report_ids: z.array(z.string().uuid()).min(1).max(100),
  template: z.enum(["shortlisted", "interview_invite", "rejected", "custom"]),
  subject: z.string().trim().min(1, "Subject is required.").max(200),
  body: z.string().trim().min(1, "Message body is required.").max(8000),
  interview_date_or_link: z.string().trim().max(500).optional(),
});

function interpolateTemplate(
  template: string,
  vars: {
    candidate_name: string;
    job_title: string;
    company_name: string;
    interview_link: string;
  }
): string {
  return template
    .replace(/\{\{\s*candidate_name\s*\}\}/g, vars.candidate_name)
    .replace(/\{\{\s*job_title\s*\}\}/g, vars.job_title)
    .replace(/\{\{\s*company_name\s*\}\}/g, vars.company_name)
    .replace(/\{\{\s*interview_link\s*\}\}/g, vars.interview_link);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const auth = await requireRecruiterApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = checkRateLimit("recruiter_email", auth.userId, RATE_LIMITS.emailPerMinute);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "candidate email dispatch");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = EmailSendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid email payload." },
      { status: 400 }
    );
  }

  const { report_ids, template, subject, body: messageBody, interview_date_or_link } =
    parsed.data;
  const uniqueIds = Array.from(new Set(report_ids));

  // Verify ownership of every report_id before reading or sending anything.
  const ownedReports = [];
  for (const id of uniqueIds) {
    const check = await verifyRecruiterOwnsReport(auth.supabase, auth.userId, id);
    if (!check.ok) {
      return NextResponse.json(
        { error: check.error },
        { status: check.status }
      );
    }
    ownedReports.push(check.report);
  }

  // Fetch recruiter company name + full report/resume/job details.
  const [{ data: recruiterProfile }, { data: fullReports }] = await Promise.all([
    auth.supabase
      .from("profiles")
      .select("company_name, full_name")
      .eq("id", auth.userId)
      .maybeSingle(),
    auth.supabase
      .from("analysis_reports")
      .select("id, resume_id, job_id, stage")
      .in(
        "id",
        ownedReports.map((r) => r.id)
      ),
  ]);

  const reportRows = fullReports ?? [];
  const resumeIds = Array.from(new Set(reportRows.map((r) => r.resume_id)));
  const jobIds = Array.from(
    new Set(
      reportRows.map((r) => r.job_id).filter((id): id is string => Boolean(id))
    )
  );

  const [resumesRes, jobsRes] = await Promise.all([
    auth.supabase
      .from("resumes")
      .select("id, file_name, parsed_json")
      .in("id", resumeIds),
    jobIds.length > 0
      ? auth.supabase.from("jobs").select("id, title").in("id", jobIds)
      : Promise.resolve({ data: [] as Array<{ id: string; title: string }> }),
  ]);

  const resumeMap = new Map(
    (resumesRes.data ?? []).map((r) => [r.id, r])
  );
  const jobMap = new Map(
    (jobsRes.data ?? []).map((j) => [j.id, j.title])
  );

  const companyName =
    recruiterProfile?.company_name?.trim() || "Our Hiring Team";

  const drafts = reportRows.map((rep) => {
    const resume = resumeMap.get(rep.resume_id);
    const parsedCheck = ParsedResumeSchema.safeParse(resume?.parsed_json);
    const parsedResume = parsedCheck.success ? parsedCheck.data : null;

    const candidateName =
      parsedResume?.full_name?.trim() ||
      resume?.file_name.replace(/\.(pdf|docx)$/i, "") ||
      "Candidate";
    const toEmail = isValidEmail(parsedResume?.email)
      ? parsedResume.email.trim()
      : null;
    const jobTitle =
      (rep.job_id ? jobMap.get(rep.job_id) : null) ?? "the role";

    const vars = {
      candidate_name: candidateName,
      job_title: jobTitle,
      company_name: companyName,
      interview_link: interview_date_or_link || "To be shared shortly",
    };

    const renderedSubject = interpolateTemplate(subject, vars);
    const renderedBody = interpolateTemplate(messageBody, vars);
    const mailtoUrl = toEmail
      ? `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(
          renderedSubject
        )}&body=${encodeURIComponent(renderedBody)}`
      : null;

    return {
      report_id: rep.id,
      stage: rep.stage,
      candidate_name: candidateName,
      to_email: toEmail,
      subject: renderedSubject,
      body: renderedBody,
      mailto_url: mailtoUrl,
    };
  });

  // Zero-cost fallback mode when RESEND_API_KEY is not configured.
  if (!isResendConfigured()) {
    return NextResponse.json(
      {
        mode: "preview_only",
        message:
          "RESEND_API_KEY is not configured. Use one-click Copy or mailto: links below to send emails free of charge.",
        drafts,
      },
      { status: 200 }
    );
  }

  const resendApiKey = process.env.RESEND_API_KEY!.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "onboarding@resend.dev";

  const sent: Array<{ report_id: string; to_email: string; message_id?: string }> = [];
  const failed: Array<{ report_id: string; to_email: string | null; reason: string }> = [];
  const eventsToInsert: Array<{
    analysis_report_id: string;
    actor_id: string;
    from_stage: typeof reportRows[number]["stage"];
    to_stage: typeof reportRows[number]["stage"];
    note: string;
  }> = [];

  for (const draft of drafts) {
    if (!draft.to_email) {
      failed.push({
        report_id: draft.report_id,
        to_email: null,
        reason: "No valid candidate email address found on resume.",
      });
      continue;
    }

    try {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [draft.to_email],
          subject: draft.subject,
          text: draft.body,
          html: `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;color:#0f172a;white-space:pre-line;">${escapeHtml(
            draft.body
          )}</div>`,
        }),
      });

      const resendJson = (await resendRes.json().catch(() => null)) as {
        id?: string;
        message?: string;
      } | null;

      if (!resendRes.ok) {
        failed.push({
          report_id: draft.report_id,
          to_email: draft.to_email,
          reason:
            resendJson?.message ||
            `Resend API returned HTTP ${resendRes.status}.`,
        });
        continue;
      }

      sent.push({
        report_id: draft.report_id,
        to_email: draft.to_email,
        message_id: resendJson?.id,
      });

      eventsToInsert.push({
        analysis_report_id: draft.report_id,
        actor_id: auth.userId,
        from_stage: draft.stage,
        to_stage: draft.stage,
        note: `Email sent: ${template}`,
      });
    } catch (err) {
      failed.push({
        report_id: draft.report_id,
        to_email: draft.to_email,
        reason:
          err instanceof Error ? err.message : "Network error sending email.",
      });
    }
  }

  if (eventsToInsert.length > 0) {
    await auth.supabase.from("pipeline_events").insert(eventsToInsert);
  }

  return NextResponse.json(
    {
      mode: "resend",
      sent,
      failed,
    },
    { status: 200 }
  );
}
