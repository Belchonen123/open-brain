import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  action as defineAction,
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { expandQuery } from "./lib/queryExpansion";
import { requireAdmin } from "./lib/auth";

const DEFAULT_RESULT_COUNT = 8;
const BM25_RESULT_COUNT = 20;
const RRF_K = 60;
const OPENAI_EMBEDDING_URL = "https://api.openai.com/v1/embeddings";
const OPENAI_EMBEDDING_MODEL = "text-embedding-3-large";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const AUDIENCE_BOOST = 0.006;
const GENERAL_AUDIENCE_BOOST = 0.003;

const audienceModeValidator = v.optional(
  v.union(v.literal("auto"), v.literal("basic"), v.literal("technical")),
);

type AudienceMode = "auto" | "basic" | "technical";
type AudienceLevel = "basic" | "technical" | "general";

type OpenAIEmbeddingResponse = {
  data: Array<{
    embedding: number[];
  }>;
};

type VectorResult = {
  _id: Id<"chunks">;
  _score: number;
};

type RankedResult = {
  chunkId: Id<"chunks">;
  documentId: Id<"documents">;
  documentTitle: string;
  text: string;
  ordinal: number;
  vectorScore: number;
  bm25Score: number;
  fusedScore: number;
  rank: number;
  queryText: string;
  audienceLevel: AudienceLevel;
};

type FusedResult = {
  chunkId: Id<"chunks">;
  vectorScore: number;
  bm25Score: number;
  fusedScore: number;
  queryText: string;
};

export const vectorSearch: ReturnType<typeof defineAction> = defineAction({
  args: {
    query: v.string(),
    k: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const vector = await embedQuery(args.query);
    const limit = args.k ?? DEFAULT_RESULT_COUNT;
    const results = await ctx.vectorSearch("chunks", "by_embedding", {
      vector,
      limit,
    });

    const hydratedResults = await Promise.all(
      results.map(async (result) => {
        const chunk = await ctx.runQuery(internal.retrieval._loadChunk, {
          chunkId: result._id,
        });

        if (!chunk) {
          return null;
        }

        return {
          chunkId: result._id,
          documentId: chunk.documentId,
          documentTitle: chunk.documentTitle,
          text: chunk.text,
          ordinal: chunk.ordinal,
          vectorScore: result._score,
          audienceLevel: chunk.audienceLevel,
        };
      }),
    );

    return hydratedResults.filter((result) => result !== null);
  },
});

export const hybridSearch: ReturnType<typeof defineAction> = defineAction({
  args: {
    query: v.string(),
    k: v.optional(v.number()),
    conversationId: v.optional(v.id("conversations")),
    isPartial: v.optional(v.boolean()),
    audienceMode: audienceModeValidator,
  },
  handler: async (ctx, args) => {
    const startedAt = Date.now();
    const limit = args.k ?? DEFAULT_RESULT_COUNT;
    const audienceMode = args.audienceMode ?? "auto";
    const resolvedAudienceLevel = resolveAudienceLevel(args.query, audienceMode);
    const expandedQueries = expandQuery(args.query);
    const expandedResults = await Promise.all(
      expandedQueries.map(async (expandedQuery) => {
        const vector = await embedQuery(expandedQuery);
        const [vectorResults, bm25Results] = await Promise.all([
          ctx.vectorSearch("chunks", "by_embedding", {
            vector,
            limit: Math.max(limit, BM25_RESULT_COUNT),
          }),
          ctx.runQuery(internal.retrieval._bm25Search, {
            query: expandedQuery,
            limit: BM25_RESULT_COUNT,
          }),
        ]);

        return fuseResults(vectorResults, bm25Results, expandedQuery);
      }),
    );

    const fusedResults = mergeExpandedResults(expandedResults).slice(
      0,
      Math.max(limit * 3, limit),
    );
    const hydratedResults = await Promise.all(
      fusedResults.map(async (result, index) => {
        const chunk = await ctx.runQuery(internal.retrieval._loadChunk, {
          chunkId: result.chunkId,
        });

        if (!chunk) {
          return null;
        }

        return {
          chunkId: result.chunkId,
          documentId: chunk.documentId,
          documentTitle: chunk.documentTitle,
          text: chunk.text,
          ordinal: chunk.ordinal,
          vectorScore: result.vectorScore,
          bm25Score: result.bm25Score,
          fusedScore: result.fusedScore,
          rank: index + 1,
          queryText: result.queryText,
          audienceLevel: chunk.audienceLevel,
        };
      }),
    );
    const rankedResults = applyAudienceRanking(
      hydratedResults.filter(
        (result): result is RankedResult => result !== null,
      ),
      resolvedAudienceLevel,
    )
      .slice(0, limit)
      .map((result, index) => ({
        ...result,
        rank: index + 1,
      }));

    if (args.conversationId) {
      await ctx.runMutation(internal.retrieval._recordRetrievalEvent, {
        conversationId: args.conversationId,
        queryText: args.query,
        isPartial: args.isPartial ?? false,
        audienceMode,
        resolvedAudienceLevel,
        latencyMs: Date.now() - startedAt,
        chunkScores: rankedResults.map((result) => ({
          chunkId: result.chunkId,
          vectorScore: result.vectorScore,
          bm25Score: result.bm25Score,
          fusedScore: result.fusedScore,
          rank: result.rank,
          queryText: result.queryText,
        })),
      });
    }

    return rankedResults;
  },
});

