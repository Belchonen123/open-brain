import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { logChange } from "./lib/audit";
import { requireAdmin } from "./lib/auth";
import { leadStatusValidator } from "./leadStatus";
import { HOT_LEAD_THRESHOLD, scoreLead } from "./leadScoring";

const leadPatchValidator = v.object({
  name: v.optional(v.union(v.string(), v.null())),
  email: v.optional(v.union(v.string(), v.null())),
  company: v.optional(v.union(v.string(), v.null())),
  interest: v.optional(v.union(v.string(), v.null())),
  projectType: v.optional(v.union(v.string(), v.null())),
  budgetSignal: v.optional(v.union(v.string(), v.null())),
  notes: v.optional(v.union(v.string(), v.null())),
});

const leadUpdatePatchValidator = v.object({
  name: v.optional(v.union(v.string(), v.null())),
  email: v.optional(v.union(v.string(), v.null())),
  company: v.optional(v.union(v.string(), v.null())),
  interest: v.optional(v.union(v.string(), v.null())),
  projectType: v.optional(v.union(v.string(), v.null())),
  budgetSignal: v.optional(v.union(v.string(), v.null())),
  notes: v.optional(v.union(v.string(), v.null())),
  nextFollowUpAt: v.optional(v.union(v.number(), v.null())),
  assignedTo: v.optional(v.union(v.string(), v.null())),
  tags: v.optional(v.array(v.string())),
  status: v.optional(leadStatusValidator),
});

type LeadPatch = {
  name?: string | null;
  email?: string | null;
  company?: string | null;
  interest?: string | null;
  projectType?: string | null;
  budgetSignal?: string | null;
  notes?: string | null;
};

type SanitizedLeadPatch = {
  name?: string;
  email?: string;
  company?: string;
  interest?: string;
  projectType?: string;
  budgetSignal?: string;
  notes?: string;
};

type LeadFields = Pick<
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
>;

type LeadStatus = Doc<"leads">["status"];

type LeadUpdatePatch = LeadPatch & {
  status?: LeadStatus;
  nextFollowUpAt?: number | null;
  assignedTo?: string | null;
  tags?: string[];
};

export const upsertFromConversation = mutation({
  args: {
    conversationId: v.id("conversations"),
    patch: leadPatchValidator,
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("leads")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .unique();
    const sanitizedPatch = sanitizePatch(args.patch);

    if (existing) {
      const before = existing;
      const merged = {
        ...pickLeadFields(existing),
        ...sanitizedPatch,
        status: existing.status,
      };
      const patch = {
        ...sanitizedPatch,
        score: scoreLead(merged),
        lastActivityAt: Date.now(),
      };

      await ctx.db.patch(existing._id, patch);
      const after = await ctx.db.get(existing._id);

      await logChange(ctx, {
        action: "lead.upsert",
        tableName: "leads",
        recordId: existing._id,
        before,
        after,
        proposedByModel: true,
        conversationId: args.conversationId,
      });

      maybeAlertHotLead(ctx, before.score, patch.score, existing._id);

      return existing._id;
    }

    const now = Date.now();
    const conversation = await ctx.db.get(args.conversationId);
    const source = conversation?.source;
    const initialScore = scoreLead({ ...sanitizedPatch, status: "new" });
    const leadId = await ctx.db.insert("leads", {
      conversationId: args.conversationId,
      ...sanitizedPatch,
      status: "new",
      score: initialScore,
      lastActivityAt: now,
      tags: [],
      source,
    });
    const after = await ctx.db.get(leadId);

    await logChange(ctx, {
      action: "lead.create",
      tableName: "leads",
      recordId: leadId,
      after,
      proposedByModel: true,
      conversationId: args.conversationId,
    });

    maybeAlertHotLead(ctx, 0, initialScore, leadId);

    return leadId;
  },
});

export const listLeads = query({
  args: {
    status: v.optional(leadStatusValidator),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const limit = Math.min(args.limit ?? 50, 100);
    const leads = args.status
      ? await ctx.db
        .query("leads")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .order("desc")
        .take(limit)
      : await ctx.db.query("leads").order("desc").take(limit);
    const activities = await ctx.db.query("leadActivities").collect();
    const counts = new Map<string, number>();

    for (const activity of activities) {
      counts.set(activity.leadId, (counts.get(activity.leadId) ?? 0) + 1);
    }

    return leads.map((lead) => ({
      ...lead,
      activityCount: counts.get(lead._id) ?? 0,
    }));
  },
});

export const getLeadByConversation = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db
      .query("leads")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .unique();
  },
});

