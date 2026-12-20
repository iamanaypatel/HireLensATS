import "server-only";

import { GoogleGenAI, type Interactions } from "@google/genai";

/**
 * Active lower-demand fallback models for @google/genai v3 (late 2026).
 *
 * Note: `gemini-2.0-flash` was shut down on 2026-06-01 and `gemini-2.5-flash`
 * began auto-rerouting to newer tiers on 2026-12-01.
 * Override the primary model via `GEMINI_MODEL` (global) or feature-specific
 * `GEMINI_PARSER_MODEL`, `GEMINI_SCORING_MODEL`, `GEMINI_STUDIO_MODEL`, or
 * `GEMINI_JD_MODEL`.
 */
export const DEFAULT_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
] as const;

export function getGeminiModelChain(preferredModel?: string | null): string[] {
  return [
    preferredModel?.trim(),
    process.env.GEMINI_MODEL?.trim(),
    ...DEFAULT_GEMINI_MODELS,
  ].filter((m, i, arr): m is string => Boolean(m) && arr.indexOf(m) === i);
}

export const GEMINI_MODEL_CHAIN: string[] = getGeminiModelChain();

const DEFAULT_MAX_TOTAL_MS = 28_000;
const MIN_ATTEMPT_TIMEOUT_MS = 4_000;
const MAX_ATTEMPT_TIMEOUT_MS = 18_000;
const RETRY_PASS_BASE_DELAY_MS = 450;
const RETRY_PASS_JITTER_MS = 350;

export function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!apiKey || apiKey.includes("your-google-gemini-api-key")) {
    return null;
  }
  return apiKey;
}

/**
 * Creates a GoogleGenAI client with SDK-level multi-attempt retries disabled so
 * `runWithGeminiFallback` fails over cleanly to the next model on 503/429
 * instead of stalling on one overloaded endpoint.
 */
export function createGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add it to .env.local or Vercel environment variables."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      retryOptions: {
        attempts: 1,
      },
    },
  });
}

export function createOptionalGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      retryOptions: {
        attempts: 1,
      },
    },
  });
}

function getErrorStatus(err: unknown): number | null {
  if (typeof err === "object" && err !== null) {
    const record = err as Record<string, unknown>;
    for (const key of ["status", "statusCode", "code"]) {
      const value = record[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === "string" && /^\d{3}$/.test(value)) {
        return Number.parseInt(value, 10);
      }
    }
  }

  const msg = err instanceof Error ? err.message : String(err ?? "");
  const match = msg.match(/\b(400|401|403|404|408|429|500|502|503|504|529)\b/);
  return match?.[1] ? Number.parseInt(match[1], 10) : null;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err ?? "Unknown error");
}

export function isModelUnavailableError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 404) return true;
  const lower = getErrorMessage(err).toLowerCase();
  return /model .*not found|not supported for|no longer available|deprecated|shut down|retired|unknown model/.test(
    lower
  );
}