export const recentForConversation = query({
  args: {
    conversationId: v.id("conversations"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 1, 10);
    const events = await ctx.db
      .query("retrievalEvents")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .order("desc")
      .take(limit);
    const latestEvent = events[0];

    if (!latestEvent) {
      return null;
    }

    const hydratedChunks = await Promise.all(
      latestEvent.chunkScores.slice(0, 8).map(async (score) => {
        const chunk = await ctx.db.get(score.chunkId);

        if (!chunk) {
          return null;
        }

        const document = await ctx.db.get(chunk.documentId);

        if (!document) {
          return null;
        }

        return {
          chunkId: score.chunkId,
          documentId: chunk.documentId,
          documentTitle: document.title,
          ordinal: chunk.ordinal,
          text: chunk.text,
          vectorScore: score.vectorScore,
          bm25Score: score.bm25Score,
          fusedScore: score.fusedScore,
          rank: score.rank,
          queryText: score.queryText,
          audienceLevel:
            chunk.audienceLevel ?? document.audienceLevel ?? "general",
        };
      }),
    );

    return {
      ...latestEvent,
      chunks: hydratedChunks.filter((chunk) => chunk !== null),
    };
  },
});

export const metrics30Days = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const since = Date.now() - THIRTY_DAYS_MS;
    const [conversations, messages, retrievalEvents] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_lastMessage", (q) => q.gte("lastMessageAt", since))
        .collect(),
      ctx.db.query("messages").collect(),
      ctx.db
        .query("retrievalEvents")
        .withIndex("by_creationTime", (q) => q.gte("createdAt", since))
        .collect(),
    ]);
    const recentMessages = messages.filter(
      (message) => message._creationTime >= since,
    );
    const assistantMessages = recentMessages.filter(
      (message) => message.role === "assistant",
    );
    const generationLatencySamples = assistantMessages
      .map((message) => message.latencyMs)
      .filter((latency): latency is number => typeof latency === "number");
    const inputTokens = assistantMessages.reduce(
      (sum, message) => sum + (message.tokenUsage?.input ?? 0),
      0,
    );
    const outputTokens = assistantMessages.reduce(
      (sum, message) => sum + (message.tokenUsage?.output ?? 0),
      0,
    );

    return {
      totals: {
        conversations: conversations.length,
        messages: recentMessages.length,
        retrievals: retrievalEvents.length,
        avgRetrievalLatencyMs: average(
          retrievalEvents.map((event) => event.latencyMs),
        ),
        avgGenerationLatencyMs: average(generationLatencySamples),
        inputTokens,
        outputTokens,
        tokenSpendEstimateUsd: estimateAnthropicSpend(inputTokens, outputTokens),
      },
      daily: buildDailyMetrics(since, recentMessages, retrievalEvents),
    };
  },
});

