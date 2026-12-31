import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consumeRateLimit,
  estimateCostUsd,
  evaluateRateLimitWindow,
  MAX_QUERY_LENGTH,
  RATE_LIMITS,
  updateTokenUsage,
  validateQueryLength,
} from "@/lib/rate-limit";

describe("rate limiting, query length & token cost estimation", () => {
  it("calculates positive estimated USD cost for non-zero tokens", () => {
    const cost = estimateCostUsd("gemini-3.5-flash-lite", 1000, 500);
    expect(cost).toBeGreaterThan(0);
    expect(estimateCostUsd("gemini-3.5-flash-lite", 0, 0)).toBe(0);
  });

  it("allows requests below the window cap and blocks at or above it", () => {
    const ok = evaluateRateLimitWindow(RATE_LIMITS.chat.maxRequests - 1, "chat");
    expect(ok.allowed).toBe(true);
    expect(ok.remaining).toBe(1);

    const blocked = evaluateRateLimitWindow(RATE_LIMITS.chat.maxRequests, "chat");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(RATE_LIMITS.chat.windowSeconds);
  });

  it("accepts queries up to 2000 characters and rejects longer ones", () => {
    expect(validateQueryLength("a".repeat(MAX_QUERY_LENGTH))).toEqual({
      ok: true,
    });
    const tooLong = validateQueryLength("a".repeat(MAX_QUERY_LENGTH + 1));
    expect(tooLong.ok).toBe(false);
  });

  it("atomically consumes rate limit via RPC and fails closed on DB error", async () => {
    const rpcAllowed = vi.fn().mockResolvedValue({
      data: [
        {
          allowed: true,
          remaining: 11,
          retry_after_seconds: 0,
          log_id: "log-123",
        },
      ],
      error: null,
    });
    const okResult = await consumeRateLimit({
      supabase: { rpc: rpcAllowed } as unknown as SupabaseClient,
      operation: "chat",
      model: "gemini-3.5-flash-lite",
    });
    expect(okResult).toEqual({
      allowed: true,
      remaining: 11,
      retryAfterSeconds: 0,
      logId: "log-123",
    });

    const rpcBlocked = vi.fn().mockResolvedValue({
      data: [
        {
          allowed: false,
          remaining: 0,
          retry_after_seconds: 60,
          log_id: null,
        },
      ],
      error: null,
    });
    const blockedResult = await consumeRateLimit({
      supabase: { rpc: rpcBlocked } as unknown as SupabaseClient,
      operation: "chat",
      model: "gemini-3.5-flash-lite",
    });
    expect(blockedResult.allowed).toBe(false);
    expect(blockedResult.retryAfterSeconds).toBe(60);
    expect(blockedResult.logId).toBeNull();

    const rpcError = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "function consume_rate_limit does not exist" },
    });
    const failClosedResult = await consumeRateLimit({
      supabase: { rpc: rpcError } as unknown as SupabaseClient,
      operation: "embed",
      model: "gemini-embedding-001",
    });
    expect(failClosedResult.allowed).toBe(false);
    expect(failClosedResult.error).toContain("consume_rate_limit");
  });

  it("updates token usage on the reserved log_id row", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ update });

    await updateTokenUsage({
      supabase: { from } as unknown as SupabaseClient,
      logId: "log-123",
      model: "gemini-3.5-flash-lite",
      inputTokens: 400,
      outputTokens: 100,
    });

    expect(from).toHaveBeenCalledWith("usage_logs");
    expect(update).toHaveBeenCalledWith({
      input_tokens: 400,
      output_tokens: 100,
      estimated_cost_usd: estimateCostUsd("gemini-3.5-flash-lite", 400, 100),
    });
    expect(eq).toHaveBeenCalledWith("id", "log-123");
  });
});
