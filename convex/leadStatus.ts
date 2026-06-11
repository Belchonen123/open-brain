import { v } from "convex/values";

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "consult_booked",
  "consult_done",
  "pilot",
  "implementation",
  "partner",
  "closed_won",
  "closed_lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type LegacyLeadStatus = "qualified" | "closed";

export const leadStatusValidator = v.union(
  v.literal("new"),
  v.literal("contacted"),
  v.literal("consult_booked"),
  v.literal("consult_done"),
  v.literal("pilot"),
  v.literal("implementation"),
  v.literal("partner"),
  v.literal("closed_won"),
  v.literal("closed_lost"),
  v.literal("qualified"),
  v.literal("closed"),
);

export const ACTIVE_LEAD_STATUSES = LEAD_STATUSES.filter(
  (status) => status !== "closed_lost" && status !== "closed_won",
);

const STATUS_LABELS: Record<LeadStatus | LegacyLeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  consult_booked: "Consult booked",
  consult_done: "Consult done",
  pilot: "Pilot",
  implementation: "Implementation",
  partner: "Partner",
  closed_won: "Closed · won",
  closed_lost: "Closed · lost",
  qualified: "Qualified (legacy)",
  closed: "Closed (legacy)",
};

export function statusLabel(status: LeadStatus | LegacyLeadStatus | string) {
  return STATUS_LABELS[status as LeadStatus] ?? status;
}

const STATUS_BADGE: Record<LeadStatus | LegacyLeadStatus, string> = {
  new: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-200",
  contacted:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300",
  consult_booked:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300",
  consult_done:
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-300",
  pilot:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  implementation:
    "border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/30 dark:text-green-300",
  partner:
    "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/30 dark:text-teal-200",
  closed_won:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200",
  closed_lost:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
  qualified:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300",
  closed:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
};

export function statusBadgeClass(status: LeadStatus | LegacyLeadStatus | string) {
  return STATUS_BADGE[status as LeadStatus] ?? "";
}

export function isLegacyStatus(status: string): status is LegacyLeadStatus {
  return status === "qualified" || status === "closed";
}

export function isClosedStatus(status: string) {
  return status === "closed_won" || status === "closed_lost" || status === "closed";
}
