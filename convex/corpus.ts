import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation } from "./_generated/server";
import { requireAdmin } from "./lib/auth";

const audienceLevelValidator = v.union(
  v.literal("basic"),
  v.literal("technical"),
  v.literal("general"),
);

export const ingestCorpusFile = mutation({
  args: {
    title: v.string(),
    tags: v.array(v.string()),
    audienceLevel: audienceLevelValidator,
    contentHash: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const existing = await ctx.db
      .query("documents")
      .withIndex("by_contentHash", (q) => q.eq("contentHash", args.contentHash))
      .first();

    if (existing) {
      return { skipped: true, reason: "unchanged" as const, documentId: existing._id };
    }

    const sameTitle = await ctx.db
      .query("documents")
      .filter((q) =>
        q.and(
          q.eq(q.field("sourceType"), "seed"),
          q.eq(q.field("title"), args.title),
        ),
      )
      .first();

    if (sameTitle) {
      await ctx.db.patch(sameTitle._id, {
        status: "pending",
        chunkCount: 0,
        tokenCount: 0,
        tags: args.tags,
        audienceLevel: args.audienceLevel,
        contentHash: args.contentHash,
      });
      const oldChunks = await ctx.db
        .query("chunks")
        .withIndex("by_document", (q) => q.eq("documentId", sameTitle._id))
        .collect();
      for (const chunk of oldChunks) await ctx.db.delete(chunk._id);
      await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
        documentId: sameTitle._id,
        inlineText: args.text,
      });
      return { skipped: false, reason: "replaced" as const, documentId: sameTitle._id };
    }

    const documentId = await ctx.db.insert("documents", {
      title: args.title,
      sourceType: "seed",
      status: "pending",
      chunkCount: 0,
      tokenCount: 0,
      tags: args.tags,
      audienceLevel: args.audienceLevel,
      contentHash: args.contentHash,
    });
    await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
      documentId,
      inlineText: args.text,
    });
    return { skipped: false, reason: "inserted" as const, documentId };
  },
});
