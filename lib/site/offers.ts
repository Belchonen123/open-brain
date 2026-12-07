// The four offer cards on the home page and what each button does.
//
// A button must always do something on the visitor's screen. A mailto link opened in a new tab
// does nothing on a computer with no mail app set up, so the cards never use one: each button
// puts a question about that offer into the chat, which is the product and already takes down
// contact details. Only the free consultation goes to the booking calendar, and only when a
// calendar address is configured.

export type OfferTier = {
  name: string;
  tagline: string;
  cta: string;
  prompt: string;
};

export const offerTiers: OfferTier[] = [
  {
    name: "Free Consultation",
    tagline: "30 minutes. We find the leak.",
    cta: "Book the call",
    prompt: "I'd like to book the free 30-minute consultation. What do you need from me?",
  },
  {
    name: "Paid Pilot",
    tagline: "Fixed fee, fixed scope, two weeks.",
    cta: "Scope a pilot",
    prompt: "I'm interested in a paid pilot. How does the two-week, fixed-scope pilot work, and what would we scope first?",
  },
  {
    name: "Implementation",
    tagline:
      "Intake automation, billing reconciliation, document generation, voice agents.",
    cta: "Plan the build",
    prompt: "I'd like to plan an implementation build. What do you need to know about my operation to get started?",
  },
  {
    name: "Partnership",
    tagline: "By invitation, after a successful engagement.",
    cta: "Ask about partnership",
    prompt: "How does a partnership work after a successful engagement?",
  },
];

export type OfferAction =
  | { kind: "calendar"; href: string }
  | { kind: "chat"; prompt: string };

const isWebAddress = (value: string | undefined | null): value is string =>
  /^https?:\/\/\S+$/i.test((value ?? "").trim());

export function offerAction(tier: OfferTier, calendarUrl?: string | null): OfferAction {
  if (tier.name === "Free Consultation" && isWebAddress(calendarUrl)) {
    return { kind: "calendar", href: calendarUrl.trim() };
  }
  return { kind: "chat", prompt: tier.prompt };
}

/** Subject line for the "or email" fallback link, so each offer's email says which offer it is. */
export function offerEmailHref(tier: OfferTier, email: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(tier.name)}`;
}

/** New-tab attributes for web links only. A mailto link in a new tab leaves a blank tab behind. */
export function externalLinkProps(href: string): { target?: "_blank"; rel?: "noreferrer" } {
  return isWebAddress(href) ? { target: "_blank", rel: "noreferrer" } : {};
}
