import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { logChange } from "./lib/audit";
import { requireAdmin } from "./lib/auth";

const leadStatusValidator = v.union(
  v.literal("new"),
  v.literal("contacted"),
  v.literal("qualified"),
  v.literal("closed"),
);

const activityKindValidator = v.union(
  v.literal("note"),
  v.literal("email"),
  v.literal("call"),
  v.literal("status_change"),
  v.literal("follow_up"),
  v.literal("assignment"),
  v.literal("model_update"),
);

const leadPatchValidator = v.object({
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
});

const PENDING_WRITE_TTL_MS = 5 * 60 * 1000;

export const getLeadDetail: ReturnType<typeof query> = query({
  args: {
    leadId: v.id("leads"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      return null;
    }

    const activities = await ctx.db
      .query("leadActivities")
      .withIndex("by_lead", (q) => q.eq("leadId", args.leadId))
      .order("desc")
      .collect();
    const auditLogs = await ctx.db
      .query("auditLog")
      .withIndex("by_record", (q) =>
        q.eq("tableName", "leads").eq("recordId", args.leadId),
      )
      .order("desc")
      .collect();
    const conversationId = conversationIdForAudit(lead);
    const conversation = conversationId ? await ctx.db.get(conversationId) : null;
    const messages = conversationId
      ? await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conversationId),
          )
          .order("asc")
          .take(50)
      : [];

    return {
      lead,
      activities,
      auditLogs,
      conversation,
      messages,
    };
  },
});

export const proposeLeadUpdate: ReturnType<typeof mutation> = mutation({
  args: {
    leadId: v.id("leads"),
    patch: leadPatchValidator,
    humanSummary: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);
    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      throw new ConvexError("Lead not found");
    }

    const now = Date.now();
    const pendingWriteId = await ctx.db.insert("pendingWrites", {
      conversationId: conversationIdForAudit(lead),
      tool: "update_lead",
      args: {
        leadId: args.leadId,
        patch: args.patch,
      },
      humanSummary: args.humanSummary,
      status: "pending",
      actorUserId: identity.subject,
      createdAt: now,
      expiresAt: now + PENDING_WRITE_TTL_MS,
    });
    const after = await ctx.db.get(pendingWriteId);

    await logChange(ctx, {
      action: "pending_write_proposed",
      tableName: "pendingWrites",
      recordId: pendingWriteId,
      after,
      proposedByModel: false,
      conversationId: conversationIdForAudit(lead),
      actorUserId: identity.subject,
    });

    return pendingWriteId;
  },
});

export const addActivityManual: ReturnType<typeof mutation> = mutation({
  args: {
    leadId: v.id("leads"),
    kind: activityKindValidator,
    content: v.string(),
    metadata: v.optional(v.any()),
    occurredAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);

    return await ctx.runMutation(internal.crm.applyAddActivity, {
      leadId: args.leadId,
      kind: args.kind,
      content: args.content,
      metadata: args.metadata,
      occurredAt: args.occurredAt,
      actorUserId: identity.subject,
      createdBy: `operator:${identity.subject}`,
      proposedByModel: false,
    });
  },
});

function conversationIdForAudit(lead: Doc<"leads">) {
  return lead.conversationId.startsWith("manual:")
    ? undefined
    : (lead.conversationId as Id<"conversations">);
}
