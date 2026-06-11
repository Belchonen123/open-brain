import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action, internalMutation } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { logChange } from "./lib/audit";
import { requireAdmin } from "./lib/auth";
import { LEAD_STATUSES, leadStatusValidator } from "./leadStatus";
import { HOT_LEAD_THRESHOLD, scoreLead } from "./leadScoring";

function clampLimit(
  requestedLimit: number | undefined,
  defaultLimit: number,
  maxLimit: number,
) {
  if (typeof requestedLimit !== "number" || !Number.isFinite(requestedLimit)) {
    return defaultLimit;
  }

  return Math.min(Math.max(Math.floor(requestedLimit), 1), maxLimit);
}

export const findLeads: ReturnType<typeof action> = action({
  args: {
    query: v.optional(v.string()),
    status: v.optional(leadStatusValidator),
    minScore: v.optional(v.number()),
    daysAgo: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.runQuery(internal.crmHelpers.findLeads, args);
  },
});

export const getLead: ReturnType<typeof action> = action({
  args: {
    leadId: v.id("leads"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.runQuery(internal.crmHelpers.getLead, args);
  },
});

export const searchConversations: ReturnType<typeof action> = action({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.runQuery(internal.crmHelpers.searchConversations, args);
  },
});

export const summarizeLeadActivity: ReturnType<typeof action> = action({
  args: {
    daysAgo: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.runQuery(internal.crmHelpers.summarizeLeadActivity, args);
  },
});

export const findDocumentChunks: ReturnType<typeof action> = action({
  args: {
    query: v.string(),
    k: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.runAction(api.retrieval.hybridSearch, {
      query: args.query,
      k: clampLimit(args.k, 8, 25),
    });
  },
});

export const applyUpdateLead = internalMutation({
  args: {
    leadId: v.id("leads"),
    patch: v.object({
      status: v.optional(leadStatusValidator),
      name: v.optional(v.string()),
      email: v.optional(v.string()),
      company: v.optional(v.string()),
      interest: v.optional(v.string()),
      projectType: v.optional(v.string()),
      budgetSignal: v.optional(v.string()),
      notes: v.optional(v.string()),
      tags: v.optional(v.array(v.string())),
      nextFollowUpAt: v.optional(v.number()),
      assignedTo: v.optional(v.string()),
    }),
    actorUserId: v.string(),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      throw new Error("Lead not found.");
    }

    const merged = {
      name: args.patch.name ?? lead.name,
      email: args.patch.email ?? lead.email,
      company: args.patch.company ?? lead.company,
      interest: args.patch.interest ?? lead.interest,
      projectType: args.patch.projectType ?? lead.projectType,
      budgetSignal: args.patch.budgetSignal ?? lead.budgetSignal,
      notes: args.patch.notes ?? lead.notes,
      status: args.patch.status ?? lead.status,
    };
    const patch = {
      ...args.patch,
      score: scoreLead(merged),
      lastActivityAt: Date.now(),
    };

    await ctx.db.patch(args.leadId, patch);
    const after = await ctx.db.get(args.leadId);
    if (
      patch.score >= HOT_LEAD_THRESHOLD &&
      lead.score < HOT_LEAD_THRESHOLD
    ) {
      void ctx.scheduler.runAfter(0, internal.notifications.alertHotLead, {
        leadId: args.leadId,
      });
    }
    if (
      args.patch.status === "consult_done" &&
      lead.status !== "consult_done"
    ) {
      await ctx.scheduler.runAfter(
        0,
        internal.notifications._autoFollowUpOnConsultDone,
        {
          leadId: args.leadId,
          actorUserId: args.actorUserId,
        },
      );
    }
    const updatedFields = Object.keys(args.patch);
    const activityId = await ctx.db.insert("leadActivities", {
      leadId: args.leadId,
      conversationId: args.conversationId ?? conversationIdForAudit(lead),
      kind: "model_update",
      summary: `Updated lead fields: ${updatedFields.join(", ") || "lead"}`,
      body: JSON.stringify(args.patch, null, 2),
      occurredAt: patch.lastActivityAt,
      createdBy: `bot:via:${args.actorUserId}`,
      metadata: {
        patch: args.patch,
      },
    });

    await logChange(ctx, {
      action: "crm.apply_update_lead",
      tableName: "leads",
      recordId: args.leadId,
      before: lead,
      after,
      proposedByModel: true,
      conversationId: args.conversationId ?? conversationIdForAudit(lead),
      actorUserId: args.actorUserId,
    });
    await logChange(ctx, {
      action: "crm.apply_update_lead_activity",
      tableName: "leadActivities",
      recordId: activityId,
      after: await ctx.db.get(activityId),
      proposedByModel: true,
      conversationId: args.conversationId ?? conversationIdForAudit(lead),
      actorUserId: args.actorUserId,
    });

    return args.leadId;
  },
});

