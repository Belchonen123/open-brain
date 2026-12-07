import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { externalLinkProps, offerAction, offerEmailHref, offerTiers } from "@/lib/site/offers";

const CAL = "https://cal.example.com/ben/consult";

describe("offer buttons", () => {
  it("has the four offers, each with its own question for the chat", () => {
    expect(offerTiers.map((t) => t.cta)).toEqual([
      "Book the call",
      "Scope a pilot",
      "Plan the build",
      "Ask about partnership",
    ]);
    expect(new Set(offerTiers.map((t) => t.prompt)).size).toBe(4);
  });

  it("with no calendar set, every button opens the chat and none is a mail link", () => {
    for (const tier of offerTiers) {
      for (const cal of [undefined, null, "", "   "]) {
        expect(offerAction(tier, cal)).toEqual({ kind: "chat", prompt: tier.prompt });
      }
    }
  });

  it("with a calendar set, only the free consultation goes to it", () => {
    const [consult, ...rest] = offerTiers;
    expect(offerAction(consult, ` ${CAL} `)).toEqual({ kind: "calendar", href: CAL });
    for (const tier of rest) expect(offerAction(tier, CAL).kind).toBe("chat");
  });

  it("does not treat a mail link or a script as a calendar address", () => {
    for (const bad of ["mailto:a@b.co", "javascript:alert(1)", "cal.example.com"]) {
      expect(offerAction(offerTiers[0], bad).kind).toBe("chat");
    }
  });

  it("gives each offer's email its own subject", () => {
    const subjects = offerTiers.map((t) => offerEmailHref(t, "a@b.co"));
    expect(new Set(subjects).size).toBe(4);
    expect(subjects[1]).toBe("mailto:a@b.co?subject=Paid%20Pilot");
  });

  it("opens web links in a new tab and mail links in place", () => {
    expect(externalLinkProps(CAL)).toEqual({ target: "_blank", rel: "noreferrer" });
    expect(externalLinkProps("mailto:a@b.co?subject=x")).toEqual({});
  });
});

describe("home page wiring", () => {
  const read = (file: string) => readFileSync(path.resolve(__dirname, "..", file), "utf8");

  it("no page opens a mail link in a new tab", () => {
    for (const file of ["app/home-hero.tsx", "components/site/top-nav.tsx", "components/site/footer.tsx"]) {
      const source = read(file);
      const anchors = source.match(/<a\b[\s\S]*?>/g) ?? [];
      for (const a of anchors) {
        if (/CONSULTATION_HREF|consultationHref|mailto:/.test(a)) {
          expect(a, `${file}: ${a}`).not.toMatch(/target="_blank"/);
        }
      }
    }
  });

  it("the offer cards use the shared offer logic", () => {
    const source = read("app/home-hero.tsx");
    expect(source).toMatch(/offerAction\(/);
    expect(source).not.toMatch(/const offerTiers = \[/);
  });
});
