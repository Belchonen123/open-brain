import { ConvexError, v } from "convex/values";
import { internalQuery } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { leadStatusValidator } from "./leadStatus";

const MAX_LEAD_LIMIT = 25;
const DEFAULT_LEAD_LIMIT = 10;
const DEFAULT_CONVERSATION_LIMIT = 5;
const MAX_CONVERSATION_LIMIT = 25;
const DEFAULT_ACTIVITY_WINDOW_DAYS = 7;

export const findLeads = internalQuery({
  args: {
    query: v.optional(v.string()),
    status: v.optional(leadStatusValidator),
    minScore: v.optional(v.number()),
    daysAgo: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = clampLimit(args.limit, DEFAULT_LEAD_LIMIT, MAX_LEAD_LIMIT);
    const cutoff = daysAgoCutoff(args.daysAgo);
    const normalizedQuery = args.query?.trim().toLowerCase();
    const leads = args.status
      ? await ctx.db
          .query("leads")
          .withIndex("by_status", (q) => q.eq("status", args.status!))
          .collect()
      : await ctx.db.query("leads").collect();

    return leads
      .filter((lead) => {
        if (cutoff && lead._creationTime < cutoff) {
          return false;
        }

        if (typeof args.minScore === "number" && lead.score < args.minScore) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return [lead.name, lead.email, lead.company, lead.interest].some(
          (value) => value?.toLowerCase().includes(normalizedQuery),
        );
      })
      .sort((left, right) => right._creationTime - left._creationTime)
      .slice(0, limit)
      .map(serializeLead);
  },
});

export const getLead = internalQuery({
  args: {
    leadId: v.id("leads"),
  },
  handler: async (ctx, args) => {
    const lead = await ctx.db.get(args.leadId);

    if (!lead) {
      throw new ConvexError("Lead not found");
    }

    if (lead.conversationId.startsWith("manual:")) {
      return {
        lead: serializeLead(lead),
        conversation: null,
        messages: [],
      };
    }

    const conversationId = lead.conversationId as Id<"conversations">;
    const conversation = await ctx.db.get(conversationId);

    if (!conversation) {
      return {
        lead: serializeLead(lead),
        conversation: null,
        messages: [],
      };
    }

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", conversationId),
      )
      .order("desc")
      .take(30);

    return {
      lead: serializeLead(lead),
      conversation,
      messages: messages.reverse(),
    };
  },
});

export const searchConversations = internalQuery({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = clampLimit(
      args.limit,
      DEFAULT_CONVERSATION_LIMIT,
      MAX_CONVERSATION_LIMIT,
    );
    const hits = await ctx.db
      .query("messages")
      .withSearchIndex("by_content", (q) => q.search("content", args.query))
      .take(100);
    const groupedHits = new Map<
      Id<"conversations">,
      {
        conversationId: Id<"conversations">;
        snippet: string;
        matchCount: number;
      }
    >();

    for (const hit of hits) {
      const existing = groupedHits.get(hit.conversationId);

      if (existing) {
        existing.matchCount += 1;
        continue;
      }

      groupedHits.set(hit.conversationId, {
        conversationId: hit.conversationId,
        snippet: buildSnippet(hit.content),
        matchCount: 1,
      });
    }

    const hydrated = await Promise.all(
      Array.from(groupedHits.values()).map(async (hit) => {
        const conversation = await ctx.db.get(hit.conversationId);

        if (!conversation) {
          return null;
        }

        const lead = await ctx.db
          .query("leads")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", hit.conversationId),
          )
          .unique();

        return {
          conversationId: hit.conversationId,
          snippet: hit.snippet,
          matchCount: hit.matchCount,
          lastMessageAt: conversation.lastMessageAt,
          lead: lead?._id,
        };
      }),
    );

    return hydrated
      .filter((item) => item !== null)
      .sort((left, right) => right.lastMessageAt - left.lastMessageAt)
      .slice(0, limit);
  },
});

export const summarizeLeadActivity = internalQuery({
  args: {
    daysAgo: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const cutoff =
      Date.now() -
      Math.max(args.daysAgo ?? DEFAULT_ACTIVITY_WINDOW_DAYS, 0) *
        24 *
        60 *
        60 *
        1000;
    const [leads, conversations] = await Promise.all([
      ctx.db.query("leads").collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_lastMessage", (q) => q.gte("lastMessageAt", cutoff))
        .collect(),
    ]);
    const recentLeads = leads.filter((lead) => lead._creationTime >= cutoff);
    const interestCounts = new Map<string, number>();

    for (const lead of recentLeads) {
      const interest = lead.interest?.trim();

      if (interest) {
        interestCounts.set(interest, (interestCounts.get(interest) ?? 0) + 1);
      }
    }

    return {
      newLeads: recentLeads.filter((lead) => lead.status === "new").length,
      qualifiedLeads: recentLeads.filter((lead) =>
        ["consult_booked", "consult_done", "pilot", "implementation", "partner", "closed_won", "qualified"].includes(
          lead.status,
        ),
      ).length,
      totalConversations: conversations.length,
      topInterests: Array.from(interestCounts.entries())
        .map(([interest, count]) => ({ interest, count }))
        .sort((left, right) => right.count - left.count)
        .slice(0, 10),
      avgScore: average(recentLeads.map((lead) => lead.score)),
    };
  },
});

function serializeLead(lead: Doc<"leads">) {
  return {
    _id: lead._id,
    _creationTime: lead._creationTime,
    conversationId: lead.conversationId,
    name: lead.name,
    email: lead.email,
    company: lead.company,
    interest: lead.interest,
    projectType: lead.projectType,
    budgetSignal: lead.budgetSignal,
    notes: lead.notes,
    status: lead.status,
    score: lead.score,
  };
}

function daysAgoCutoff(daysAgo: number | undefined) {
  if (typeof daysAgo !== "number") {
    return null;
  }

  return Date.now() - Math.max(daysAgo, 0) * 24 * 60 * 60 * 1000;
}

function clampLimit(
  requestedLimit: number | undefined,
  defaultLimit: number,
  maxLimit: number,
) {
  if (typeof requestedLimit !== "number" || !Number.isFinite(requestedLimit)) {
    return defaultLimit;
  }

  return Math.min(Math.max(Math.floor(requestedLimit), 1), maxLimit);
}

function buildSnippet(content: string) {
  const normalized = content.trim().replace(/\s+/g, " ");

  if (normalized.length <= 280) {
    return normalized;
  }

  return `${normalized.slice(0, 277)}...`;
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return Number(
    (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1),
  );
}
