import type { SupabaseClient } from "@supabase/supabase-js";

export type UsageOperation = "embed" | "chat";

export const MAX_QUERY_LENGTH = 2000;

export const RATE_LIMITS: Record<
  UsageOperation,
  { maxRequests: number; windowSeconds: number }
> = {
  // Protects Gemini free-tier 15 RPM chat limit
  chat: { maxRequests: 12, windowSeconds: 60 },
  // Protects free-tier daily indexing & Supabase storage
  embed: { maxRequests: 30, windowSeconds: 86400 },
};

// Reference per-1M token pricing (USD) for cost visibility even on free tier.
const MODEL_PRICING_PER_MILLION: Record<
  string,
  { input: number; output: number }
> = {
  "gemini-3.5-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-embedding-001": { input: 0.02, output: 0 },
};

export function validateQueryLength(
  text: string
): { ok: true } | { ok: false; error: string } {
  if (text.length > MAX_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Question exceeds the ${MAX_QUERY_LENGTH}-character limit.`,
    };
  }
  return { ok: true };
}

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = MODEL_PRICING_PER_MILLION[model] ?? {
    input: 0.1,
    output: 0.3,
  };
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * pricing.input +
    (Math.max(0, outputTokens) / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  logId: string | null;
  error?: string;
}

export function evaluateRateLimitWindow(
  recentCount: number,
  operation: UsageOperation
): Omit<RateLimitResult, "logId"> {
  const { maxRequests, windowSeconds } = RATE_LIMITS[operation];
  const remaining = Math.max(0, maxRequests - recentCount);
  return {
    allowed: recentCount < maxRequests,
    remaining,
    retryAfterSeconds: recentCount < maxRequests ? 0 : windowSeconds,
  };
}

interface ConsumeRateLimitRow {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
  log_id: string | null;
}

/**
 * Atomically checks the user's rate limit and reserves a single usage_logs row
 * via Postgres advisory lock. Fails closed on database errors.
 */
export async function consumeRateLimit(params: {
  supabase: SupabaseClient;
  operation: UsageOperation;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}): Promise<RateLimitResult> {
  const {
    supabase,
    operation,
    model,
    inputTokens = 0,
    outputTokens = 0,
  } = params;

  const safeInput = Math.max(0, Math.round(inputTokens));
  const safeOutput = Math.max(0, Math.round(outputTokens));
  const estimatedCostUsd = estimateCostUsd(model, safeInput, safeOutput);

  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_operation: operation,
    p_model: model,
    p_input_tokens: safeInput,
    p_output_tokens: safeOutput,
    p_estimated_cost_usd: estimatedCostUsd,
  });

  const row = Array.isArray(data)
    ? (data[0] as ConsumeRateLimitRow | undefined)
    : (data as ConsumeRateLimitRow | null);

  if (error || !row) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 0,
      logId: null,
      error:
        error?.message ||
        "Rate-limit check failed. Ensure 0008_atomic_rate_limit.sql is applied.",
    };
  }

  return {
    allowed: Boolean(row.allowed),
    remaining: Number(row.remaining ?? 0),
    retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
    logId: row.log_id ?? null,
  };
}

export async function updateTokenUsage(params: {
  supabase: SupabaseClient;
  logId: string | null;
  model: string;
  inputTokens: number;
  outputTokens: number;
}): Promise<void> {
  const { supabase, logId, model, inputTokens, outputTokens } = params;
  if (!logId) return;

  const safeInput = Math.max(0, Math.round(inputTokens));
  const safeOutput = Math.max(0, Math.round(outputTokens));
  const estimatedCostUsd = estimateCostUsd(model, safeInput, safeOutput);

  await supabase
    .from("usage_logs")
    .update({
      input_tokens: safeInput,
      output_tokens: safeOutput,
      estimated_cost_usd: estimatedCostUsd,
    })
    .eq("id", logId);
}

export interface UsageSummaryData {
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number;
  migrationReady: boolean;
}

export async function getUserUsageSummary(
  supabase: SupabaseClient
): Promise<UsageSummaryData> {
  const { data: logs, error } = await supabase
    .from("usage_logs")
    .select("input_tokens, output_tokens, estimated_cost_usd")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error || !logs) {
    return {
      totalRequests: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      estimatedCostUsd: 0,
      migrationReady: false,
    };
  }

  return {
    totalRequests: logs.length,
    totalInputTokens: logs.reduce(
      (sum, row) => sum + Number(row.input_tokens ?? 0),
      0
    ),
    totalOutputTokens: logs.reduce(
      (sum, row) => sum + Number(row.output_tokens ?? 0),
      0
    ),
    estimatedCostUsd: logs.reduce(
      (sum, row) => sum + Number(row.estimated_cost_usd ?? 0),
      0
    ),
    migrationReady: true,
  };
}
