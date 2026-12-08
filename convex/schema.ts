import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { leadStatusValidator } from "./leadStatus";

export default defineSchema({
  documents: defineTable({
    title: v.string(),
    sourceType: v.union(v.literal("seed"), v.literal("upload")),
    uploadedBy: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("ready"),
      v.literal("error"),
    ),
    errorMessage: v.optional(v.string()),
    chunkCount: v.number(),
    tokenCount: v.number(),
    tags: v.array(v.string()),
    audienceLevel: v.optional(
      v.union(v.literal("basic"), v.literal("technical"), v.literal("general")),
    ),
    contentHash: v.optional(v.string()),
    kind: v.optional(v.union(v.literal("portfolio"), v.literal("news"))),
    feedItemId: v.optional(v.id("feedItems")),
  })
    .index("by_status", ["status"])
    .index("by_uploader", ["uploadedBy"])
    .index("by_sourceType", ["sourceType"])
    .index("by_audienceLevel", ["audienceLevel"])
    .index("by_contentHash", ["contentHash"])
    .index("by_kind", ["kind"]),

  chunks: defineTable({
    documentId: v.id("documents"),
    ordinal: v.number(),
    text: v.string(),
    tokenCount: v.number(),
    embedding: v.array(v.float64()),
    audienceLevel: v.optional(
      v.union(v.literal("basic"), v.literal("technical"), v.literal("general")),
    ),
  })
    .index("by_document", ["documentId"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1024,
      filterFields: ["documentId", "audienceLevel"],
    })
    .searchIndex("by_text", {
      searchField: "text",
      filterFields: ["documentId", "audienceLevel"],
    }),

  conversations: defineTable({
    sessionId: v.string(),
    userId: v.optional(v.string()),
    title: v.optional(v.string()),
    lastMessageAt: v.number(),
    source: v.optional(v.string()),
  })
    .index("by_session", ["sessionId"])
    .index("by_user", ["userId"])
    .index("by_lastMessage", ["lastMessageAt"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    role: v.union(v.literal("user"), v.literal("assistant")),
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
  })
    .index("by_conversation", ["conversationId"])
    .searchIndex("by_content", {
      searchField: "content",
    }),

  leads: defineTable({
    conversationId: v.union(v.id("conversations"), v.string()),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    company: v.optional(v.string()),
    interest: v.optional(v.string()),
    projectType: v.optional(v.string()),
    budgetSignal: v.optional(v.string()),
    notes: v.optional(v.string()),
    lastActivityAt: v.optional(v.number()),
    nextFollowUpAt: v.optional(v.number()),
    assignedTo: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    status: leadStatusValidator,
    score: v.number(),
    source: v.optional(v.string()),
    lastAlertAt: v.optional(v.number()),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_status", ["status"])
    .index("by_email", ["email"])
    .index("by_source", ["source"]),

  retrievalEvents: defineTable({
    conversationId: v.id("conversations"),
    queryText: v.string(),
    isPartial: v.boolean(),
    chunkScores: v.array(
      v.object({
        chunkId: v.id("chunks"),
        vectorScore: v.number(),
        bm25Score: v.number(),
        fusedScore: v.number(),
        rank: v.number(),
        queryText: v.optional(v.string()),
      }),
    ),
    createdAt: v.number(),
    latencyMs: v.number(),
    audienceMode: v.optional(
      v.union(v.literal("auto"), v.literal("basic"), v.literal("technical")),
    ),
    resolvedAudienceLevel: v.optional(
      v.union(v.literal("basic"), v.literal("technical")),
    ),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_creationTime", ["createdAt"]),

  leadActivities: defineTable({
    leadId: v.id("leads"),
    conversationId: v.optional(v.id("conversations")),
    kind: v.union(
      v.literal("note"),
      v.literal("email"),
      v.literal("call"),
      v.literal("status_change"),
      v.literal("follow_up"),
      v.literal("assignment"),
      v.literal("model_update"),
    ),
    summary: v.string(),
    body: v.optional(v.string()),
    occurredAt: v.number(),
    createdBy: v.optional(v.string()),
    metadata: v.optional(v.any()),
  })
    .index("by_lead", ["leadId"])
    .index("by_conversation", ["conversationId"])
    .index("by_kind", ["kind"])
    .index("by_occurredAt", ["occurredAt"]),

  pendingWrites: defineTable({
    conversationId: v.optional(v.id("conversations")),
    tool: v.string(),
    args: v.any(),
    humanSummary: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("confirmed"),
      v.literal("rejected"),
      v.literal("expired"),
    ),
    actorUserId: v.string(),
    resultId: v.optional(v.string()),
    reason: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index("by_status", ["status"])
    .index("by_conversation", ["conversationId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_expiresAt", ["expiresAt"])
    .index("by_actor", ["actorUserId"]),

  auditLog: defineTable({
    action: v.string(),
    tableName: v.string(),
    recordId: v.string(),
    before: v.optional(v.any()),
    after: v.optional(v.any()),
    proposedByModel: v.boolean(),
    conversationId: v.optional(v.id("conversations")),
    actorUserId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_record", ["tableName", "recordId"])
    .index("by_conversation", ["conversationId"])
    .index("by_actor", ["actorUserId"])
    .index("by_createdAt", ["createdAt"]),

  contactSubmissions: defineTable({
    name: v.string(),
    email: v.string(),
    message: v.string(),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),

  feedSources: defineTable({
    slug: v.string(),
    name: v.string(),
    feedUrl: v.string(),
    siteUrl: v.optional(v.string()),
    category: v.union(
      v.literal("vendor"),
      v.literal("research"),
      v.literal("tech-news"),
      v.literal("newsletter"),
      v.literal("aggregator"),
      v.literal("youtube"),
      v.literal("enterprise"),
      v.literal("sdk"),
      v.literal("docs"),
    ),
    priority: v.optional(
      v.union(
        v.literal("P0"),
        v.literal("P1"),
        v.literal("P2"),
        v.literal("P3"),
        v.literal("P4"),
      ),
    ),
    enabled: v.boolean(),
    mirrorToRag: v.boolean(),
    parseStrategy: v.optional(
      v.union(
        v.literal("rss"),
        v.literal("html-anthropic"),
        v.literal("html-meta"),
      ),
    ),
    notes: v.optional(v.string()),
    lastFetchedAt: v.optional(v.number()),
    lastFetchStatus: v.optional(
      v.union(v.literal("ok"), v.literal("error")),
    ),
    lastFetchError: v.optional(v.string()),
    lastItemCount: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["category"])
    .index("by_enabled", ["enabled"])
    .index("by_priority", ["priority"]),

  feedItems: defineTable({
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
    fetchedAt: v.number(),
    documentId: v.optional(v.id("documents")),
    normKey: v.optional(v.string()),
    canonicalItemId: v.optional(v.id("feedItems")),
    priorityRank: v.optional(v.number()),
  })
    .index("by_source", ["sourceId"])
    .index("by_guid", ["guid"])
    .index("by_publishedAt", ["publishedAt"])
    .index("by_category", ["category"])
    .index("by_normKey", ["normKey"])
    .index("by_canonical", ["canonicalItemId"])
    .searchIndex("by_text", {
      searchField: "title",
      filterFields: ["category", "sourceSlug"],
    }),
  // Ben's digital twin, synced from Airtable (see convex/twin.ts).
  // publicPersona is the only part the public chat may read.
  twinProfiles: defineTable({
    key: v.string(),
    airtableRecordId: v.string(),
    name: v.string(),
    status: v.optional(v.string()),
    publicPersona: v.string(),
    privateProfile: v.optional(v.string()),
    // Set while the operator has withdrawn the public persona (twin.setPublicPersonaWithdrawn).
    publicWithdrawnAt: v.optional(v.number()),
    syncedAt: v.number(),
    source: v.union(v.literal("seed"), v.literal("airtable")),
  }).index("by_key", ["key"]),
});
