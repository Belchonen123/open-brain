import { describe, expect, it } from "vitest";

import {
  DEFAULT_ADMIN_EMAILS,
  isAdminEmail,
  parseAdminEmails,
} from "@/convex/lib/adminEmails";

describe("parseAdminEmails", () => {
  it("splits, trims and lowercases the list", () => {
    expect(parseAdminEmails(" Ops@Example.org , second@example.org,, ")).toEqual([
      "ops@example.org",
      "second@example.org",
    ]);
  });

  it("falls back to the owner when the setting is missing or empty", () => {
    expect(parseAdminEmails(undefined)).toEqual(DEFAULT_ADMIN_EMAILS);
    expect(parseAdminEmails(" , ")).toEqual(DEFAULT_ADMIN_EMAILS);
  });
});

describe("isAdminEmail", () => {
  it("accepts a listed address in any letter case", () => {
    expect(isAdminEmail("OPS@example.org", "ops@example.org")).toBe(true);
  });

  it("rejects an address that is not listed", () => {
    expect(isAdminEmail("visitor@example.org", "ops@example.org")).toBe(false);
    expect(isAdminEmail("visitor@example.org", undefined)).toBe(false);
  });

  it("rejects a missing email and an unverified one", () => {
    expect(isAdminEmail(undefined, "ops@example.org")).toBe(false);
    expect(isAdminEmail("ops@example.org", "ops@example.org", false)).toBe(false);
  });

  it("does not match on a substring of a listed address", () => {
    expect(isAdminEmail("ps@example.org", "ops@example.org")).toBe(false);
  });
});
