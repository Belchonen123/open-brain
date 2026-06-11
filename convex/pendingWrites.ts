import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { logChange } from "./lib/audit";
import { requireAdmin } from "./lib/auth";
import { LEAD_STATUSES, type LeadStatus } from "./leadStatus";

const PENDING_WRITE_TTL_MS = 5 * 60 * 1000;

const writableToolValidator = v.union(
  v.literal("update_lead"),
  v.literal("create_lead"),
  v.literal("add_activity"),
);

type ActivityKind =
  | "note"
  | "email"
  | "call"
  | "status_change"
  | "follow_up"
  | "assignment"
  | "model_update";

type DispatchResult = {
  resultId: string;
  duplicate?: boolean;
  leadId?: Id<"leads">;
};

export const proposeWrite: ReturnType<typeof internalMutation> =
  internalMutation({
  args: {
    tool: writableToolValidator,
    args: v.any(),
    humanSummary: v.string(),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);
    const now = Date.now();
    const pendingWriteId = await ctx.db.insert("pendingWrites", {
      conversationId: args.conversationId,
      tool: args.tool,
      args: args.args,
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
      proposedByModel: true,
      conversationId: args.conversationId,
      actorUserId: identity.subject,
    });

    return pendingWriteId;
  },
  });

export const proposeWriteFromChat: ReturnType<typeof mutation> = mutation({
  args: {
    tool: writableToolValidator,
    args: v.any(),
    humanSummary: v.string(),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);
    const now = Date.now();
    const pendingWriteId = await ctx.db.insert("pendingWrites", {
      conversationId: args.conversationId,
      tool: args.tool,
      args: args.args,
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
      proposedByModel: true,
      conversationId: args.conversationId,
      actorUserId: identity.subject,
    });

    return pendingWriteId;
  },
});

export const confirmPendingWrite: ReturnType<typeof mutation> = mutation({
  args: {
    pendingWriteId: v.id("pendingWrites"),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);
    const pendingWrite = await ctx.db.get(args.pendingWriteId);

    if (!pendingWrite) {
      throw new ConvexError("Pending write not found");
    }

    if (pendingWrite.status !== "pending") {
      throw new ConvexError("Pending write is not pending");
    }

    if (pendingWrite.expiresAt <= Date.now()) {
      throw new ConvexError("Pending write has expired");
    }

    if (pendingWrite.actorUserId !== identity.subject) {
      throw new ConvexError("Pending write belongs to another actor");
    }

    const result = await dispatchPendingWrite(ctx, {
      tool: pendingWrite.tool,
      args: pendingWrite.args,
      pendingWriteId: args.pendingWriteId,
      actorUserId: identity.subject,
      conversationId: pendingWrite.conversationId,
    });
    const before = pendingWrite;

    await ctx.db.patch(args.pendingWriteId, {
      status: "confirmed",
      resultId: result.resultId,
      resolvedAt: Date.now(),
    });
    const after = await ctx.db.get(args.pendingWriteId);

    await logChange(ctx, {
      action: "pending_write_confirmed",
      tableName: "pendingWrites",
      recordId: args.pendingWriteId,
      before,
      after,
      proposedByModel: true,
      conversationId: pendingWrite.conversationId,
      actorUserId: identity.subject,
    });

    return {
      ok: true,
      resultId: result.resultId,
      duplicate: result.duplicate,
      leadId: result.leadId,
      tool: pendingWrite.tool,
    };
  },
});

export const rejectPendingWrite: ReturnType<typeof mutation> = mutation({
  args: {
    pendingWriteId: v.id("pendingWrites"),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await requireAdmin(ctx);
    const pendingWrite = await ctx.db.get(args.pendingWriteId);

    if (!pendingWrite) {
      throw new ConvexError("Pending write not found");
    }

    if (pendingWrite.actorUserId !== identity.subject) {
      throw new ConvexError("Pending write belongs to another actor");
    }

    const before = pendingWrite;

    await ctx.db.patch(args.pendingWriteId, {
      status: "rejected",
      reason: args.reason,
      resolvedAt: Date.now(),
    });
    const after = await ctx.db.get(args.pendingWriteId);

    await logChange(ctx, {
      action: "proposed_write_rejected",
      tableName: "pendingWrites",
      recordId: args.pendingWriteId,
      before,
      after,
      proposedByModel: true,
      conversationId: pendingWrite.conversationId,
      actorUserId: identity.subject,
    });

    return {
      ok: true,
    };
  },
});

