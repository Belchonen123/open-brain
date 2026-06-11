import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

export const _getDocument = internalQuery({
  args: {
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.documentId);
  },
});

export const _insertChunks = internalMutation({
  args: {
    documentId: v.id("documents"),
    chunks: v.array(
      v.object({
        text: v.string(),
        ordinal: v.number(),
        tokenCount: v.number(),
        embedding: v.array(v.float64()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const document = await ctx.db.get(args.documentId);
    const audienceLevel = document?.audienceLevel ?? "general";
    const existingChunks = await ctx.db
      .query("chunks")
      .withIndex("by_document", (q) => q.eq("documentId", args.documentId))
      .collect();

    await Promise.all(existingChunks.map((chunk) => ctx.db.delete(chunk._id)));

    await Promise.all(
      args.chunks.map((chunk) =>
        ctx.db.insert("chunks", {
          documentId: args.documentId,
          ordinal: chunk.ordinal,
          text: chunk.text,
          tokenCount: chunk.tokenCount,
          embedding: chunk.embedding,
          audienceLevel,
        }),
      ),
    );
  },
});

export const _patchProcessing = internalMutation({
  args: {
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.documentId, {
      status: "processing",
      errorMessage: undefined,
    });
  },
});

export const _patchReady = internalMutation({
  args: {
    documentId: v.id("documents"),
    chunkCount: v.number(),
    tokenCount: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.documentId, {
      status: "ready",
      errorMessage: undefined,
      chunkCount: args.chunkCount,
      tokenCount: args.tokenCount,
    });
  },
});

export const _patchError = internalMutation({
  args: {
    documentId: v.id("documents"),
    errorMessage: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.documentId, {
      status: "error",
      errorMessage: args.errorMessage,
    });
  },
});
