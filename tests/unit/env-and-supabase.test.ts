import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicEnv, getSupabasePublicConfig } from "@/lib/env";
import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";

describe("Supabase environment and client initialization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("validates public env and WhatsApp configuration", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "21650556294");

    const env = getPublicEnv();
    expect(env.NEXT_PUBLIC_WHATSAPP_NUMBER).toBe("21650556294");

    const cfg = getSupabasePublicConfig();
    expect(cfg.url).toBe("https://example.supabase.co");
    expect(cfg.key.startsWith("sb_publishable_")).toBe(true);

    const client = createBrowserSupabaseClient();
    expect(client).toBeDefined();
    expect(typeof client.auth.getUser).toBe("function");
  });

  it("throws a clear error when Supabase config is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    expect(() => getSupabasePublicConfig()).toThrow(/Missing Supabase public configuration/);
  });
});