export const leadsBySource30Days = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const since = Date.now() - THIRTY_DAYS_MS;
    const leads = await ctx.db.query("leads").collect();
    const counts = new Map<string, number>();

    for (const lead of leads) {
      if (lead._creationTime < since) continue;
      const source = lead.source ?? "direct";
      counts.set(source, (counts.get(source) ?? 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((left, right) => right.count - left.count);
  },
});

export const chunkForCitation = query({
  args: {
    chunkId: v.id("chunks"),
  },
  handler: async (ctx, args) => {
    const chunk = await ctx.db.get(args.chunkId);

    if (!chunk) {
      return null;
    }

    const document = await ctx.db.get(chunk.documentId);

    if (!document) {
      return null;
    }

    return {
      chunkId: chunk._id,
      documentId: chunk.documentId,
      documentTitle: document.title,
      ordinal: chunk.ordinal,
      text: chunk.text,
    };
  },
});

export const _loadChunk = internalQuery({
  args: {
    chunkId: v.id("chunks"),
  },
  handler: async (ctx, args) => {
    const chunk = await ctx.db.get(args.chunkId);

    if (!chunk) {
      return null;
    }

    const document = await ctx.db.get(chunk.documentId);

    if (!document) {
      return null;
    }

    return {
      documentId: chunk.documentId,
      documentTitle: document.title,
      text: chunk.text,
      ordinal: chunk.ordinal,
      audienceLevel: chunk.audienceLevel ?? document.audienceLevel ?? "general",
    };
  },
});

export const _bm25Search = internalQuery({
  args: {
    query: v.string(),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chunks")
      .withSearchIndex("by_text", (q) => q.search("text", args.query))
      .take(args.limit);
  },
});

export const _recordRetrievalEvent = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    queryText: v.string(),
    isPartial: v.boolean(),
    latencyMs: v.number(),
    audienceMode: audienceModeValidator,
    resolvedAudienceLevel: v.union(v.literal("basic"), v.literal("technical")),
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
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("retrievalEvents", {
      conversationId: args.conversationId,
      queryText: args.queryText,
      isPartial: args.isPartial,
      chunkScores: args.chunkScores,
      createdAt: Date.now(),
      latencyMs: args.latencyMs,
      audienceMode: args.audienceMode,
      resolvedAudienceLevel: args.resolvedAudienceLevel,
    });
  },
});

function fuseResults(
  vectorResults: VectorResult[],
  bm25Results: Array<{ _id: Id<"chunks"> }>,
  queryText: string,
) {
  const fused = new Map<
    Id<"chunks">,
    FusedResult
  >();

  vectorResults.forEach((result, index) => {
    const vectorRank = index + 1;
    fused.set(result._id, {
      chunkId: result._id,
      vectorScore: result._score,
      bm25Score: 0,
      fusedScore: 1 / (RRF_K + vectorRank),
      queryText,
    });
  });

  bm25Results.forEach((result, index) => {
    const bm25Rank = index + 1;
    const bm25Score = 1 / (RRF_K + bm25Rank);
    const existing = fused.get(result._id);

    if (existing) {
      existing.bm25Score = bm25Score;
      existing.fusedScore += bm25Score;
      return;
    }

    fused.set(result._id, {
      chunkId: result._id,
      vectorScore: 0,
      bm25Score,
      fusedScore: bm25Score,
      queryText,
    });
  });

  return Array.from(fused.values()).sort(
    (left, right) => right.fusedScore - left.fusedScore,
  );
}