export const applyCreateLead = internalMutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    company: v.optional(v.string()),
    interest: v.optional(v.string()),
    projectType: v.optional(v.string()),
    budgetSignal: v.optional(v.string()),
    notes: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    status: v.optional(leadStatusValidator),
    actorUserId: v.string(),
  },
  handler: async (ctx, args) => {
    if (args.email) {
      const existing = await ctx.db
        .query("leads")
        .withIndex("by_email", (q) => q.eq("email", args.email))
        .filter((q) => q.neq(q.field("status"), "closed"))
        .first();

      if (existing) {
        return {
          duplicate: true,
          leadId: existing._id,
        };
      }
    }

    const leadFields = sanitizeLeadPatch(args);
    const now = Date.now();
    const initialScore = scoreLead(leadFields);
    const leadId = await ctx.db.insert("leads", {
      conversationId: `manual:${args.actorUserId}`,
      ...leadFields,
      status: leadFields.status ?? "new",
      score: initialScore,
      lastActivityAt: now,
      tags: leadFields.tags ?? [],
    });
    const after = await ctx.db.get(leadId);
    if (initialScore >= HOT_LEAD_THRESHOLD) {
      void ctx.scheduler.runAfter(0, internal.notifications.alertHotLead, {
        leadId,
      });
    }

    await logChange(ctx, {
      action: "crm.apply_create_lead",
      tableName: "leads",
      recordId: leadId,
      after,
      proposedByModel: true,
      actorUserId: args.actorUserId,
    });

    return {
      duplicate: false,
      leadId,
    };
  },
});

export const applyAddActivity = internalMutation({
  args: {
    leadId: v.id("leads"),
    kind: v.union(
      v.literal("note"),
      v.literal("email"),
      v.literal("call"),
      v.literal("status_change"),
      v.literal("follow_up"),
      v.literal("assignment"),
      v.literal("model_update"),
    ),
    content: v.string(),
    metadata: v.optional(v.any()),
    occurredAt: v.optional(v.number()),
    actorUserId: v.string(),
    createdBy: v.optional(v.string()),
    proposedByModel: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      throw new Error("Lead not found.");
    }

    const now = Date.now();
    const activityId = await ctx.db.insert("leadActivities", {
      leadId: args.leadId,
      conversationId: conversationIdForAudit(lead),
      kind: args.kind,
      summary: args.content,
      body: args.content,
      occurredAt: args.occurredAt ?? now,
      createdBy: args.createdBy ?? `bot:via:${args.actorUserId}`,
      metadata: args.metadata,
    });
    const after = await ctx.db.get(activityId);
    const beforeLead = lead;

    await ctx.db.patch(args.leadId, {
      lastActivityAt: now,
    });

    await logChange(ctx, {
      action: "crm.apply_add_activity",
      tableName: "leadActivities",
      recordId: activityId,
      after,
      proposedByModel: args.proposedByModel ?? true,
      conversationId: conversationIdForAudit(lead),
      actorUserId: args.actorUserId,
    });
    await logChange(ctx, {
      action: "crm.touch_lead_activity",
      tableName: "leads",
      recordId: args.leadId,
      before: beforeLead,
      after: await ctx.db.get(args.leadId),
      proposedByModel: args.proposedByModel ?? true,
      conversationId: conversationIdForAudit(lead),
      actorUserId: args.actorUserId,
    });

    return activityId;
  },
});

type LeadPatch = Partial<
  Pick<
    Doc<"leads">,
    | "name"
    | "email"
    | "company"
    | "interest"
    | "projectType"
    | "budgetSignal"
    | "notes"
    | "nextFollowUpAt"
    | "assignedTo"
    | "tags"
    | "status"
    | "score"
  >
>;

function sanitizeLeadPatch(source: Record<string, unknown>): LeadPatch {
  const patch: LeadPatch = {};

  for (const field of [
    "name",
    "email",
    "company",
    "interest",
    "projectType",
    "budgetSignal",
    "notes",
    "assignedTo",
  ] as const) {
    const value = stringField(source, field);

    if (value) {
      patch[field] = value;
    }
  }

  const status = leadStatusField(source, "status");
  const nextFollowUpAt = numberField(source, "nextFollowUpAt");
  const score = numberField(source, "score");
  const tags = source.tags;

  if (status) patch.status = status;
  if (typeof nextFollowUpAt === "number") patch.nextFollowUpAt = nextFollowUpAt;
  if (typeof score === "number") patch.score = score;
  if (Array.isArray(tags)) {
    patch.tags = tags.filter(
      (tag): tag is string => typeof tag === "string" && tag.trim().length > 0,
    );
  }

  return patch;
}

function stringField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function leadStatusField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  if (typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value)) {
    return value as (typeof LEAD_STATUSES)[number];
  }

  return undefined;
}

function conversationIdForAudit(lead: Doc<"leads">) {
  return lead.conversationId.startsWith("manual:")
    ? undefined
    : (lead.conversationId as Id<"conversations">);
}
