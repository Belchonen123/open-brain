import { describe, expect, it } from "vitest";

import { HOT_LEAD_THRESHOLD, isHotLead, scoreLead } from "@/convex/leadScoring";
import { expandQuery } from "@/convex/lib/queryExpansion";

describe("scoreLead", () => {
  it("scores an empty lead at zero", () => {
    expect(scoreLead({})).toBe(0);
  });

  it("adds completeness points per field", () => {
    expect(scoreLead({ email: "a@b.org" })).toBe(15);
    expect(scoreLead({ email: "a@b.org", name: "Sarah", company: "Hope" })).toBe(25);
  });

  it("rewards a budget number and a target-sector interest", () => {
    const score = scoreLead({
      email: "a@b.org",
      name: "Sarah",
      company: "Hope Foundation",
      interest: "Medicaid billing follow-up",
      budgetSignal: "around $5k",
    });
    // 15 + 5 + 5 + 5 (interest) + 5 (budget) + 15 (budget number) + 20 (sector)
    expect(score).toBe(70);
    expect(isHotLead(score)).toBe(true);
  });

  it("never exceeds 100", () => {
    expect(
      scoreLead({
        email: "a@b.org",
        name: "n",
        company: "c",
        interest: "healthcare",
        projectType: "billing",
        budgetSignal: "$20,000",
        status: "pilot",
      }),
    ).toBe(100);
  });

  it("treats the threshold itself as hot", () => {
    expect(isHotLead(HOT_LEAD_THRESHOLD)).toBe(true);
    expect(isHotLead(HOT_LEAD_THRESHOLD - 1)).toBe(false);
  });
});

describe("expandQuery", () => {
  it("leaves short queries alone", () => {
    expect(expandQuery("  RAG   pipeline ")).toEqual(["RAG pipeline"]);
  });

  it("adds the last clause of a long question as a second search", () => {
    expect(
      expandQuery("We run a homecare agency, and need help with intake follow-up"),
    ).toEqual([
      "We run a homecare agency, and need help with intake follow-up",
      "need help with intake follow-up",
    ]);
  });
});
