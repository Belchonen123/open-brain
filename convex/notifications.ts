import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireAdmin } from "./lib/auth";
import { logChange } from "./lib/audit";

const RESEND_API_URL = "https://api.resend.com/emails";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const FOLLOWUP_DEFAULT_OFFSET_MS = 3 * ONE_DAY_MS;

type LeadDoc = Doc<"leads">;

function getEnv() {
  const apiKey = process.env.RESEND_API_KEY;
  const operatorEmail = process.env.OPERATOR_EMAIL;
  const from = process.env.RESEND_FROM_EMAIL || "O.Ben <noreply@actualizer.ai>";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  return { apiKey, operatorEmail, from, appUrl };
}

async function sendEmail(args: {
  subject: string;
  html: string;
  text: string;
}) {
  const { apiKey, operatorEmail, from } = getEnv();
  if (!apiKey || !operatorEmail) {
    console.warn(
      "notifications: RESEND_API_KEY or OPERATOR_EMAIL missing; skipping email.",
    );
    return { ok: false, skipped: true };
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [operatorEmail],
      subject: args.subject,
      html: args.html,
      text: args.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.warn(
      `notifications: Resend send failed ${response.status}: ${body.slice(0, 300)}`,
    );
    return { ok: false, skipped: false };
  }

  return { ok: true, skipped: false };
}

export const _markAlerted = internalMutation({
  args: { leadId: v.id("leads"), at: v.number() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.leadId, { lastAlertAt: args.at });
  },
});

export const _getLeadAndLastMessages = internalQuery({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const lead = await ctx.db.get(args.leadId);
    if (!lead) return null;

    const messages: Doc<"messages">[] = [];
    if (!lead.conversationId.startsWith("manual:")) {
      const all = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", lead.conversationId as Id<"conversations">),
        )
        .order("desc")
        .take(6);
      for (const message of all) {
        if (message.role === "user") messages.push(message);
        if (messages.length >= 3) break;
      }
    }

    return { lead, messages: messages.reverse() };
  },
});

export const alertHotLead = internalAction({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const data = await ctx.runQuery(internal.notifications._getLeadAndLastMessages, {
      leadId: args.leadId,
    });
    if (!data) return { ok: false, reason: "lead_missing" };

    const { lead, messages } = data;
    const now = Date.now();
    if (lead.lastAlertAt && now - lead.lastAlertAt < ONE_DAY_MS) {
      return { ok: false, reason: "debounced" };
    }

    const { appUrl } = getEnv();
    const link = appUrl
      ? `${appUrl}/admin/leads/${lead._id}`
      : `/admin/leads/${lead._id}`;

    const subject = `Hot lead (${lead.score}) — ${lead.name || lead.email || "anon"}`;
    const fields = formatLeadFields(lead);
    const transcript = messages
      .map((m) => `- ${m.content.slice(0, 240)}`)
      .join("\n");
    const text = `${subject}\n\n${fields}\n\nRecent visitor messages:\n${transcript || "(none)"}\n\nOpen: ${link}\n`;
    const html = `<h2>${escapeHtml(subject)}</h2>
<pre style="font-family:ui-monospace,Menlo,monospace">${escapeHtml(fields)}</pre>
<h3>Recent visitor messages</h3>
<pre style="font-family:ui-monospace,Menlo,monospace">${escapeHtml(transcript || "(none)")}</pre>
<p><a href="${escapeHtml(link)}">Open lead</a></p>`;

    const result = await sendEmail({ subject, html, text });

    if (result.ok || result.skipped) {
      await ctx.runMutation(internal.notifications._markAlerted, {
        leadId: args.leadId,
        at: now,
      });
    }
    return { ok: result.ok };
  },
});

export const dailyDigest = internalAction({
  args: {},
  handler: async (ctx) => {
    const data = await ctx.runQuery(internal.notifications._digestData, {});
    const empty =
      data.dueFollowUps.length === 0 &&
      data.newLeads.length === 0 &&
      data.orphanConversations === 0;
    if (empty) return { ok: true, skipped: true };

    const { appUrl } = getEnv();
    const base = appUrl || "";

    const lines: string[] = [];
    lines.push(`Daily digest — ${new Date().toISOString().slice(0, 10)}`);
    lines.push("");
    lines.push(`Follow-ups due/overdue (${data.dueFollowUps.length}):`);
    for (const lead of data.dueFollowUps) {
      lines.push(
        `  - ${lead.name || lead.email || "anon"} · ${lead.status} · due ${new Date(
          lead.nextFollowUpAt ?? 0,
        )
          .toISOString()
          .slice(0, 10)} · ${base}/admin/leads/${lead._id}`,
      );
    }
    lines.push("");
    lines.push(`New leads in last 24h (${data.newLeads.length}):`);
    for (const lead of data.newLeads) {
      lines.push(
        `  - ${lead.name || lead.email || "anon"} · score ${lead.score} · source ${
          lead.source ?? "direct"
        }`,
      );
    }
    lines.push("");
    lines.push(`Conversations without a captured lead: ${data.orphanConversations}`);

    const text = lines.join("\n");
    const html = `<pre style="font-family:ui-monospace,Menlo,monospace">${escapeHtml(text)}</pre>`;
    return await sendEmail({ subject: "Open Brain — Daily digest", html, text });
  },
});

