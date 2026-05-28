import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { seedDocuments } from "./seed";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const createFromUpload = mutation({
  args: {
    storageId: v.id("_storage"),
    fileName: v.string(),
    mimeType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const documentId = await ctx.db.insert("documents", {
      title: args.fileName,
      sourceType: "upload",
      uploadedBy: identity?.subject,
      storageId: args.storageId,
      status: "pending",
      chunkCount: 0,
      tokenCount: 0,
      tags: [],
    });

    await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
      documentId,
    });

    return documentId;
  },
});

export const listForCurrentSession = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return await ctx.db
        .query("documents")
        .withIndex("by_status", (q) => q.eq("status", "ready"))
        .filter((q) => q.eq(q.field("sourceType"), "seed"))
        .order("desc")
        .collect();
    }

    return await ctx.db
      .query("documents")
      .withIndex("by_uploader", (q) => q.eq("uploadedBy", identity.subject))
      .order("desc")
      .collect();
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    return await ctx.db.query("documents").order("desc").collect();
  },
});

export const corpusStats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const [documents, chunks] = await Promise.all([
      ctx.db.query("documents").collect(),
      ctx.db.query("chunks").collect(),
    ]);
    const totalTokens = documents.reduce(
      (sum, document) => sum + document.tokenCount,
      0,
    );
    const totalChunkTokens = chunks.reduce(
      (sum, chunk) => sum + chunk.tokenCount,
      0,
    );

    return {
      totalDocs: documents.length,
      totalChunks: chunks.length,
      totalTokens,
      avgChunkSize:
        chunks.length > 0 ? Math.round(totalChunkTokens / chunks.length) : 0,
    };
  },
});

export const getDocument = query({
  args: {
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db.get(args.documentId);
  },
});

export const listChunks = query({
  args: {
    documentId: v.id("documents"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db
      .query("chunks")
      .withIndex("by_document", (q) => q.eq("documentId", args.documentId))
      .paginate(args.paginationOpts);
  },
});

export const reprocessDocument = mutation({
  args: {
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const document = await ctx.db.get(args.documentId);

    if (!document) {
      throw new Error("Document not found.");
    }

    const seedDocument =
      document.sourceType === "seed"
        ? seedDocuments.find((item) => item.title === document.title)
        : null;

    if (document.sourceType === "seed" && !seedDocument) {
      throw new Error("Seed source text was not found.");
    }

    await ctx.db.patch(args.documentId, {
      status: "pending",
      errorMessage: undefined,
    });

    await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
      documentId: args.documentId,
      inlineText: seedDocument?.text,
    });

    return args.documentId;
  },
});

export const deleteDocument = mutation({
  args: {
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const chunks = await ctx.db
      .query("chunks")
      .withIndex("by_document", (q) => q.eq("documentId", args.documentId))
      .collect();

    await Promise.all(chunks.map((chunk) => ctx.db.delete(chunk._id)));
    await ctx.db.delete(args.documentId);

    return args.documentId;
  },
});
