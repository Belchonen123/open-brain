import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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
  })
    .index("by_status", ["status"])
    .index("by_uploader", ["uploadedBy"]),

  chunks: defineTable({
    documentId: v.id("documents"),
    ordinal: v.number(),
    text: v.string(),
    tokenCount: v.number(),
    embedding: v.array(v.float64()),
  })
    .index("by_document", ["documentId"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1024,
      filterFields: ["documentId"],
    })
    .searchIndex("by_text", {
      searchField: "text",
      filterFields: ["documentId"],
    }),

  conversations: defineTable({
    sessionId: v.string(),
    userId: v.optional(v.string()),
    title: v.optional(v.string()),
    lastMessageAt: v.number(),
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
    status: v.union(
      v.literal("new"),
      v.literal("contacted"),
      v.literal("qualified"),
      v.literal("closed"),
    ),
    score: v.number(),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_status", ["status"])
    .index("by_email", ["email"]),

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
});
