import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const CONVERSATION_REUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const getOrCreateConversation = mutation({
  args: {
    sessionId: v.string(),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const now = Date.now();
    const cutoff = now - CONVERSATION_REUSE_WINDOW_MS;
    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .filter((q) => q.gte(q.field("lastMessageAt"), cutoff))
      .collect();
    const existingConversation = conversations.sort(
      (left, right) => right.lastMessageAt - left.lastMessageAt,
    )[0];

    if (existingConversation) {
      const patch: Partial<typeof existingConversation> = {};
      if (identity?.subject && !existingConversation.userId) {
        patch.userId = identity.subject;
      }
      if (args.source && !existingConversation.source) {
        patch.source = args.source;
      }
      if (Object.keys(patch).length > 0) {
        await ctx.db.patch(existingConversation._id, patch);
      }

      return existingConversation._id;
    }

    return await ctx.db.insert("conversations", {
      sessionId: args.sessionId,
      userId: identity?.subject,
      lastMessageAt: now,
      source: args.source,
    });
  },
});

export const listMessages = query({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .order("asc")
      .collect();
  },
});

export const appendUserMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "user",
      content: args.content,
    });

    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
    });

    return messageId;
  },
});

export const appendAssistantMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    retrievedChunkIds: v.optional(v.array(v.id("chunks"))),
    citations: v.optional(
      v.array(
        v.object({
          chunkId: v.id("chunks"),
          ordinalInResponse: v.number(),
        }),
      ),
    ),
    latencyMs: v.optional(v.number()),
    tokenUsage: v.optional(
      v.object({
        input: v.number(),
        output: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "assistant",
      content: args.content,
      retrievedChunkIds: args.retrievedChunkIds,
      citations: args.citations,
      latencyMs: args.latencyMs,
      tokenUsage: args.tokenUsage,
    });

    await ctx.db.patch(args.conversationId, {
      lastMessageAt: now,
    });

    return messageId;
  },
});
