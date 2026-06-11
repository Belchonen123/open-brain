import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireAdmin } from "./lib/auth";
import {
  PRIORITY_RANK,
  buildNormKey,
  canonicalizeLink,
  parseAnthropicHtml,
  parseFeed,
  parseMetaAiHtml,
} from "./feedParser";
import { SEED_FEED_SOURCES } from "./feedSourcesSeed";

const USER_AGENT =
  "Mozilla/5.0 (compatible; OpenBrainNewsBot/1.0; +https://actualizer.ai/news)";
const MAX_ITEMS_PER_FETCH = 50;
const RAG_MIRROR_LIMIT_PER_SOURCE = 10;

const categoryValidator = v.union(
  v.literal("vendor"),
  v.literal("research"),
  v.literal("tech-news"),
  v.literal("newsletter"),
  v.literal("aggregator"),
  v.literal("youtube"),
  v.literal("enterprise"),
  v.literal("sdk"),
  v.literal("docs"),
);

export const listSources = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("feedSources").order("asc").collect();
  },
});

export const listRecentItems = query({
  args: {
    limit: v.optional(v.number()),
    category: v.optional(v.string()),
    sourceSlug: v.optional(v.string()),
    sort: v.optional(
      v.union(v.literal("authority"), v.literal("recent")),
    ),
    includeRelated: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 50, 1), 200);
    let q = ctx.db.query("feedItems").withIndex("by_publishedAt").order("desc");
    if (args.category) {
      q = ctx.db
        .query("feedItems")
        .withIndex("by_category", (idx) => idx.eq("category", args.category!))
        .order("desc");
    }
    const items = await q.take(limit * 4);
    const filtered = items.filter((item) => {
      if (args.sourceSlug && item.sourceSlug !== args.sourceSlug) return false;
      if (!args.includeRelated && item.canonicalItemId) return false;
      return true;
    });
    const sort = args.sort ?? "authority";
    const sorted = filtered.sort((a, b) => {
      if (sort === "authority") {
        const rank = (b.priorityRank ?? 0) - (a.priorityRank ?? 0);
        if (rank !== 0) return rank;
      }
      return b.publishedAt - a.publishedAt;
    });
    return sorted.slice(0, limit);
  },
});

export const listRelatedItems = query({
  args: { canonicalItemId: v.id("feedItems") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("feedItems")
      .withIndex("by_canonical", (idx) =>
        idx.eq("canonicalItemId", args.canonicalItemId),
      )
      .collect();
  },
});

export const searchNews: ReturnType<typeof action> = action({
  args: {
    query: v.string(),
    category: v.optional(v.string()),
    sourceSlug: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.runQuery(internal.feed._searchNewsInternal, args);
  },
});

export const _searchNewsInternal = internalQuery({
  args: {
    query: v.string(),
    category: v.optional(v.string()),
    sourceSlug: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 8, 1), 25);
    const q = args.query.trim();
    if (!q) {
      const recent = await ctx.db
        .query("feedItems")
        .withIndex("by_publishedAt")
        .order("desc")
        .take(limit);
      return recent;
    }
    const search = ctx.db
      .query("feedItems")
      .withSearchIndex("by_text", (s) => {
        let r = s.search("title", q);
        if (args.category) r = r.eq("category", args.category);
        if (args.sourceSlug) r = r.eq("sourceSlug", args.sourceSlug);
        return r;
      });
    return await search.take(limit);
  },
});

export const seedSources = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.query("feedSources").collect();
    const bySlug = new Map(existing.map((source) => [source.slug, source]));
    let inserted = 0;
    let updated = 0;

    for (const seed of SEED_FEED_SOURCES) {
      const current = bySlug.get(seed.slug);
      if (current) {
        await ctx.db.patch(current._id, {
          name: seed.name,
          feedUrl: seed.feedUrl,
          siteUrl: seed.siteUrl,
          category: seed.category,
          priority: seed.priority,
          parseStrategy: seed.parseStrategy,
          mirrorToRag: seed.mirrorToRag,
          notes: seed.notes,
        });
        updated += 1;
      } else {
        await ctx.db.insert("feedSources", {
          slug: seed.slug,
          name: seed.name,
          feedUrl: seed.feedUrl,
          siteUrl: seed.siteUrl,
          category: seed.category,
          priority: seed.priority,
          parseStrategy: seed.parseStrategy,
          enabled: true,
          mirrorToRag: seed.mirrorToRag,
          notes: seed.notes,
        });
        inserted += 1;
      }
    }

    return { inserted, updated, total: SEED_FEED_SOURCES.length };
  },
});

