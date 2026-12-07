import { describe, expect, it } from "vitest";

import {
  sanitizeAudienceMode,
  sanitizeFindLeadsInput,
  sanitizeGetLeadInput,
  sanitizeLeadPatch,
  sanitizeSearchNewsInput,
  sanitizeWriteProposal,
} from "@/lib/chat/sanitize";

describe("sanitizeLeadPatch", () => {
  it("keeps known string fields, trimmed, and drops everything else", () => {
    expect(
      sanitizeLeadPatch({
        name: "  Sarah  ",
        email: "sarah@example.org",
        company: "",
        score: 100,
        status: "closed_won",
        notes: 42,
      }),
    ).toEqual({ name: "Sarah", email: "sarah@example.org" });
  });

  it("returns an empty patch for non-objects", () => {
    expect(sanitizeLeadPatch(null)).toEqual({});
    expect(sanitizeLeadPatch("name=x")).toEqual({});
    expect(sanitizeLeadPatch(["name"])).toEqual({});
  });
});

describe("sanitizeFindLeadsInput", () => {
  it("drops an unknown status and non-finite numbers", () => {
    expect(
      sanitizeFindLeadsInput({
        query: "hope",
        status: "made_up",
        minScore: Number.NaN,
        limit: 5,
      }),
    ).toEqual({ query: "hope", limit: 5 });
  });

  it("accepts a real status", () => {
    expect(sanitizeFindLeadsInput({ status: "pilot" })).toEqual({ status: "pilot" });
  });
});

describe("sanitizeGetLeadInput", () => {
  it("requires a lead id", () => {
    expect(() => sanitizeGetLeadInput({})).toThrow("leadId is required.");
  });
});

describe("sanitizeSearchNewsInput", () => {
  it("defaults the query to an empty string", () => {
    expect(sanitizeSearchNewsInput({ limit: 3 })).toEqual({
      query: "",
      category: undefined,
      sourceSlug: undefined,
      limit: 3,
    });
  });
});

describe("sanitizeWriteProposal", () => {
  it("requires a human summary so the operator can review the write", () => {
    expect(() => sanitizeWriteProposal("create_lead", { name: "Sarah" })).toThrow(
      "humanSummary is required.",
    );
  });

  it("builds an update proposal with only allowed fields", () => {
    const proposal = sanitizeWriteProposal("update_lead", {
      leadId: "abc",
      humanSummary: "Mark Sarah as contacted",
      patch: { status: "contacted", score: 99, tags: ["warm", "", 3] },
    });
    expect(proposal).toEqual({
      humanSummary: "Mark Sarah as contacted",
      args: { leadId: "abc", patch: { status: "contacted", tags: ["warm"] } },
    });
  });

  it("rejects an activity with an unknown kind", () => {
    expect(() =>
      sanitizeWriteProposal("add_activity", {
        leadId: "abc",
        humanSummary: "Log it",
        kind: "telepathy",
        content: "hello",
      }),
    ).toThrow("kind is required.");
  });
});

describe("sanitizeAudienceMode", () => {
  it("falls back to auto", () => {
    expect(sanitizeAudienceMode("technical")).toBe("technical");
    expect(sanitizeAudienceMode("expert")).toBe("auto");
    expect(sanitizeAudienceMode(undefined)).toBe("auto");
  });
});
