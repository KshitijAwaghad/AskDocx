import { describe, expect, it } from "vitest";
import {
  getSupabasePublicConfig,
  isSupabaseConfigured,
  sanitizeRedirectPath,
} from "@/lib/supabase/config";

describe("supabase auth config & redirect safety", () => {
  it("detects when Supabase public env vars are present or missing", () => {
    expect(isSupabaseConfigured({})).toBe(false);
    expect(
      getSupabasePublicConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      })
    ).toEqual({
      url: "https://abc.supabase.co",
      anonKey: "anon-key",
    });
  });

  it("allows safe relative redirect paths and blocks open redirects", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/docs/123")).toBe("/docs/123");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath(undefined)).toBe("/dashboard");
  });
});