export const fetchAllEnabled = internalAction({
  args: {},
  handler: async (ctx): Promise<{ ok: number; failed: number; total: number }> => {
    const sources = await ctx.runQuery(internal.feed._listEnabledSources, {});
    let ok = 0;
    let failed = 0;
    for (const source of sources) {
      try {
        await ctx.runAction(internal.feed.fetchSource, { sourceId: source._id });
        ok += 1;
      } catch (error) {
        failed += 1;
        console.warn(
          `feed.fetchSource ${source.slug} failed:`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    return { ok, failed, total: sources.length };
  },
});

export const _listEnabledSources = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("feedSources")
      .withIndex("by_enabled", (idx) => idx.eq("enabled", true))
      .collect();
  },
});

export const _listEnabledSourcesByPriority = internalQuery({
  args: {
    priority: v.union(
      v.literal("P0"),
      v.literal("P1"),
      v.literal("P2"),
      v.literal("P3"),
      v.literal("P4"),
    ),
  },
  handler: async (ctx, args) => {
    return (
      await ctx.db
        .query("feedSources")
        .withIndex("by_priority", (idx) => idx.eq("priority", args.priority))
        .collect()
    ).filter((source) => source.enabled);
  },
});

export const fetchTier = internalAction({
  args: {
    priority: v.union(
      v.literal("P0"),
      v.literal("P1"),
      v.literal("P2"),
      v.literal("P3"),
      v.literal("P4"),
    ),
  },
  handler: async (ctx, args): Promise<{ ok: number; failed: number; total: number }> => {
    const sources = await ctx.runQuery(
      internal.feed._listEnabledSourcesByPriority,
      { priority: args.priority },
    );
    let ok = 0;
    let failed = 0;
    for (const source of sources) {
      try {
        await ctx.runAction(internal.feed.fetchSource, { sourceId: source._id });
        ok += 1;
      } catch (error) {
        failed += 1;
        console.warn(
          `feed.fetchTier(${args.priority}) ${source.slug} failed:`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    return { ok, failed, total: sources.length };
  },
});

export const triggerFetchAll: ReturnType<typeof action> = action({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.runAction(internal.feed.fetchAllEnabled, {});
  },
});

// Internal twins of seedSources + triggerFetchAll, callable from the
// Convex CLI without Clerk auth. Useful for first-boot bring-up.
export const _seedSourcesInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("feedSources").collect();
    const bySlug = new Map(existing.map((source) => [source.slug, source]));
    let inserted = 0;
    let updated = 0;
    for (const seed of SEED_FEED_SOURCES) {
      const current = bySlug.get(seed.slug);
      if (current) {
        await ctx.db.patch(current._id, {
          name: seed.name,
          feedUrl: seed.feedUrl,
          siteUrl: seed.siteUrl,
          category: seed.category,
          priority: seed.priority,
          parseStrategy: seed.parseStrategy,
          mirrorToRag: seed.mirrorToRag,
          notes: seed.notes,
        });
        updated += 1;
      } else {
        await ctx.db.insert("feedSources", {
          slug: seed.slug,
          name: seed.name,
          feedUrl: seed.feedUrl,
          siteUrl: seed.siteUrl,
          category: seed.category,
          priority: seed.priority,
          parseStrategy: seed.parseStrategy,
          enabled: true,
          mirrorToRag: seed.mirrorToRag,
          notes: seed.notes,
        });
        inserted += 1;
      }
    }
    return { inserted, updated, total: SEED_FEED_SOURCES.length };
  },
});

export const _triggerFetchAllInternal = internalAction({
  args: {},
  handler: async (ctx): Promise<{ ok: number; failed: number; total: number }> => {
    return await ctx.runAction(internal.feed.fetchAllEnabled, {});
  },
});

