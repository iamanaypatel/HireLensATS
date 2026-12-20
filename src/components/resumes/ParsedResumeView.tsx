import {
  AlertTriangle,
  Award,
  Briefcase,
  ExternalLink,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Mail,
  MapPin,
  Phone,
  ScanText,
  Sparkles,
  User,
} from "lucide-react";
import type { ParsedResume } from "@/types/resume";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getConfidenceVariant(
  confidence: ParsedResume["parse_confidence"]
): "success" | "warning" | "destructive" {
  if (confidence === "high") return "success";
  if (confidence === "medium") return "warning";
  return "destructive";
}

interface ParsedResumeViewProps {
  parsed: ParsedResume;
  fileName?: string;
  signedUrl?: string | null;
}

export function ParsedResumeView({
  parsed,
  fileName,
  signedUrl,
}: ParsedResumeViewProps) {
  const linkedinUrl = safeExternalUrl(parsed.links?.linkedin);
  const githubUrl = safeExternalUrl(parsed.links?.github);
  const portfolioUrl = safeExternalUrl(parsed.links?.portfolio);

  return (
    <div className="space-y-5">
      {/* Header / Contact Card */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-xl flex items-center gap-2">
                  <User className="h-5 w-5 text-primary shrink-0" />
                  <span className="truncate">
                    {parsed.full_name || "Unnamed Candidate"}
                  </span>
                </CardTitle>
                <Badge variant={getConfidenceVariant(parsed.parse_confidence)}>
                  {parsed.parse_confidence} confidence
                </Badge>
                <Badge variant="outline" className="font-mono text-[11px]">
                  <ScanText className="h-3 w-3" />
                  {parsed.extraction_method === "gemini_ocr_fallback"
                    ? "Gemini OCR"
                    : "Text Layer"}
                </Badge>
              </div>
              {fileName ? (
                <CardDescription className="truncate font-mono text-xs">
                  {fileName}
                </CardDescription>
              ) : null}
            </div>

            {signedUrl ? (
              <Button variant="outline" size="sm" asChild className="w-fit shrink-0">
                <a href={signedUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Original
                </a>
              </Button>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Contact Details */}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {parsed.email ? (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-muted-foreground/80" />
                {parsed.email}
              </span>
            ) : null}
            {parsed.phone ? (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground/80" />
                {parsed.phone}
              </span>
            ) : null}
            {parsed.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground/80" />
                {parsed.location}
              </span>
            ) : null}
            {parsed.total_experience_years !== null ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Briefcase className="h-3.5 w-3.5 text-primary" />
                {parsed.total_experience_years}{" "}
                {parsed.total_experience_years === 1 ? "year" : "years"} exp.
              </span>
            ) : null}
          </div>

          {linkedinUrl || githubUrl || portfolioUrl ? (
            <div className="flex flex-wrap gap-2">
              {linkedinUrl ? (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground/85 hover:bg-muted transition-colors"
                >
                  LinkedIn <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {githubUrl ? (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground/85 hover:bg-muted transition-colors"
                >
                  GitHub <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {portfolioUrl ? (
                <a
                  href={portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground/85 hover:bg-muted transition-colors"
                >
                  <Globe className="h-3 w-3" />
                  Portfolio <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          ) : null}

          {parsed.summary ? (
            <p className="rounded-lg border border-border bg-muted/45 p-3.5 text-sm leading-relaxed text-foreground/85">
              {parsed.summary}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Formatting Warnings */}
      {parsed.formatting_warnings.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            Formatting &amp; Extraction Warnings ({parsed.formatting_warnings.length})
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300/90">
            {parsed.formatting_warnings.map((warning) => (
              <li key={warning} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 rounded-full bg-amber-500 shrink-0" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Skills */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Extracted Skills
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Hard &amp; Technical Skills ({parsed.hard_skills.length})
            </p>
            {parsed.hard_skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {parsed.hard_skills.map((skill) => (
                  <Badge key={skill} variant="default">
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No hard skills extracted.</p>
            )}
          </div>

          {parsed.soft_skills.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Soft Skills ({parsed.soft_skills.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {parsed.soft_skills.map((skill) => (
                  <Badge key={skill} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Experience */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Briefcase className="h-4 w-4 text-primary" />
            Experience ({parsed.experience.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {parsed.experience.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No structured experience entries found.
            </p>
          ) : (
            <div className="space-y-5">
              {parsed.experience.map((exp, idx) => (
                <div
                  key={`${exp.company ?? "co"}-${exp.role ?? "role"}-${idx}`}
                  className="relative border-l-2 border-indigo-200/80 dark:border-indigo-500/30 pl-4"
                >
                  <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {exp.role || "Role unspecified"}
                      {exp.company ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {exp.company}
                        </span>
                      ) : null}
                    </p>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {exp.start_date || "?"} – {exp.end_date || "Present"}
                      {exp.duration_months !== null
                        ? ` (${exp.duration_months} mo)`
                        : ""}
                    </span>
                  </div>
                  {exp.highlights.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs leading-relaxed text-muted-foreground">
                      {exp.highlights.map((bullet, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Education */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="h-4 w-4 text-primary" />
            Education ({parsed.education.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {parsed.education.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No education entries found.
            </p>
          ) : (
            <div className="space-y-3">
              {parsed.education.map((edu, idx) => (
                <div
                  key={`${edu.institution ?? "edu"}-${idx}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-muted/45 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {edu.degree || "Degree"}
                      {edu.field ? ` in ${edu.field}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {edu.institution || "Institution unspecified"}
                      {edu.grade ? ` · ${edu.grade}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {edu.start_year || ""}
                    {edu.start_year && edu.end_year ? " – " : ""}
                    {edu.end_year || ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Projects */}
      {parsed.projects.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderGit2 className="h-4 w-4 text-primary" />
              Projects ({parsed.projects.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {parsed.projects.map((proj, idx) => {
              const projUrl = safeExternalUrl(proj.url);
              return (
                <div
                  key={`${proj.title ?? "proj"}-${idx}`}
                  className="rounded-lg border border-border p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {proj.title || "Untitled Project"}
                    </p>
                    {projUrl ? (
                      <a
                        href={projUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                  {proj.description ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {proj.description}
                    </p>
                  ) : null}
                  {proj.tech_stack.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {proj.tech_stack.map((tech) => (
                        <Badge key={tech} variant="outline" className="text-[11px]">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  {proj.highlights.length > 0 ? (
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {proj.highlights.map((h, hIdx) => (
                        <li key={hIdx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* Certifications & Languages */}
      {parsed.certifications.length > 0 || parsed.languages.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {parsed.certifications.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Award className="h-4 w-4 text-primary" />
                  Certifications
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {parsed.certifications.map((cert) => (
                  <Badge key={cert} variant="secondary">
                    {cert}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {parsed.languages.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Languages className="h-4 w-4 text-primary" />
                  Languages
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {parsed.languages.map((lang) => (
                  <Badge key={lang} variant="outline">
                    {lang}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