export const listPendingWritesForConversation: ReturnType<typeof query> = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const now = Date.now();

    return await ctx.db
      .query("pendingWrites")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .filter((q) =>
        q.and(
          q.eq(q.field("status"), "pending"),
          q.gt(q.field("expiresAt"), now),
        ),
      )
      .order("desc")
      .collect();
  },
});

export const expireOldPendingWrites: ReturnType<typeof internalAction> =
  internalAction({
  args: {},
  handler: async (ctx) => {
    return await ctx.runMutation(
      internal.pendingWrites._expireOldPendingWrites,
      {},
    );
  },
  });

export const _expireOldPendingWrites: ReturnType<typeof internalMutation> =
  internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const expiredWrites = await ctx.db
      .query("pendingWrites")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .filter((q) => q.lte(q.field("expiresAt"), now))
      .collect();

    for (const pendingWrite of expiredWrites) {
      await ctx.db.patch(pendingWrite._id, {
        status: "expired",
        resolvedAt: now,
      });

      await logChange(ctx, {
        action: "pending_write_expired",
        tableName: "pendingWrites",
        recordId: pendingWrite._id,
        before: pendingWrite,
        after: await ctx.db.get(pendingWrite._id),
        proposedByModel: true,
        conversationId: pendingWrite.conversationId,
        actorUserId: pendingWrite.actorUserId,
      });
    }

    return {
      expired: expiredWrites.length,
    };
  },
  });

async function dispatchPendingWrite(
  ctx: MutationCtx,
  args: {
    tool: string;
    args: unknown;
    pendingWriteId: Id<"pendingWrites">;
    actorUserId: string;
    conversationId?: Id<"conversations">;
  },
): Promise<DispatchResult> {
  switch (args.tool) {
    case "update_lead": {
      const resultId = await ctx.runMutation(internal.crm.applyUpdateLead, {
        ...sanitizeUpdateLeadArgs(args.args),
        actorUserId: args.actorUserId,
        conversationId: args.conversationId,
      });

      return { resultId };
    }
    case "create_lead": {
      const result = await ctx.runMutation(internal.crm.applyCreateLead, {
        ...sanitizeCreateLeadArgs(args.args),
        actorUserId: args.actorUserId,
      });

      return {
        resultId: result.leadId,
        duplicate: result.duplicate,
        leadId: result.leadId,
      };
    }
    case "add_activity": {
      const resultId = await ctx.runMutation(internal.crm.applyAddActivity, {
        ...sanitizeAddActivityArgs(args.args),
        actorUserId: args.actorUserId,
      });

      return { resultId };
    }
    default:
      throw new ConvexError(`Unsupported pending write tool: ${args.tool}`);
  }
}

function sanitizeUpdateLeadArgs(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId") as Id<"leads"> | undefined;
  const patchSource = objectInput(source.patch);

  if (!leadId) {
    throw new ConvexError("leadId is required");
  }

  return {
    leadId,
    patch: sanitizeLeadPatch(patchSource),
  };
}

function sanitizeCreateLeadArgs(input: unknown) {
  return sanitizeLeadPatch(objectInput(input));
}

function sanitizeAddActivityArgs(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId") as Id<"leads"> | undefined;
  const content = stringField(source, "content");

  if (!leadId) {
    throw new ConvexError("leadId is required");
  }

  if (!content) {
    throw new ConvexError("content is required");
  }

  return {
    leadId,
    kind: activityKindField(source, "kind") ?? "note",
    content,
    metadata: source.metadata,
    occurredAt: numberField(source, "occurredAt"),
  };
}

function sanitizeLeadPatch(source: Record<string, unknown>) {
  const patch: {
    status?: LeadStatus;
    name?: string;
    email?: string;
    company?: string;
    interest?: string;
    projectType?: string;
    budgetSignal?: string;
    notes?: string;
    tags?: string[];
    nextFollowUpAt?: number;
    assignedTo?: string;
  } = {};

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

  if (status) patch.status = status;
  if (typeof nextFollowUpAt === "number") patch.nextFollowUpAt = nextFollowUpAt;
  if (Array.isArray(source.tags)) {
    patch.tags = source.tags.filter(
      (tag): tag is string => typeof tag === "string" && tag.trim().length > 0,
    );
  }

  return patch;
}

function objectInput(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  return input as Record<string, unknown>;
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
    return value as LeadStatus;
  }

  return undefined;
}

function activityKindField(
  source: Record<string, unknown>,
  key: string,
): ActivityKind | undefined {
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