export function isRetryableGeminiError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (
    status !== null &&
    (status === 408 ||
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      status === 529)
  ) {
    return true;
  }

  const lower = getErrorMessage(err).toLowerCase();
  return /high demand|overloaded|unavailable|resource_exhausted|quota|rate limit|too many requests|timed? ?out|deadline|econnreset|socket hang up|fetch failed|temporarily|try again later|internal error/.test(
    lower
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GeminiFallbackOptions {
  /** Short log identifier (e.g., "resume_parser", "semantic_rubric"). */
  label: string;
  /** Optional feature-specific model override tried before `GEMINI_MODEL`. */
  preferredModel?: string | null;
  /** Number of extra retry passes across transient-failing models (default: 1). */
  maxRetryPasses?: number;
  /** Overall wall-clock budget for this operation across all models (ms). */
  maxTotalMs?: number;
  /** Pre-created client (if omitted, creates one via `createGeminiClient()`). */
  client?: GoogleGenAI;
}

export interface GeminiAttemptContext {
  ai: GoogleGenAI;
  model: string;
  timeoutMs: number;
  attempt: number;
}

/**
 * Executes a Gemini operation across `getGeminiModelChain(preferredModel)`.
 *
 * Strategy (keeps serverless requests safely under Vercel's 60s limit):
 * 1. Pass 1 tries each model once, failing over immediately on 503/429/timeout
 *    and skipping 404/retired models permanently.
 * 2. If all reachable models return transient errors and budget remains, waits a
 *    short jittered backoff and performs up to `maxRetryPasses` retry passes.
 * 3. Non-retryable client/auth errors (400/401/403, invalid key) fail fast.
 */
export async function runWithGeminiFallback<T>(
  options: GeminiFallbackOptions,
  runner: (ctx: GeminiAttemptContext) => Promise<T>
): Promise<T> {
  const ai = options.client ?? createGeminiClient();
  const models = getGeminiModelChain(options.preferredModel);
  const maxRetryPasses = Math.max(0, options.maxRetryPasses ?? 1);
  const maxTotalMs = Math.max(MIN_ATTEMPT_TIMEOUT_MS, options.maxTotalMs ?? DEFAULT_MAX_TOTAL_MS);
  const deadline = Date.now() + maxTotalMs;

  let activeModels = [...models];
  const attemptedModels = new Set<string>();
  let lastError: unknown = null;
  let lastWasRetryable = false;
  let attemptCounter = 0;

  for (let pass = 0; pass <= maxRetryPasses; pass += 1) {
    if (activeModels.length === 0) break;

    if (pass > 0) {
      const remainingBeforeWait = deadline - Date.now();
      if (remainingBeforeWait <= MIN_ATTEMPT_TIMEOUT_MS) {
        break;
      }
      const delayMs =
        RETRY_PASS_BASE_DELAY_MS + Math.floor(Math.random() * RETRY_PASS_JITTER_MS);
      await sleep(Math.min(delayMs, Math.max(0, remainingBeforeWait - MIN_ATTEMPT_TIMEOUT_MS)));
    }

    const nextPassModels: string[] = [];

    for (const model of activeModels) {
      const remainingMs = deadline - Date.now();
      if (attemptCounter > 0 && remainingMs < MIN_ATTEMPT_TIMEOUT_MS) {
        break;
      }

      const timeoutMs = Math.max(
        MIN_ATTEMPT_TIMEOUT_MS,
        Math.min(MAX_ATTEMPT_TIMEOUT_MS, remainingMs)
      );

      attemptedModels.add(model);
      const currentAttempt = attemptCounter;
      attemptCounter += 1;

      try {
        const result = await runner({ ai, model, timeoutMs, attempt: currentAttempt });
        if (currentAttempt > 0) {
          console.info(
            `[gemini-fallback] ${options.label}: succeeded on fallback model "${model}" (attempt ${currentAttempt + 1}).`
          );
        }
        return result;
      } catch (err) {
        lastError = err;
        const status = getErrorStatus(err);

        if (isModelUnavailableError(err)) {
          lastWasRetryable = true;
          console.warn(
            `[gemini-fallback] ${options.label}: model "${model}" unavailable (${status ?? "n/a"}), skipping.`
          );
          continue;
        }

        if (isRetryableGeminiError(err)) {
          lastWasRetryable = true;
          nextPassModels.push(model);
          console.warn(
            `[gemini-fallback] ${options.label}: model "${model}" hit transient error (${status ?? "timeout/network"}), trying next model.`
          );
          continue;
        }

        // Non-retryable client/auth/validation error: fail immediately.
        throw err;
      }
    }

    activeModels = nextPassModels;
  }

  if (lastWasRetryable) {
    const tried = Array.from(attemptedModels).join(", ");
    const error = new Error(
      `AI models (${tried}) are temporarily experiencing high demand. Please try again in a few moments.`
    );
    (error as Error & { status?: number }).status = 503;
    throw error;
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("Gemini request failed across all fallback models.");
}

export type InteractionParamsWithoutModel = Omit<
  Interactions.InteractionCreateParams.CreateModelInteractionParamsNonStreaming,
  "model"
>;

/**
 * Centralized wrapper around `ai.interactions.create` with automatic retry and
 * model fallback (`maxRetries: 0` per SDK call so failover happens immediately).
 */
export async function createGeminiInteractionWithFallback(
  params: InteractionParamsWithoutModel,
  options: GeminiFallbackOptions
) {
  return runWithGeminiFallback(options, ({ ai, model, timeoutMs }) =>
    ai.interactions.create(
      {
        ...params,
        model,
      },
      {
        maxRetries: 0,
        timeout: timeoutMs,
      }
    )
  );
}

export function parseGeminiJson(
  rawOutput: string | null | undefined,
  emptyErrorMessage = "Gemini returned an empty response."
): unknown {
  if (!rawOutput || !rawOutput.trim()) {
    throw new Error(emptyErrorMessage);
  }
  const cleaned = rawOutput
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini returned invalid JSON that could not be parsed.");
  }
}
