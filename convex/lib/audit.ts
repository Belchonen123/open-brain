import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

type LogChangeArgs = {
  action: string;
  tableName: string;
  recordId: string;
  before?: unknown;
  after?: unknown;
  proposedByModel: boolean;
  conversationId?: Id<"conversations">;
  actorUserId?: string;
};

export async function logChange(ctx: MutationCtx, args: LogChangeArgs) {
  await ctx.db.insert("auditLog", {
    action: args.action,
    tableName: args.tableName,
    recordId: args.recordId,
    before: args.before,
    after: args.after,
    proposedByModel: args.proposedByModel,
    conversationId: args.conversationId,
    actorUserId: args.actorUserId,
    createdAt: Date.now(),
  });
}