export const _digestData = internalQuery({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const since = now - ONE_DAY_MS;
    const [leads, conversations] = await Promise.all([
      ctx.db.query("leads").collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_lastMessage", (q) => q.gte("lastMessageAt", since))
        .collect(),
    ]);
    const dueFollowUps = leads
      .filter(
        (lead) =>
          typeof lead.nextFollowUpAt === "number" &&
          lead.nextFollowUpAt <= now &&
          lead.status !== "closed_won" &&
          lead.status !== "closed_lost" &&
          lead.status !== "closed",
      )
      .sort((a, b) => (a.nextFollowUpAt ?? 0) - (b.nextFollowUpAt ?? 0));
    const newLeads = leads
      .filter((lead) => lead._creationTime >= since)
      .sort((a, b) => b._creationTime - a._creationTime);

    const leadConvIds = new Set(
      leads
        .map((lead) => lead.conversationId)
        .filter((id) => typeof id === "string" && !id.startsWith("manual:")),
    );
    const orphanConversations = conversations.filter(
      (conv) => !leadConvIds.has(conv._id),
    ).length;

    return { dueFollowUps, newLeads, orphanConversations };
  },
});

export const todayData = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const now = Date.now();
    const since = now - ONE_DAY_MS;
    const [leads, conversations] = await Promise.all([
      ctx.db.query("leads").collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_lastMessage", (q) => q.gte("lastMessageAt", since))
        .collect(),
    ]);
    const dueFollowUps = leads
      .filter(
        (lead) =>
          typeof lead.nextFollowUpAt === "number" &&
          lead.nextFollowUpAt <= now &&
          lead.status !== "closed_won" &&
          lead.status !== "closed_lost" &&
          lead.status !== "closed",
      )
      .sort((a, b) => (a.nextFollowUpAt ?? 0) - (b.nextFollowUpAt ?? 0));
    const newLeads = leads
      .filter((lead) => lead._creationTime >= since)
      .sort((a, b) => b._creationTime - a._creationTime);
    const leadConvIds = new Set(
      leads
        .map((lead) => lead.conversationId)
        .filter((id) => typeof id === "string" && !id.startsWith("manual:")),
    );
    const orphanConversations = conversations
      .filter((conv) => !leadConvIds.has(conv._id))
      .sort((a, b) => b.lastMessageAt - a.lastMessageAt);

    return { dueFollowUps, newLeads, orphanConversations };
  },
});

export const markFollowUpDone = mutation({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const identity = await ctx.auth.getUserIdentity();
    const lead = await ctx.db.get(args.leadId);
    if (!lead) throw new Error("Lead not found.");
    const now = Date.now();
    await ctx.db.patch(args.leadId, {
      nextFollowUpAt: undefined,
      lastActivityAt: now,
    });
    const activityId = await ctx.db.insert("leadActivities", {
      leadId: args.leadId,
      conversationId: lead.conversationId.startsWith("manual:")
        ? undefined
        : (lead.conversationId as Id<"conversations">),
      kind: "follow_up",
      summary: "Marked follow-up done.",
      occurredAt: now,
      createdBy: identity?.subject,
    });
    await logChange(ctx, {
      action: "lead.follow_up_done",
      tableName: "leadActivities",
      recordId: activityId,
      after: await ctx.db.get(activityId),
      proposedByModel: false,
      actorUserId: identity?.subject,
    });
  },
});

export const snoozeFollowUp = mutation({
  args: { leadId: v.id("leads"), days: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const identity = await ctx.auth.getUserIdentity();
    const lead = await ctx.db.get(args.leadId);
    if (!lead) throw new Error("Lead not found.");
    const base = lead.nextFollowUpAt ?? Date.now();
    const next = base + args.days * ONE_DAY_MS;
    await ctx.db.patch(args.leadId, {
      nextFollowUpAt: next,
      lastActivityAt: Date.now(),
    });
    await logChange(ctx, {
      action: "lead.follow_up_snooze",
      tableName: "leads",
      recordId: args.leadId,
      before: lead,
      after: await ctx.db.get(args.leadId),
      proposedByModel: false,
      actorUserId: identity?.subject,
    });
  },
});

export const _autoFollowUpOnConsultDone = internalMutation({
  args: { leadId: v.id("leads"), actorUserId: v.string() },
  handler: async (ctx, args) => {
    const lead = await ctx.db.get(args.leadId);
    if (!lead || lead.status !== "consult_done") return;

    const now = Date.now();
    if (!lead.nextFollowUpAt) {
      await ctx.db.patch(args.leadId, {
        nextFollowUpAt: now + FOLLOWUP_DEFAULT_OFFSET_MS,
      });
    }

    await ctx.db.insert("leadActivities", {
      leadId: args.leadId,
      conversationId: lead.conversationId.startsWith("manual:")
        ? undefined
        : (lead.conversationId as Id<"conversations">),
      kind: "follow_up",
      summary: "Auto follow-up scheduled after consult_done.",
      occurredAt: now,
      createdBy: `system:${args.actorUserId}`,
    });
  },
});

function formatLeadFields(lead: LeadDoc) {
  const rows = [
    ["Name", lead.name],
    ["Email", lead.email],
    ["Company", lead.company],
    ["Interest", lead.interest],
    ["Project type", lead.projectType],
    ["Budget signal", lead.budgetSignal],
    ["Status", lead.status],
    ["Score", String(lead.score)],
    ["Source", lead.source ?? "direct"],
  ];
  return rows
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n");
}

function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