export const getPublicLeadByConversation = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    const lead = await ctx.db
      .query("leads")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .unique();

    if (!lead) {
      return null;
    }

    return {
      _id: lead._id,
      name: lead.name,
      email: lead.email,
      company: lead.company,
      interest: lead.interest,
      projectType: lead.projectType,
      budgetSignal: lead.budgetSignal,
      status: lead.status,
      score: lead.score,
      lastActivityAt: lead.lastActivityAt,
    };
  },
});

export const getLead = query({
  args: {
    leadId: v.id("leads"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db.get(args.leadId);
  },
});

export const updateLead = mutation({
  args: {
    leadId: v.id("leads"),
    patch: leadUpdatePatchValidator,
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const identity = await ctx.auth.getUserIdentity();

    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      throw new Error("Lead not found.");
    }

    const sanitizedPatch = sanitizeUpdatePatch(args.patch);
    const merged = {
      ...pickLeadFields(lead),
      ...pickLeadFieldsFromPatch(sanitizedPatch),
      status: sanitizedPatch.status ?? lead.status,
    };
    const patch: Partial<Doc<"leads">> = {
      ...sanitizedPatch,
      score: scoreLead(merged),
    };

    await ctx.db.patch(args.leadId, patch);
    const after = await ctx.db.get(args.leadId);

    await logChange(ctx, {
      action: "lead.update",
      tableName: "leads",
      recordId: args.leadId,
      before: lead,
      after,
      proposedByModel: false,
      conversationId: conversationIdForAudit(lead),
      actorUserId: identity?.subject,
    });

    maybeAlertHotLead(ctx, lead.score, patch.score ?? lead.score, args.leadId);
    if (
      sanitizedPatch.status === "consult_done" &&
      lead.status !== "consult_done"
    ) {
      await ctx.scheduler.runAfter(
        0,
        internal.notifications._autoFollowUpOnConsultDone,
        {
          leadId: args.leadId,
          actorUserId: identity?.subject ?? "operator",
        },
      );
    }

    return args.leadId;
  },
});

function sanitizePatch(patch: LeadPatch) {
  const sanitized: SanitizedLeadPatch = {};

  for (const key of Object.keys(patch) as Array<keyof LeadPatch>) {
    const value = patch[key];

    if (typeof value !== "string") {
      continue;
    }

    const trimmed = value.trim();

    if (trimmed.length > 0) {
      sanitized[key] = trimmed;
    }
  }

  return sanitized;
}

function sanitizeUpdatePatch(patch: LeadUpdatePatch) {
  const sanitized: Partial<LeadFields & { status: LeadStatus }> = {};

  for (const key of Object.keys(patch) as Array<keyof LeadUpdatePatch>) {
    const value = patch[key];

    if (key === "status") {
      sanitized.status = value as LeadStatus;
      continue;
    }

    if (key === "nextFollowUpAt") {
      sanitized.nextFollowUpAt =
        typeof value === "number" && Number.isFinite(value) ? value : undefined;
      continue;
    }

    if (key === "tags") {
      sanitized.tags = Array.isArray(value)
        ? value.filter(
            (tag): tag is string =>
              typeof tag === "string" && tag.trim().length > 0,
          )
        : undefined;
      continue;
    }

    if (value === null) {
      sanitized[key] = undefined;
      continue;
    }

    if (typeof value !== "string") {
      continue;
    }

    const trimmed = value.trim();
    sanitized[key] = trimmed.length > 0 ? trimmed : undefined;
  }

  return sanitized;
}

function pickLeadFieldsFromPatch(
  patch: Partial<LeadFields & { status: LeadStatus }>,
) {
  return {
    name: patch.name,
    email: patch.email,
    company: patch.company,
    interest: patch.interest,
    projectType: patch.projectType,
    budgetSignal: patch.budgetSignal,
    notes: patch.notes,
    nextFollowUpAt: patch.nextFollowUpAt,
    assignedTo: patch.assignedTo,
    tags: patch.tags,
  };
}

function pickLeadFields(lead: LeadFields) {
  return {
    name: lead.name,
    email: lead.email,
    company: lead.company,
    interest: lead.interest,
    projectType: lead.projectType,
    budgetSignal: lead.budgetSignal,
    notes: lead.notes,
    nextFollowUpAt: lead.nextFollowUpAt,
    assignedTo: lead.assignedTo,
    tags: lead.tags,
  };
}

function maybeAlertHotLead(
  ctx: MutationCtx,
  beforeScore: number,
  afterScore: number,
  leadId: Id<"leads">,
) {
  if (afterScore < HOT_LEAD_THRESHOLD) return;
  if (beforeScore >= HOT_LEAD_THRESHOLD) return;
  void ctx.scheduler.runAfter(0, internal.notifications.alertHotLead, {
    leadId,
  });
}

function conversationIdForAudit(lead: Doc<"leads">) {
  return lead.conversationId.startsWith("manual:")
    ? undefined
    : (lead.conversationId as Id<"conversations">);
}
