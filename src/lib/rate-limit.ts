import type { SupabaseClient } from "@supabase/supabase-js";

export type UsageOperation = "embed" | "chat";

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
}

export function evaluateRateLimitWindow(
  recentCount: number,
  operation: UsageOperation
): RateLimitResult {
  const { maxRequests, windowSeconds } = RATE_LIMITS[operation];
  const remaining = Math.max(0, maxRequests - recentCount);
  return {
    allowed: recentCount < maxRequests,
    remaining,
    retryAfterSeconds: recentCount < maxRequests ? 0 : windowSeconds,
  };
}

export async function checkUserRateLimit(params: {
  supabase: SupabaseClient;
  userId: string;
  operation: UsageOperation;
}): Promise<RateLimitResult> {
  const { supabase, userId, operation } = params;
  const { windowSeconds } = RATE_LIMITS[operation];
  const sinceIso = new Date(Date.now() - windowSeconds * 1000).toISOString();

  const { count, error } = await supabase
    .from("usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("operation", operation)
    .gte("created_at", sinceIso);

  if (error) {
    // Fail open if usage_logs migration hasn't been applied yet so app stays usable.
    return {
      allowed: true,
      remaining: RATE_LIMITS[operation].maxRequests,
      retryAfterSeconds: 0,
    };
  }

  return evaluateRateLimitWindow(count ?? 0, operation);
}

export async function logTokenUsage(params: {
  supabase: SupabaseClient;
  userId: string;
  operation: UsageOperation;
  model: string;
  inputTokens: number;
  outputTokens: number;
}): Promise<void> {
  const { supabase, userId, operation, model, inputTokens, outputTokens } =
    params;

  const estimatedCostUsd = estimateCostUsd(model, inputTokens, outputTokens);

  await supabase.from("usage_logs").insert({
    user_id: userId,
    operation,
    model,
    input_tokens: Math.max(0, Math.round(inputTokens)),
    output_tokens: Math.max(0, Math.round(outputTokens)),
    estimated_cost_usd: estimatedCostUsd,
  });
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
  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: logs, error } = await supabase
    .from("usage_logs")
    .select("input_tokens, output_tokens, estimated_cost_usd")
    .gte("created_at", thirtyDaysAgo);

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
