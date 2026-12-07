import { describe, expect, it } from "vitest";

import { clientKeyFromHeaders, createRateLimiter } from "@/lib/chat/rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit, then blocks with a wait time", () => {
    const check = createRateLimiter({ limit: 3, windowMs: 60_000 });
    expect(check("a", 0)).toMatchObject({ allowed: true, remaining: 2 });
    expect(check("a", 1_000).allowed).toBe(true);
    expect(check("a", 2_000)).toMatchObject({ allowed: true, remaining: 0 });
    const blocked = check("a", 30_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(30);
  });

  it("starts a fresh window after the old one ends", () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1_000 });
    expect(check("a", 0).allowed).toBe(true);
    expect(check("a", 500).allowed).toBe(false);
    expect(check("a", 1_000).allowed).toBe(true);
  });

  it("counts each key separately", () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1_000 });
    expect(check("a", 0).allowed).toBe(true);
    expect(check("b", 0).allowed).toBe(true);
    expect(check("a", 1).allowed).toBe(false);
  });

  it("does not grow without bound", () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1_000, maxKeys: 3 });
    for (const key of ["a", "b", "c", "d", "e"]) {
      expect(check(key, 0).allowed).toBe(true);
    }
  });
});

describe("clientKeyFromHeaders", () => {
  it("uses the first forwarded address", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(clientKeyFromHeaders(headers)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then to unknown", () => {
    expect(clientKeyFromHeaders(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe(
      "198.51.100.2",
    );
    expect(clientKeyFromHeaders(new Headers())).toBe("unknown");
  });
});
