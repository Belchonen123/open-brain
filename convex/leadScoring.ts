import type { LeadStatus } from "./leadStatus";

export const INTENT_KEYWORDS = [
  "healthcare",
  "homecare",
  "medicaid",
  "billing",
  "compliance",
] as const;

const INTENT_STATUSES: ReadonlyArray<LeadStatus | string> = [
  "consult_booked",
  "consult_done",
  "pilot",
  "implementation",
  "partner",
  "closed_won",
];

const BUDGET_NUMBER_PATTERN =
  /(\$\s?\d[\d,]*(?:k|m)?|\b\d[\d,]*(?:k|m)?\s?(?:dollars|usd)?\b|\b\d+\s?-\s?\d+\b)/i;

type ScoreableLead = {
  name?: string | null;
  email?: string | null;
  company?: string | null;
  interest?: string | null;
  projectType?: string | null;
  budgetSignal?: string | null;
  notes?: string | null;
  status?: string | null;
};

const HOT_LEAD_THRESHOLD = 60;

export function scoreLead(lead: ScoreableLead) {
  let completeness = 0;
  if (lead.email) completeness += 15;
  if (lead.name) completeness += 5;
  if (lead.company) completeness += 5;
  if (lead.interest) completeness += 5;
  if (lead.projectType) completeness += 5;
  if (lead.budgetSignal) completeness += 5;

  let intent = 0;
  if (lead.budgetSignal && BUDGET_NUMBER_PATTERN.test(lead.budgetSignal)) {
    intent += 15;
  }
  const hay = [lead.interest, lead.projectType].filter(Boolean).join(" ").toLowerCase();
  if (hay && INTENT_KEYWORDS.some((keyword) => hay.includes(keyword))) {
    intent += 20;
  }
  if (lead.status && INTENT_STATUSES.includes(lead.status)) {
    intent += 25;
  }

  return Math.min(completeness + intent, 100);
}

export function isHotLead(score: number) {
  return score >= HOT_LEAD_THRESHOLD;
}

export { HOT_LEAD_THRESHOLD };
