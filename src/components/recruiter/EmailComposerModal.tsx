"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  EyeOff,
  Loader2,
  Mail,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type EmailTemplate = "shortlisted" | "interview_invite" | "rejected" | "custom";

const TEMPLATES: Record<
  EmailTemplate,
  { label: string; subject: string; body: string }
> = {
  shortlisted: {
    label: "Shortlisted",
    subject: "Great news regarding your {{job_title}} application at {{company_name}}",
    body: `Hi {{candidate_name}},

Thank you for applying for the {{job_title}} role at {{company_name}}. After reviewing your profile, our hiring team has shortlisted you for the next stage!

We will follow up shortly with scheduling details.

Best regards,
{{company_name}} Hiring Team`,
  },
  interview_invite: {
    label: "Interview Invite",
    subject: "Interview Invitation — {{job_title}} at {{company_name}}",
    body: `Hi {{candidate_name}},

We would love to invite you to an interview for the {{job_title}} position at {{company_name}}.

Scheduling / Meeting Details: {{interview_link}}

Please reply if you need an alternative slot or any accommodations.

Best regards,
{{company_name}} Hiring Team`,
  },
  rejected: {
    label: "Application Update",
    subject: "Update on your {{job_title}} application at {{company_name}}",
    body: `Hi {{candidate_name}},

Thank you for taking the time to apply for the {{job_title}} role at {{company_name}}. While your background has many strengths, we have decided to move forward with other candidates whose experience more closely aligns with our current needs.

We truly appreciate your interest and wish you all the best in your search.

Best regards,
{{company_name}} Hiring Team`,
  },
  custom: {
    label: "Custom",
    subject: "Regarding your {{job_title}} application",
    body: `Hi {{candidate_name}},\n\n`,
  },
};

interface EmailDraft {
  report_id: string;
  candidate_name: string;
  to_email: string | null;
  subject: string;
  body: string;
  mailto_url: string | null;
}

interface SendResult {
  mode: "preview_only" | "resend";
  message?: string;
  drafts?: EmailDraft[];
  sent?: Array<{ report_id: string; to_email: string }>;
  failed?: Array<{ report_id: string; to_email: string | null; reason: string }>;
}

interface EmailComposerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportIds: string[];
  blindMode: boolean;
  onSent?: () => void;
}

