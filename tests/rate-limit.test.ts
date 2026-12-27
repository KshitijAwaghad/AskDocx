import { describe, expect, it } from "vitest";
import {
  estimateCostUsd,
  evaluateRateLimitWindow,
  RATE_LIMITS,
} from "@/lib/rate-limit";

describe("rate limiting & token cost estimation", () => {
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
});
