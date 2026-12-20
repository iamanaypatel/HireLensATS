import { DEFAULT_QUEUE_CONCURRENCY, type ParsedResume } from "@/types/resume";

export type QueueItemStatus = "queued" | "parsing" | "completed" | "failed";

export interface ParseQueueProgress {
  total: number;
  queued: number;
  parsing: number;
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

export interface RunParseQueueOptions {
  concurrency?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  onItemStatus?: (
    resumeId: string,
    update: {
      status: QueueItemStatus;
      error?: string;
      parsed?: ParsedResume;
      attempt?: number;
    }
  ) => void;
  onProgress?: (progress: ParseQueueProgress) => void;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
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

/**
 * Calls POST /api/resumes/parse for a single resume with transient retry support.
 */
export async function parseSingleResume(
  resumeId: string,
  options?: { maxRetries?: number; signal?: AbortSignal; onRetry?: (attempt: number) => void }
): Promise<ParseApiSuccess> {
  const maxRetries = options?.maxRetries ?? 2;
  let lastError: Error = new Error("Failed to parse resume.");

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      const response = await fetch("/api/resumes/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId }),
        signal: options?.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (ParseApiSuccess & { error?: string })
        | null;

      if (response.ok && payload && payload.status === "completed") {
        return payload;
      }

      const errorMessage =
        payload?.error || `Parsing failed with HTTP ${response.status}.`;
      lastError = new Error(errorMessage);

      // Do not retry non-transient errors (e.g. missing Gemini key, 400/401/403/404)
      if (!isRetryableStatus(response.status) || attempt === maxRetries) {
        throw lastError;
      }

      // If Gemini API key is explicitly unconfigured (503 with config hint), don't retry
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
      // Re-throw immediately if the message indicates a non-retryable client error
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
 * Processes resume IDs with a bounded worker pool (default concurrency = 3)
 * calling POST /api/resumes/parse once per resume to stay within Vercel limits.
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

  const state = new Map<string, QueueItemStatus>();
  for (const id of resumeIds) {
    state.set(id, "queued");
  }

  const emitProgress = (): ParseQueueProgress => {
    let queued = 0;
    let parsing = 0;
    let completed = 0;
    let failed = 0;
    state.forEach((value) => {
      if (value === "queued") queued += 1;
      else if (value === "parsing") parsing += 1;
      else if (value === "completed") completed += 1;
      else failed += 1;
    });
    const summary: ParseQueueProgress = {
      total: resumeIds.length,
      queued,
      parsing,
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
        const result = await parseSingleResume(resumeId, {
          maxRetries,
          signal: options?.signal,
          onRetry: (attempt) => {
            options?.onItemStatus?.(resumeId, {
              status: "parsing",
              attempt,
            });
          },
        });
        state.set(resumeId, "completed");
        options?.onItemStatus?.(resumeId, {
          status: "completed",
          parsed: result.parsed,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          state.set(resumeId, "queued");
          options?.onItemStatus?.(resumeId, { status: "queued" });
          emitProgress();
          return;
        }
        const message =
          err instanceof Error ? err.message : "Unexpected parsing error.";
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