export const fetchSource = internalAction({
  args: { sourceId: v.id("feedSources") },
  handler: async (ctx, args): Promise<{ ok: true; inserted: number; total: number }> => {
    const source = await ctx.runQuery(internal.feed._getSource, {
      sourceId: args.sourceId,
    });
    if (!source) throw new ConvexError("Feed source not found.");

    try {
      const strategy = source.parseStrategy ?? "rss";
      const accept =
        strategy === "rss"
          ? "application/atom+xml, application/rss+xml, application/xml, text/xml"
          : "text/html,application/xhtml+xml";
      const response = await fetch(source.feedUrl, {
        headers: { "User-Agent": USER_AGENT, Accept: accept },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const body = await response.text();
      const parsed =
        strategy === "html-anthropic"
          ? parseAnthropicHtml(body, source.feedUrl)
          : strategy === "html-meta"
          ? parseMetaAiHtml(body, source.feedUrl)
          : parseFeed(body, source.feedUrl);
      const items = parsed.slice(0, MAX_ITEMS_PER_FETCH);

      const priorityRank = source.priority ? PRIORITY_RANK[source.priority] ?? 0 : 0;
      let inserted = 0;
      for (const item of items) {
        const canonicalLink = canonicalizeLink(item.link);
        const normKey = buildNormKey(item.title, item.link);
        const result = await ctx.runMutation(internal.feed._upsertItem, {
          sourceId: source._id,
          sourceSlug: source.slug,
          category: source.category,
          guid: item.guid,
          title: item.title,
          link: canonicalLink,
          summary: item.summary,
          contentSnippet: item.contentSnippet,
          author: item.author,
          publishedAt: item.publishedAt,
          normKey,
          priorityRank,
        });
        if (result.inserted) inserted += 1;
      }

      await ctx.runMutation(internal.feed._markFetched, {
        sourceId: source._id,
        ok: true,
        itemCount: items.length,
      });

      if (source.mirrorToRag) {
        await ctx.runAction(internal.feed.mirrorRecentToRag, {
          sourceId: source._id,
          limit: RAG_MIRROR_LIMIT_PER_SOURCE,
        });
      }

      return { ok: true, inserted, total: items.length };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await ctx.runMutation(internal.feed._markFetched, {
        sourceId: source._id,
        ok: false,
        error: message.slice(0, 500),
      });
      throw error;
    }
  },
});

export const _getSource = internalQuery({
  args: { sourceId: v.id("feedSources") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.sourceId);
  },
});

const DEDUPE_WINDOW_MS = 72 * 60 * 60 * 1000;

export const _upsertItem = internalMutation({
  args: {
    sourceId: v.id("feedSources"),
    sourceSlug: v.string(),
    category: v.string(),
    guid: v.string(),
    title: v.string(),
    link: v.string(),
    summary: v.optional(v.string()),
    contentSnippet: v.optional(v.string()),
    author: v.optional(v.string()),
    publishedAt: v.number(),
    normKey: v.optional(v.string()),
    priorityRank: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("feedItems")
      .withIndex("by_guid", (idx) => idx.eq("guid", args.guid))
      .filter((q) => q.eq(q.field("sourceId"), args.sourceId))
      .first();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        title: args.title,
        link: args.link,
        summary: args.summary,
        contentSnippet: args.contentSnippet,
        author: args.author,
        publishedAt: args.publishedAt,
        fetchedAt: now,
        normKey: args.normKey,
        priorityRank: args.priorityRank,
      });
      return { inserted: false, itemId: existing._id };
    }

    // Tier-weighted dedupe: find recent items sharing the normKey.
    let canonicalItemId: Id<"feedItems"> | undefined = undefined;
    if (args.normKey) {
      const cutoff = now - DEDUPE_WINDOW_MS;
      const recentMatches = await ctx.db
        .query("feedItems")
        .withIndex("by_normKey", (idx) => idx.eq("normKey", args.normKey))
        .filter((q) => q.gte(q.field("publishedAt"), cutoff))
        .take(20);

      // Find the highest-authority match (priorityRank desc, then earliest).
      const sorted = recentMatches.sort((a, b) => {
        const rank = (b.priorityRank ?? 0) - (a.priorityRank ?? 0);
        if (rank !== 0) return rank;
        return a.publishedAt - b.publishedAt;
      });

      const incomingRank = args.priorityRank ?? 0;
      for (const match of sorted) {
        const canonicalCandidate = match.canonicalItemId
          ? await ctx.db.get(match.canonicalItemId)
          : match;
        if (!canonicalCandidate) continue;
        const candidateRank = canonicalCandidate.priorityRank ?? 0;
        if (candidateRank >= incomingRank) {
          canonicalItemId = canonicalCandidate._id;
          break;
        }
        // Incoming outranks the existing canonical — flip it.
        await ctx.db.patch(canonicalCandidate._id, {
          canonicalItemId: undefined,
        });
        const otherRelated = await ctx.db
          .query("feedItems")
          .withIndex("by_canonical", (idx) =>
            idx.eq("canonicalItemId", canonicalCandidate._id),
          )
          .collect();
        for (const related of otherRelated) {
          await ctx.db.patch(related._id, { canonicalItemId: undefined });
        }
        canonicalItemId = undefined;
        break;
      }
    }

    const itemId = await ctx.db.insert("feedItems", {
      sourceId: args.sourceId,
      sourceSlug: args.sourceSlug,
      category: args.category,
      guid: args.guid,
      title: args.title,
      link: args.link,
      summary: args.summary,
      contentSnippet: args.contentSnippet,
      author: args.author,
      publishedAt: args.publishedAt,
      fetchedAt: now,
      normKey: args.normKey,
      priorityRank: args.priorityRank,
      canonicalItemId,
    });

    // If we just inserted a higher-priority canonical, re-point old loose
    // matches at us so the next list query buckets them correctly.
    if (!canonicalItemId && args.normKey) {
      const cutoff = now - DEDUPE_WINDOW_MS;
      const recentMatches = await ctx.db
        .query("feedItems")
        .withIndex("by_normKey", (idx) => idx.eq("normKey", args.normKey))
        .filter((q) => q.gte(q.field("publishedAt"), cutoff))
        .collect();
      for (const match of recentMatches) {
        if (match._id === itemId) continue;
        if ((match.priorityRank ?? 0) >= (args.priorityRank ?? 0)) continue;
        await ctx.db.patch(match._id, { canonicalItemId: itemId });
      }
    }

    return { inserted: true, itemId };
  },
});

