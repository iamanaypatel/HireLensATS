import { DEFAULT_QUEUE_CONCURRENCY, type ParsedResume } from "@/types/resume";
import type { AnalysisReport } from "@/types/database";

export type QueueItemStatus =
  | "queued"
  | "parsing"
  | "scoring"
  | "completed"
  | "failed";

export interface ParseQueueProgress {
  total: number;
  queued: number;
  parsing: number;
  scoring: number;
  completed: number;
  failed: number;
}

export interface ParseApiSuccess {
  resumeId: string;
  status: "completed";
  parsed: ParsedResume;
  batch?: {
    id: string;
    total_files: number;
    processed_files: number;
    failed_files: number;
    status: string;
  } | null;
}

export interface ScoreApiSuccess {
  report: AnalysisReport;
  vector_similarity_pct: number | null;
  vector_similarity_used: boolean;
  embedding_warning?: string;
}

export interface RunParseQueueOptions {
  concurrency?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** When set, chains POST /api/resumes/score automatically after parsing. */
  scoreWithJobId?: string | null;
  customJdText?: string | null;
  onItemStatus?: (
    resumeId: string,
    update: {
      status: QueueItemStatus;
      error?: string;
      parsed?: ParsedResume;
      report?: AnalysisReport;
      embeddingWarning?: string;
      attempt?: number;
    }
  ) => void;
  onProgress?: (progress: ParseQueueProgress) => void;
}

function isRetryableStatus(status: number): boolean {
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchJsonWithRetry<T>(
  url: string,
  body: Record<string, unknown>,
  validate: (payload: T | null) => boolean,
  options?: {
    maxRetries?: number;
    signal?: AbortSignal;
    onRetry?: (attempt: number) => void;
    fallbackMessage: string;
  }
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  let lastError: Error = new Error(options?.fallbackMessage ?? "Request failed.");

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: options?.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (T & { error?: string })
        | null;

      if (response.ok && validate(payload)) {
        return payload as T;
      }

      const errorMessage =
        payload?.error || `${options?.fallbackMessage ?? "Request failed"} (HTTP ${response.status}).`;
      lastError = new Error(errorMessage);

      if (!isRetryableStatus(response.status) || attempt === maxRetries) {
        throw lastError;
      }

      if (
        response.status === 503 &&
        errorMessage.toLowerCase().includes("gemini_api_key")
      ) {
        throw lastError;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      if (err instanceof Error) {
        lastError = err;
      }
      if (attempt === maxRetries) {
        throw lastError;
      }
      if (
        lastError.message.includes("GEMINI_API_KEY") ||
        lastError.message.includes("HTTP 400") ||
        lastError.message.includes("HTTP 401") ||
        lastError.message.includes("HTTP 403") ||
        lastError.message.includes("HTTP 404")
      ) {
        throw lastError;
      }
    }

    const backoffMs = 1200 * Math.pow(2, attempt);
    options?.onRetry?.(attempt + 1);
    await delay(backoffMs, options?.signal);
  }

  throw lastError;
}

/**
 * Calls POST /api/resumes/parse for a single resume with transient retry support.
 */
export async function parseSingleResume(
  resumeId: string,
  options?: {
    maxRetries?: number;
    signal?: AbortSignal;
    onRetry?: (attempt: number) => void;
  }
): Promise<ParseApiSuccess> {
  return fetchJsonWithRetry<ParseApiSuccess>(
    "/api/resumes/parse",
    { resumeId },
    (payload) => Boolean(payload && payload.status === "completed"),
    {
      maxRetries: options?.maxRetries,
      signal: options?.signal,
      onRetry: options?.onRetry,
      fallbackMessage: "Failed to parse resume",
    }
  );
}

/**
 * Calls POST /api/resumes/score for a single parsed resume with transient retry support.
 */
