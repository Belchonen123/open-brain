import type { Id } from "@/convex/_generated/dataModel";

export type LeadPatch = {
  name?: string | null;
  email?: string | null;
  company?: string | null;
  interest?: string | null;
  projectType?: string | null;
  budgetSignal?: string | null;
  notes?: string | null;
};

export type LeadStatus =
  | "new"
  | "contacted"
  | "consult_booked"
  | "consult_done"
  | "pilot"
  | "implementation"
  | "partner"
  | "closed_won"
  | "closed_lost"
  | "qualified"
  | "closed";

export const LEAD_STATUS_VALUES: ReadonlyArray<LeadStatus> = [
  "new",
  "contacted",
  "consult_booked",
  "consult_done",
  "pilot",
  "implementation",
  "partner",
  "closed_won",
  "closed_lost",
  "qualified",
  "closed",
];

export type FindLeadsInput = {
  query?: string;
  status?: LeadStatus;
  minScore?: number;
  daysAgo?: number;
  limit?: number;
};

export type WritableToolName = "update_lead" | "create_lead" | "add_activity";

export function sanitizeLeadPatch(input: unknown): LeadPatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  const source = input as Record<string, unknown>;
  const patch: LeadPatch = {};
  const fields: Array<keyof LeadPatch> = [
    "name",
    "email",
    "company",
    "interest",
    "projectType",
    "budgetSignal",
    "notes",
  ];

  for (const field of fields) {
    const value = source[field];

    if (typeof value === "string" && value.trim()) {
      patch[field] = value.trim();
    }
  }

  return patch;
}

export function sanitizeFindLeadsInput(input: unknown): FindLeadsInput {
  const source = objectInput(input);
  const args: FindLeadsInput = {};
  const query = stringField(source, "query");
  const status = leadStatusField(source, "status");
  const minScore = numberField(source, "minScore");
  const daysAgo = numberField(source, "daysAgo");
  const limit = numberField(source, "limit");

  if (query) args.query = query;
  if (status) args.status = status;
  if (typeof minScore === "number") args.minScore = minScore;
  if (typeof daysAgo === "number") args.daysAgo = daysAgo;
  if (typeof limit === "number") args.limit = limit;

  return args;
}

export function sanitizeGetLeadInput(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  return {
    leadId: leadId as Id<"leads">,
  };
}

export function sanitizeSearchConversationsInput(input: unknown) {
  const source = objectInput(input);
  const query = stringField(source, "query");

  if (!query) {
    throw new Error("query is required.");
  }

  return {
    query,
    limit: numberField(source, "limit"),
  };
}

export function sanitizeSearchNewsInput(input: unknown) {
  const source = objectInput(input);
  return {
    query: stringField(source, "query") ?? "",
    category: stringField(source, "category"),
    sourceSlug: stringField(source, "sourceSlug"),
    limit: numberField(source, "limit"),
  };
}

export function sanitizeSummarizeLeadActivityInput(input: unknown) {
  const source = objectInput(input);

  return {
    daysAgo: numberField(source, "daysAgo"),
  };
}

export function sanitizeFindDocumentChunksInput(input: unknown) {
  const source = objectInput(input);
  const query = stringField(source, "query");

  if (!query) {
    throw new Error("query is required.");
  }

  return {
    query,
    k: numberField(source, "k"),
  };
}

export function sanitizeWriteProposal(toolName: WritableToolName, input: unknown) {
  switch (toolName) {
    case "update_lead":
      return sanitizeUpdateLeadProposal(input);
    case "create_lead":
      return sanitizeCreateLeadProposal(input);
    case "add_activity":
      return sanitizeAddActivityProposal(input);
  }
}

export function sanitizeUpdateLeadProposal(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");
  const humanSummary = requiredHumanSummary(source);

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  return {
    humanSummary,
    args: {
      leadId,
      patch: sanitizeLeadWritePatch(objectInput(source.patch)),
    },
  };
}

export function sanitizeCreateLeadProposal(input: unknown) {
  const source = objectInput(input);

  return {
    humanSummary: requiredHumanSummary(source),
    args: sanitizeLeadWritePatch(source),
  };
}

export function sanitizeAddActivityProposal(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");
  const kind = activityKindField(source, "kind");
  const content = stringField(source, "content");

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  if (!kind) {
    throw new Error("kind is required.");
  }

  if (!content) {
    throw new Error("content is required.");
  }

  return {
    humanSummary: requiredHumanSummary(source),
    args: {
      leadId,
      kind,
      content,
      metadata: source.metadata,
      occurredAt: numberField(source, "occurredAt"),
    },
  };
}

export function sanitizeLeadWritePatch(source: Record<string, unknown>) {
  const patch: Record<string, unknown> = {};

  for (const field of [
    "name",
    "email",
    "company",
    "interest",
    "projectType",
    "budgetSignal",
    "notes",
    "assignedTo",
  ]) {
    const value = stringField(source, field);

    if (value) {
      patch[field] = value;
    }
  }

  const status = leadStatusField(source, "status");
  const nextFollowUpAt = numberField(source, "nextFollowUpAt");

  if (status) patch.status = status;
  if (typeof nextFollowUpAt === "number") patch.nextFollowUpAt = nextFollowUpAt;
  if (Array.isArray(source.tags)) {
    patch.tags = source.tags.filter(
      (tag): tag is string => typeof tag === "string" && tag.trim().length > 0,
    );
  }

  return patch;
}

export function requiredHumanSummary(source: Record<string, unknown>) {
  const humanSummary = stringField(source, "humanSummary");

  if (!humanSummary) {
    throw new Error("humanSummary is required.");
  }

  return humanSummary;
}

export function objectInput(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  return input as Record<string, unknown>;
}

export function stringField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function numberField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export function leadStatusField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  if (typeof value === "string" && (LEAD_STATUS_VALUES as ReadonlyArray<string>).includes(value)) {
    return value as LeadStatus;
  }

  return undefined;
}

export function activityKindField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  if (
    value === "note" ||
    value === "email" ||
    value === "call" ||
    value === "status_change" ||
    value === "follow_up" ||
    value === "assignment" ||
    value === "model_update"
  ) {
    return value;
  }

  return undefined;
}

export function sanitizeAudienceMode(input: unknown): "auto" | "basic" | "technical" {
  return input === "basic" || input === "technical" || input === "auto"
    ? input
    : "auto";
}