export const _markFetched = internalMutation({
  args: {
    sourceId: v.id("feedSources"),
    ok: v.boolean(),
    itemCount: v.optional(v.number()),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sourceId, {
      lastFetchedAt: Date.now(),
      lastFetchStatus: args.ok ? "ok" : "error",
      lastFetchError: args.ok ? undefined : args.error,
      lastItemCount: args.itemCount,
    });
  },
});

export const mirrorRecentToRag = internalAction({
  args: {
    sourceId: v.id("feedSources"),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const items = await ctx.runQuery(internal.feed._itemsNeedingMirror, {
      sourceId: args.sourceId,
      limit: args.limit,
    });
    let mirrored = 0;
    for (const item of items) {
      const inlineText = [
        `# ${item.title}`,
        item.author ? `By ${item.author}` : null,
        new Date(item.publishedAt).toISOString().slice(0, 10),
        item.summary ?? item.contentSnippet ?? "",
        `Source: ${item.link}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const documentId = await ctx.runMutation(internal.feed._createNewsDocument, {
        title: `${item.sourceSlug}: ${item.title}`.slice(0, 240),
        feedItemId: item._id,
        tags: ["news", item.sourceSlug, item.category],
      });

      await ctx.runMutation(internal.feed._attachDocumentToItem, {
        itemId: item._id,
        documentId,
      });

      await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
        documentId,
        inlineText,
      });

      mirrored += 1;
    }
    return { mirrored };
  },
});

export const _itemsNeedingMirror = internalQuery({
  args: { sourceId: v.id("feedSources"), limit: v.number() },
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("feedItems")
      .withIndex("by_source", (idx) => idx.eq("sourceId", args.sourceId))
      .order("desc")
      .take(args.limit * 2);
    return items.filter((item) => !item.documentId).slice(0, args.limit);
  },
});

export const _createNewsDocument = internalMutation({
  args: {
    title: v.string(),
    feedItemId: v.id("feedItems"),
    tags: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("documents", {
      title: args.title,
      sourceType: "seed",
      status: "pending",
      chunkCount: 0,
      tokenCount: 0,
      tags: args.tags,
      audienceLevel: "general",
      kind: "news",
      feedItemId: args.feedItemId,
    });
  },
});

export const _attachDocumentToItem = internalMutation({
  args: {
    itemId: v.id("feedItems"),
    documentId: v.id("documents"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.itemId, { documentId: args.documentId });
  },
});

export { categoryValidator };
export type { Id };
