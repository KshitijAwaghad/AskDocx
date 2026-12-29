import { describe, expect, it } from "vitest";
import { buildCspHeader } from "@/lib/security/csp";

describe("nonce-based CSP header", () => {
  it("includes strict script nonce, frame-ancestors none, and Supabase origin", () => {
    const csp = buildCspHeader({
      nonce: "abc123==",
      supabaseUrl: "https://proj.supabase.co/rest/v1",
      isDev: false,
    });

    expect(csp).toContain("script-src 'self' 'nonce-abc123=='");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("connect-src 'self' https://proj.supabase.co");
    expect(csp).toContain("frame-src 'self' https://proj.supabase.co");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("allows unsafe-eval only in development mode", () => {
    const devCsp = buildCspHeader({ nonce: "dev", isDev: true });
    expect(devCsp).toContain("'unsafe-eval'");
  });
});