function mergeExpandedResults(resultLists: FusedResult[][]) {
  const merged = new Map<Id<"chunks">, FusedResult>();

  for (const result of resultLists.flat()) {
    const existing = merged.get(result.chunkId);

    if (!existing || result.fusedScore > existing.fusedScore) {
      merged.set(result.chunkId, result);
    }
  }

  return Array.from(merged.values()).sort(
    (left, right) => right.fusedScore - left.fusedScore,
  );
}

function applyAudienceRanking(
  results: RankedResult[],
  resolvedAudienceLevel: AudienceLevel,
) {
  return results
    .map((result) => {
      const audienceBonus =
        result.audienceLevel === resolvedAudienceLevel
          ? AUDIENCE_BOOST
          : result.audienceLevel === "general"
            ? GENERAL_AUDIENCE_BOOST
            : 0;

      return {
        ...result,
        fusedScore: result.fusedScore + audienceBonus,
      };
    })
    .sort((left, right) => right.fusedScore - left.fusedScore);
}

function resolveAudienceLevel(
  query: string,
  audienceMode: AudienceMode,
): Exclude<AudienceLevel, "general"> {
  if (audienceMode === "basic" || audienceMode === "technical") {
    return audienceMode;
  }

  const normalizedQuery = query.toLowerCase();
  const technicalSignals = [
    "api",
    "architecture",
    "bm25",
    "code",
    "convex",
    "embedding",
    "index",
    "latency",
    "model",
    "rrf",
    "schema",
    "token",
    "tool call",
    "tool-calling",
    "typescript",
    "vector",
  ];
  const basicSignals = [
    "beginner",
    "basic",
    "explain simply",
    "in plain english",
    "nontechnical",
    "simple terms",
    "what is",
  ];

  const technicalScore = technicalSignals.filter((signal) =>
    normalizedQuery.includes(signal),
  ).length;
  const basicScore = basicSignals.filter((signal) =>
    normalizedQuery.includes(signal),
  ).length;

  return technicalScore > basicScore ? "technical" : "basic";
}

async function embedQuery(query: string) {
  const apiKey = getOpenAIKey();

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const response = await fetch(OPENAI_EMBEDDING_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_EMBEDDING_MODEL,
      input: [query],
      dimensions: 1024,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `OpenAI embedding request failed with status ${response.status}.`,
    );
  }

  const json = (await response.json()) as OpenAIEmbeddingResponse;
  const embedding = json.data[0]?.embedding;

  if (!embedding) {
    throw new Error("OpenAI did not return a query embedding.");
  }

  return embedding;
}

function getOpenAIKey() {
  return process.env.OPENAI_API_KEY ?? process.env.openai;
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return Math.round(
    values.reduce((sum, value) => sum + value, 0) / values.length,
  );
}

function estimateAnthropicSpend(inputTokens: number, outputTokens: number) {
  const inputCost = (inputTokens / 1_000_000) * 3;
  const outputCost = (outputTokens / 1_000_000) * 15;

  return Number((inputCost + outputCost).toFixed(4));
}

function buildDailyMetrics(
  since: number,
  messages: Array<{ _creationTime: number }>,
  retrievalEvents: Array<{ createdAt: number }>,
) {
  const buckets = new Map<
    string,
    {
      date: string;
      messages: number;
      retrievals: number;
    }
  >();

  for (let day = 0; day < 30; day += 1) {
    const date = new Date(since + day * 24 * 60 * 60 * 1000);
    const key = formatDayKey(date);
    buckets.set(key, {
      date: key,
      messages: 0,
      retrievals: 0,
    });
  }

  for (const message of messages) {
    const key = formatDayKey(new Date(message._creationTime));
    const bucket = buckets.get(key);

    if (bucket) {
      bucket.messages += 1;
    }
  }

  for (const event of retrievalEvents) {
    const key = formatDayKey(new Date(event.createdAt));
    const bucket = buckets.get(key);

    if (bucket) {
      bucket.retrievals += 1;
    }
  }

  return Array.from(buckets.values());
}

function formatDayKey(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