export function EmailComposerModal({
  open,
  onOpenChange,
  reportIds,
  blindMode,
  onSent,
}: EmailComposerModalProps) {
  const [template, setTemplate] = React.useState<EmailTemplate>("shortlisted");
  const [subject, setSubject] = React.useState(TEMPLATES.shortlisted.subject);
  const [body, setBody] = React.useState(TEMPLATES.shortlisted.body);
  const [interviewLink, setInterviewLink] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SendResult | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setError(null);
      setResult(null);
    }
  }, [open]);

  function applyTemplate(next: EmailTemplate) {
    setTemplate(next);
    setSubject(TEMPLATES[next].subject);
    setBody(TEMPLATES[next].body);
    setResult(null);
  }

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (blindMode) {
      setError("Disable Blind Mode before unmasking or emailing candidates.");
      return;
    }
    setError(null);
    setResult(null);
    setSending(true);
    try {
      const res = await fetch("/api/recruiter/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_ids: reportIds,
          template,
          subject,
          body,
          interview_date_or_link: interviewLink.trim() || undefined,
        }),
      });
      const payload = (await res.json().catch(() => null)) as
        | (SendResult & { error?: string })
        | null;
      if (!res.ok || !payload?.mode) {
        throw new Error(payload?.error ?? "Failed to process email request.");
      }
      setResult(payload);
      if (payload.mode === "resend" && (payload.sent?.length ?? 0) > 0) {
        onSent?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email dispatch failed.");
    } finally {
      setSending(false);
    }
  }

  async function copyDraft(draft: EmailDraft) {
    const text = `To: ${draft.to_email ?? "(missing email)"}\nSubject: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(draft.report_id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Mail className="h-5 w-5 text-primary" />
            <DialogTitle>
              Email {reportIds.length} Candidate
              {reportIds.length === 1 ? "" : "s"}
            </DialogTitle>
          </div>
          <DialogDescription>
            Supports dynamic placeholders:{" "}
            <code className="font-mono text-[11px] text-foreground/85">
              {"{{candidate_name}}"}
            </code>
            ,{" "}
            <code className="font-mono text-[11px] text-foreground/85">
              {"{{job_title}}"}
            </code>
            ,{" "}
            <code className="font-mono text-[11px] text-foreground/85">
              {"{{company_name}}"}
            </code>
            ,{" "}
            <code className="font-mono text-[11px] text-foreground/85">
              {"{{interview_link}}"}
            </code>
            .
          </DialogDescription>
        </DialogHeader>

        {blindMode ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Blind Screening Mode is ON</p>
              <p className="mt-0.5">
                Candidate emailing is paused while Blind Mode is active so you
                don&apos;t accidentally unmask identities or email the wrong
                candidate. Toggle Blind Mode OFF to compose and send.
              </p>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-4">
            {result.mode === "resend" ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs space-y-1.5 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                <p className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Sent {result.sent?.length ?? 0} email
                  {(result.sent?.length ?? 0) === 1 ? "" : "s"} via Resend
                </p>
                {(result.failed?.length ?? 0) > 0 ? (
                  <div className="pt-1 text-rose-700 dark:text-rose-300 space-y-1">
                    <p className="font-semibold">
                      {result.failed?.length} failed:
                    </p>
                    {result.failed?.map((f) => (
                      <p key={f.report_id}>
                        • {f.to_email ?? "Unknown email"}: {f.reason}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
                  <strong>Preview / Zero-Cost Fallback:</strong>{" "}
                  {result.message}
                </div>
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {(result.drafts ?? []).map((draft) => (
                    <div
                      key={draft.report_id}
                      className="rounded-xl border border-border bg-card p-3.5 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-foreground">
                            {draft.candidate_name}
                          </p>
                          <p className="text-muted-foreground">
                            {draft.to_email ?? "No email found on resume"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void copyDraft(draft)}
                          >
                            {copiedId === draft.report_id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy Email
                              </>
                            )}
                          </Button>
                          {draft.mailto_url ? (
                            <Button type="button" size="sm" asChild>
                              <a href={draft.mailto_url}>
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open mailto:
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <p className="font-medium text-foreground/85">
                        Subject: {draft.subject}
                      </p>
                      <p className="whitespace-pre-line rounded bg-muted/60 p-2 text-muted-foreground">
                        {draft.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setResult(null)}>
                Edit Message
              </Button>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Template</Label>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(TEMPLATES) as EmailTemplate[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyTemplate(key)}
                    className={
                      template === key
                        ? "rounded-full border border-primary bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200 cursor-pointer"
                        : "rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground cursor-pointer"
                    }
                  >
                    {TEMPLATES[key].label}
                  </button>
                ))}
              </div>
            </div>

            {template === "interview_invite" ? (
              <div className="space-y-1.5">
                <Label htmlFor="email-interview-link">
                  Interview date / scheduling link
                </Label>
                <Input
                  id="email-interview-link"
                  value={interviewLink}
                  onChange={(e) => setInterviewLink(e.target.value)}
                  placeholder="https://cal.com/team/intro or Tue 3:00 PM IST"
                  disabled={sending || blindMode}
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email-subject">Subject</Label>
              <Input
                id="email-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                disabled={sending || blindMode}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="email-body">Body</Label>
                <Badge variant="outline" className="text-[10px]">
                  Zero-cost fallback ready
                </Badge>
              </div>
              <Textarea
                id="email-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={7}
                required
                disabled={sending || blindMode}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={sending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={sending || blindMode}>
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparing / Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send or Preview Drafts
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
