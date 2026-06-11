import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";

const DEFAULT_LIMIT = 50;

export const listConversations = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = Math.min(args.limit ?? DEFAULT_LIMIT, 100);
    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_lastMessage")
      .order("desc")
      .take(limit);

    return await Promise.all(
      conversations.map(async (conversation) => {
        const messages = await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conversation._id),
          )
          .order("desc")
          .take(30);
        const lead = await ctx.db
          .query("leads")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conversation._id),
          )
          .unique();
        const latestMessage = messages[0];

        return {
          conversation,
          lead,
          messageCount: messages.length,
          latestMessage,
        };
      }),
    );
  },
});

export const listContactSubmissions = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db
      .query("contactSubmissions")
      .withIndex("by_createdAt")
      .order("desc")
      .take(Math.min(args.limit ?? DEFAULT_LIMIT, 100));
  },
});

export const listAuditLog = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db
      .query("auditLog")
      .withIndex("by_createdAt")
      .order("desc")
      .take(Math.min(args.limit ?? DEFAULT_LIMIT, 100));
  },
});

export const listPendingWrites = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db
      .query("pendingWrites")
      .withIndex("by_createdAt")
      .order("desc")
      .take(Math.min(args.limit ?? DEFAULT_LIMIT, 100));
  },
});

export const listRetrievalEvents = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const events = await ctx.db
      .query("retrievalEvents")
      .withIndex("by_creationTime")
      .order("desc")
      .take(Math.min(args.limit ?? DEFAULT_LIMIT, 100));

    return await Promise.all(
      events.map(async (event) => {
        const topScore = event.chunkScores[0];
        const topChunk = topScore ? await ctx.db.get(topScore.chunkId) : null;
        const topDocument = topChunk
          ? await ctx.db.get(topChunk.documentId)
          : null;

        return {
          event,
          topDocumentTitle: topDocument?.title,
          topChunkOrdinal: topChunk?.ordinal,
        };
      }),
    );
  },
});
