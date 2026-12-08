import { describe, expect, it } from "vitest";

import {
  MAX_PUBLIC_PERSONA_CHARS,
  TWIN_FIELD_IDS,
  mapAirtableTwin,
  mergeTwinUpdate,
  publicPersonaOf,
  setWithdrawn,
  type StoredTwin,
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

describe("public persona withdrawal (M-0560)", () => {
  const NOW = 1_000;

  function publish(text: string, existing?: StoredTwin | null, now = NOW) {
    return mergeTwinUpdate(existing ?? null, { publicPersona: text, source: "airtable" }, now);
  }

  it("publish -> withdraw -> the public query returns nothing", () => {
    const published = publish("APPROVED-WORDING");
    expect(publicPersonaOf(published)).toBe("APPROVED-WORDING");

    const withdrawn = setWithdrawn(published, true, NOW + 1);
    expect(withdrawn.publicWithdrawnAt).toBe(NOW + 1);
    expect(publicPersonaOf(withdrawn)).toBeNull();
  });

  it("a later sync does not quietly republish withdrawn wording", () => {
    const withdrawn = setWithdrawn(publish("OLD-WORDING"), true, NOW + 1);
    const synced = publish("NEW-WORDING", withdrawn, NOW + 2);
    expect(synced.publicPersona).toBe("NEW-WORDING");
    expect(synced.publicWithdrawnAt).toBe(NOW + 1);
    expect(publicPersonaOf(synced)).toBeNull();
  });

  it("republishing shows the latest stored wording again", () => {
    const withdrawn = setWithdrawn(publish("OLD-WORDING"), true, NOW + 1);
    const synced = publish("NEW-WORDING", withdrawn, NOW + 2);
    const republished = setWithdrawn(synced, false, NOW + 3);
    expect(republished.publicWithdrawnAt).toBeUndefined();
    expect(publicPersonaOf(republished)).toBe("NEW-WORDING");
  });

  it("an empty or failed read keeps the last good copy (transient failure)", () => {
    const published = publish("GOOD-WORDING");
    const afterEmpty = mergeTwinUpdate(published, { publicPersona: "", source: "airtable" }, NOW + 5);
    expect(publicPersonaOf(afterEmpty)).toBe("GOOD-WORDING");
  });

  it("nothing is public before anything is stored, or when the text is blank", () => {
    expect(publicPersonaOf(null)).toBeNull();
    expect(publicPersonaOf({ ...publish("x"), publicPersona: "   " })).toBeNull();
  });
});