export async function scoreSingleResume(
  params: {
    resume_id: string;
    job_id?: string | null;
    custom_jd_text?: string | null;
  },
  options?: {
    maxRetries?: number;
    signal?: AbortSignal;
    onRetry?: (attempt: number) => void;
  }
): Promise<ScoreApiSuccess> {
  return fetchJsonWithRetry<ScoreApiSuccess>(
    "/api/resumes/score",
    params,
    (payload) => Boolean(payload && payload.report?.id),
    {
      maxRetries: options?.maxRetries,
      signal: options?.signal,
      onRetry: options?.onRetry,
      fallbackMessage: "Failed to score resume",
    }
  );
}

/**
 * Processes resume IDs with a bounded worker pool (default concurrency = 3).
 * Optionally chains Parse -> Score per resume cleanly inside the same worker pool.
 */
export async function runParseQueue(
  resumeIds: string[],
  options?: RunParseQueueOptions
): Promise<ParseQueueProgress> {
  const concurrency = Math.max(
    1,
    options?.concurrency ?? DEFAULT_QUEUE_CONCURRENCY
  );
  const maxRetries = options?.maxRetries ?? 2;
  const shouldScore =
    options?.scoreWithJobId !== undefined || Boolean(options?.customJdText);

  const state = new Map<string, QueueItemStatus>();
  for (const id of resumeIds) {
    state.set(id, "queued");
  }

  const emitProgress = (): ParseQueueProgress => {
    let queued = 0;
    let parsing = 0;
    let scoring = 0;
    let completed = 0;
    let failed = 0;
    state.forEach((value) => {
      if (value === "queued") queued += 1;
      else if (value === "parsing") parsing += 1;
      else if (value === "scoring") scoring += 1;
      else if (value === "completed") completed += 1;
      else failed += 1;
    });
    const summary: ParseQueueProgress = {
      total: resumeIds.length,
      queued,
      parsing,
      scoring,
      completed,
      failed,
    };
    options?.onProgress?.(summary);
    return summary;
  };

  emitProgress();

  let cursor = 0;
  const worker = async () => {
    while (cursor < resumeIds.length) {
      if (options?.signal?.aborted) return;
      const index = cursor;
      cursor += 1;
      const resumeId = resumeIds[index];
      if (!resumeId) continue;

      state.set(resumeId, "parsing");
      options?.onItemStatus?.(resumeId, { status: "parsing", attempt: 0 });
      emitProgress();

      try {
        const parseResult = await parseSingleResume(resumeId, {
          maxRetries,
          signal: options?.signal,
          onRetry: (attempt) => {
            options?.onItemStatus?.(resumeId, {
              status: "parsing",
              attempt,
            });
          },
        });

        let report: AnalysisReport | undefined;
        let embeddingWarning: string | undefined;

        if (shouldScore) {
          state.set(resumeId, "scoring");
          options?.onItemStatus?.(resumeId, {
            status: "scoring",
            parsed: parseResult.parsed,
            attempt: 0,
          });
          emitProgress();

          const scoreResult = await scoreSingleResume(
            {
              resume_id: resumeId,
              job_id: options?.scoreWithJobId ?? null,
              custom_jd_text: options?.customJdText ?? null,
            },
            {
              maxRetries,
              signal: options?.signal,
              onRetry: (attempt) => {
                options?.onItemStatus?.(resumeId, {
                  status: "scoring",
                  parsed: parseResult.parsed,
                  attempt,
                });
              },
            }
          );
          report = scoreResult.report;
          embeddingWarning = scoreResult.embedding_warning;
        }

        state.set(resumeId, "completed");
        options?.onItemStatus?.(resumeId, {
          status: "completed",
          parsed: parseResult.parsed,
          report,
          embeddingWarning,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          state.set(resumeId, "queued");
          options?.onItemStatus?.(resumeId, { status: "queued" });
          emitProgress();
          return;
        }
        const message =
          err instanceof Error ? err.message : "Unexpected processing error.";
        state.set(resumeId, "failed");
        options?.onItemStatus?.(resumeId, {
          status: "failed",
          error: message,
        });
      }

      emitProgress();
    }
  };

  const workerCount = Math.min(concurrency, resumeIds.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return emitProgress();
}
