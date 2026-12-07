import { describe, expect, it } from "vitest";

import {
  MAX_PUBLIC_PERSONA_CHARS,
  TWIN_FIELD_IDS,
  mapAirtableTwin,
} from "@/convex/lib/twinMap";
import { buildSystemPrompt, buildTwinBlock } from "@/lib/chat/agent-config";

const fields = {
  [TWIN_FIELD_IDS.name]: "Sample Person",
  [TWIN_FIELD_IDS.status]: "RESEARCHED",
  [TWIN_FIELD_IDS.twinBasis]: "Built from sample notes.",
  [TWIN_FIELD_IDS.pathAndPrinciples]: "PRIVATE-PRINCIPLES",
  [TWIN_FIELD_IDS.publicVoice]: "PRIVATE-STATEMENTS",
  [TWIN_FIELD_IDS.howToSpeak]: "PRIVATE-STYLE",
  [TWIN_FIELD_IDS.publicPersona]: "  Lead with the answer.\r\nName the next move.  ",
};

describe("mapAirtableTwin", () => {
  it("keeps the public persona apart from the private profile", () => {
    const twin = mapAirtableTwin(fields);
    expect(twin.publicPersona).toBe("Lead with the answer.\nName the next move.");
    expect(twin.publicPersona).not.toContain("PRIVATE");
    expect(twin.privateProfile).toContain("PRIVATE-PRINCIPLES");
    expect(twin.privateProfile).toContain("PRIVATE-STATEMENTS");
    expect(twin.privateProfile).toContain("PRIVATE-STYLE");
    expect(twin.privateProfile).not.toContain("Lead with the answer");
  });

  it("returns empty text for missing or non-text fields", () => {
    const twin = mapAirtableTwin({ [TWIN_FIELD_IDS.publicPersona]: 42 });
    expect(twin).toEqual({ name: "", status: "", publicPersona: "", privateProfile: "" });
  });

  it("caps the public persona so an edit cannot flood the prompt", () => {
    const twin = mapAirtableTwin({
      [TWIN_FIELD_IDS.publicPersona]: "x".repeat(MAX_PUBLIC_PERSONA_CHARS + 500),
    });
    expect(twin.publicPersona).toHaveLength(MAX_PUBLIC_PERSONA_CHARS);
  });
});

describe("buildTwinBlock", () => {
  const twin = { publicPersona: "PUBLIC-VOICE", privateProfile: "PRIVATE-PROFILE" };

  it("gives visitors the public persona only, even if a private profile is passed", () => {
    const block = buildTwinBlock(false, twin);
    expect(block).toContain("PUBLIC-VOICE");
    expect(block).not.toContain("PRIVATE-PROFILE");
    expect(block).toContain("not Ben");
  });

  it("adds the private profile for the operator", () => {
    const block = buildTwinBlock(true, twin);
    expect(block).toContain("PUBLIC-VOICE");
    expect(block).toContain("PRIVATE-PROFILE");
  });

  it("is empty when no twin is stored", () => {
    expect(buildTwinBlock(false, undefined)).toBe("");
    expect(buildTwinBlock(true, { publicPersona: "  ", privateProfile: null })).toBe("");
  });
});

describe("buildSystemPrompt", () => {
  it("is unchanged in shape without a twin and keeps grounding with one", () => {
    const plain = buildSystemPrompt(false, "auto");
    expect(plain).toContain("GROUNDING");
    expect(plain).not.toContain("DIGITAL TWIN");

    const withTwin = buildSystemPrompt(false, "basic", {
      publicPersona: "PUBLIC-VOICE",
      privateProfile: "PRIVATE-PROFILE",
    });
    expect(withTwin).toContain("GROUNDING");
    expect(withTwin).toContain("PUBLIC-VOICE");
    expect(withTwin).not.toContain("PRIVATE-PROFILE");
    expect(withTwin.indexOf("DIGITAL TWIN")).toBeLessThan(withTwin.indexOf("Audience mode: basic"));
  });
});
