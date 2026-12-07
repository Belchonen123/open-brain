import { describe, expect, it } from "vitest";

import { resolveSiteUrl } from "@/lib/site-url";

describe("resolveSiteUrl", () => {
  it("prefers the explicit setting", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "https://example.org/",
        VERCEL_URL: "x-123.vercel.app",
      }),
    ).toBe("https://example.org");
  });

  it("ignores a localhost setting left on the host", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        VERCEL_PROJECT_PRODUCTION_URL: "open-brain.example.app",
        VERCEL_URL: "x-123.vercel.app",
      }),
    ).toBe("https://open-brain.example.app");
  });

  it("uses the stable production domain before the per-deployment one", () => {
    expect(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "prod.example.app",
        VERCEL_URL: "x-123.vercel.app",
      }),
    ).toBe("https://prod.example.app");
    expect(resolveSiteUrl({ VERCEL_URL: "x-123.vercel.app" })).toBe(
      "https://x-123.vercel.app",
    );
  });

  it("falls back to localhost in development", () => {
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });
});
