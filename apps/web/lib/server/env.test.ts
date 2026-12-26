import { afterEach, describe, expect, it, vi } from "vitest";

import { adminEmail, authSecret, studioOpen } from "./env";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

describe("studioOpen", () => {
  it("skips the invitation only when asked to, and never on a hosted deployment", () => {
    vi.stubEnv("VERCEL", "");
    expect(studioOpen()).toBe(false);
    vi.stubEnv("STUDIO_ACCESS", "open");
    expect(studioOpen()).toBe(true);
    vi.stubEnv("VERCEL", "1");
    expect(studioOpen()).toBe(false);
  });
});

it("refuses a missing or short secret", () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "");
  expect(authSecret).toThrow();
  vi.stubEnv("BETTER_AUTH_SECRET", "short");
  expect(authSecret).toThrow();
});

it("matches the admin whatever the case it was set in", () => {
  vi.stubEnv("ADMIN_EMAIL", " Ops@Example.com ");
  expect(adminEmail()).toBe("ops@example.com");
});
