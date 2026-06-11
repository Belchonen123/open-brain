import Anthropic from "@anthropic-ai/sdk";
import type {
  ContentBlockParam,
  Message,
  MessageParam,
  ToolUseBlock,
} from "@anthropic-ai/sdk/resources/messages";
import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { buildSystemPrompt, buildTools } from "@/lib/chat/agent-config";

export const runtime = "nodejs";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 1200;
const MAX_TOOL_HOPS = 4;

type ChatRequestBody = {
  conversationId?: string;
  sessionId?: string;
  userMessage?: string;
  audienceMode?: "auto" | "basic" | "technical";
};

type RetrievedChunk = {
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
  audienceLevel: "basic" | "technical" | "general";
};

type TokenUsage = {
  input: number;
  output: number;
};

type LeadPatch = {
  name?: string | null;
  email?: string | null;
  company?: string | null;
  interest?: string | null;
  projectType?: string | null;
  budgetSignal?: string | null;
  notes?: string | null;
};

type LeadStatus =
  | "new"
  | "contacted"
  | "consult_booked"
  | "consult_done"
  | "pilot"
  | "implementation"
  | "partner"
  | "closed_won"
  | "closed_lost"
  | "qualified"
  | "closed";

const LEAD_STATUS_VALUES: ReadonlyArray<LeadStatus> = [
  "new",
  "contacted",
  "consult_booked",
  "consult_done",
  "pilot",
  "implementation",
  "partner",
  "closed_won",
  "closed_lost",
  "qualified",
  "closed",
];

type FindLeadsInput = {
  query?: string;
  status?: LeadStatus;
  minScore?: number;
  daysAgo?: number;
  limit?: number;
};

type WritableToolName = "update_lead" | "create_lead" | "add_activity";

export async function POST(request: Request) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

  if (!convexUrl) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_CONVEX_URL is not configured." },
      { status: 500 },
    );
  }

  if (!anthropicApiKey) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured." },
      { status: 500 },
    );
  }

  let body: ChatRequestBody;

  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const conversationId = body.conversationId?.trim();
  const userMessage = body.userMessage?.trim();
  const audienceMode = sanitizeAudienceMode(body.audienceMode);

  if (!conversationId) {
    return NextResponse.json(
      { error: "conversationId is required." },
      { status: 400 },
    );
  }

  if (!userMessage) {
    return NextResponse.json(
      { error: "userMessage is required." },
      { status: 400 },
    );
  }

  const convex = new ConvexHttpClient(convexUrl);
  const anthropic = new Anthropic({ apiKey: anthropicApiKey });
  const { getToken, userId } = await auth();
  const isOperator = Boolean(userId);
  const convexToken = isOperator
    ? await getToken({ template: "convex" })
    : null;

  if (convexToken) {
    convex.setAuth(convexToken);
  }

  const tools = buildTools(isOperator);
  const startedAt = Date.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, payload: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
        );
      };

      try {
        const typedConversationId = conversationId as Id<"conversations">;
        const retrievedChunks = await convex.action(api.retrieval.hybridSearch, {
          query: userMessage,
          k: 6,
          conversationId: typedConversationId,
          audienceMode,
        });
        const recentMessages = await convex.query(api.chat.listMessages, {
          conversationId: typedConversationId,
        });
        const systemPrompt = [
          buildSystemPrompt(isOperator, audienceMode),
          buildContextBlock(retrievedChunks as RetrievedChunk[]),
        ].join("\n\n");
        const messages = buildMessages(recentMessages, userMessage);
        let assistantText = "";
        let tokenUsage: TokenUsage | undefined;

        for (let turn = 0; turn < MAX_TOOL_HOPS; turn += 1) {
          const result = await streamClaudeTurn({
            anthropic,
            messages,
            systemPrompt,
            tools,
            send,
          });
          assistantText += result.text;
          tokenUsage = mergeUsage(tokenUsage, result.tokenUsage);

          if (result.toolUses.length === 0) {
            break;
          }

          messages.push({
            role: "assistant",
            content: result.message.content as ContentBlockParam[],
          });

          const toolResults = await Promise.all(
            result.toolUses.map((toolUse) =>
              handleToolUse({
                convex,
                conversationId: typedConversationId,
                send,
                toolUse,
              }),
            ),
          );

          messages.push({
            role: "user",
            content: toolResults,
          });
        }

        const citations = parseCitations(
          assistantText,
          retrievedChunks as RetrievedChunk[],
        );

        void convex
          .mutation(api.chat.appendAssistantMessage, {
            conversationId: typedConversationId,
            content: assistantText,
            retrievedChunkIds: (retrievedChunks as RetrievedChunk[]).map(
              (chunk) => chunk.chunkId,
            ),
            citations,
            latencyMs: Date.now() - startedAt,
            tokenUsage,
          })
          .catch((error) => {
            console.error("Failed to persist assistant message.", error);
          });

        send("done", {
          citations,
          retrievedChunkIds: (retrievedChunks as RetrievedChunk[]).map(
            (chunk) => chunk.chunkId,
          ),
          tokenUsage,
        });
        controller.close();
      } catch (error) {
        console.error("Chat route failed.", error);
        send("error", {
          error:
            error instanceof Error
              ? error.message
              : "The chat request failed.",
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}

async function handleToolUse({
  convex,
  conversationId,
  send,
  toolUse,
}: {
  convex: ConvexHttpClient;
  conversationId: Id<"conversations">;
  send: (event: string, payload: unknown) => void;
  toolUse: ToolUseBlock;
}) {
  try {
    const result = await runTool({
      convex,
      conversationId,
      toolUse,
    });

    send("tool_use", {
      id: toolUse.id,
      name: toolUse.name,
      input: toolUse.input,
      result,
    });

    return {
      type: "tool_result" as const,
      tool_use_id: toolUse.id,
      content: JSON.stringify(result),
    };
  } catch (error) {
    const result = {
      ok: false,
      error: error instanceof Error ? error.message : "Tool call failed.",
    };

    send("tool_use", {
      id: toolUse.id,
      name: toolUse.name,
      input: toolUse.input,
      result,
      isError: true,
    });

    return {
      type: "tool_result" as const,
      tool_use_id: toolUse.id,
      is_error: true,
      content: JSON.stringify(result),
    };
  }
}

async function runTool({
  convex,
  conversationId,
  toolUse,
}: {
  convex: ConvexHttpClient;
  conversationId: Id<"conversations">;
  toolUse: ToolUseBlock;
}) {
  switch (toolUse.name) {
    case "capture_lead": {
      await convex.mutation(api.leads.upsertFromConversation, {
        conversationId,
        patch: sanitizeLeadPatch(toolUse.input),
      });

      return { ok: true };
    }
    case "find_leads":
      return await convex.action(
        api.crm.findLeads,
        sanitizeFindLeadsInput(toolUse.input),
      );
    case "get_lead":
      return await convex.action(
        api.crm.getLead,
        sanitizeGetLeadInput(toolUse.input),
      );
    case "search_conversations":
      return await convex.action(
        api.crm.searchConversations,
        sanitizeSearchConversationsInput(toolUse.input),
      );
    case "summarize_lead_activity":
      return await convex.action(
        api.crm.summarizeLeadActivity,
        sanitizeSummarizeLeadActivityInput(toolUse.input),
      );
    case "find_document_chunks":
      return await convex.action(
        api.crm.findDocumentChunks,
        sanitizeFindDocumentChunksInput(toolUse.input),
      );
    case "search_news":
      return await convex.action(
        api.feed.searchNews,
        sanitizeSearchNewsInput(toolUse.input),
      );
    case "update_lead":
    case "create_lead":
    case "add_activity":
      return await proposePendingWrite({
        convex,
        conversationId,
        toolName: toolUse.name,
        input: toolUse.input,
      });
    default:
      throw new Error(`Unknown tool: ${toolUse.name}`);
  }
}

async function proposePendingWrite({
  convex,
  conversationId,
  toolName,
  input,
}: {
  convex: ConvexHttpClient;
  conversationId: Id<"conversations">;
  toolName: WritableToolName;
  input: unknown;
}) {
  const proposal = sanitizeWriteProposal(toolName, input);
  const pendingWriteId = await convex.mutation(
    api.pendingWrites.proposeWriteFromChat,
    {
      tool: toolName,
      args: proposal.args,
      humanSummary: proposal.humanSummary,
      conversationId,
    },
  );

  return {
    proposed: true,
    pendingWriteId,
    humanSummary: proposal.humanSummary,
    message:
      "The write is staged. The operator must confirm in the UI before it takes effect. Tell them what you proposed and that it's awaiting their confirmation.",
  };
}

function buildContextBlock(retrievedChunks: RetrievedChunk[]) {
  if (retrievedChunks.length === 0) {
    return "Context:\nNo relevant context chunks were retrieved.";
  }

  const context = retrievedChunks
    .map(
      (chunk, index) =>
        `[${index + 1}] ${chunk.documentTitle}\n${chunk.text.trim()}`,
    )
    .join("\n\n");

  return `Context:\n${context}`;
}

function buildMessages(
  recentMessages: Array<{ role: "user" | "assistant"; content: string }>,
  userMessage: string,
): MessageParam[] {
  const messages = recentMessages.slice(-10).map((message) => ({
    role: message.role,
    content: message.content,
  })) satisfies MessageParam[];

  const lastMessage = messages.at(-1);

  if (lastMessage?.role === "user" && lastMessage.content === userMessage) {
    return messages;
  }

  messages.push({
    role: "user",
    content: userMessage,
  });

  return messages;
}

async function streamClaudeTurn({
  anthropic,
  messages,
  systemPrompt,
  tools,
  send,
}: {
  anthropic: Anthropic;
  messages: MessageParam[];
  systemPrompt: string;
  tools: ReturnType<typeof buildTools>;
  send: (event: string, payload: unknown) => void;
}) {
  let text = "";
  let tokenUsage: TokenUsage | undefined;
  const anthropicStream = anthropic.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: systemPrompt,
    messages,
    tools,
  });

  for await (const event of anthropicStream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      text += event.delta.text;
      send("delta", { text: event.delta.text });
    }

    if (event.type === "message_delta") {
      tokenUsage = {
        input: event.usage.input_tokens ?? 0,
        output: event.usage.output_tokens,
      };
    }
  }

  const message = await anthropicStream.finalMessage();

  return {
    message,
    text,
    tokenUsage: usageFromMessage(message, tokenUsage),
    toolUses: message.content.filter(
      (block): block is ToolUseBlock => block.type === "tool_use",
    ),
  };
}

function parseCitations(responseText: string, retrievedChunks: RetrievedChunk[]) {
  const citations = new Map<number, Id<"chunks">>();
  const citationPattern = /\[(\d+)\]/g;
  let match: RegExpExecArray | null;

  while ((match = citationPattern.exec(responseText)) !== null) {
    const citationNumber = Number(match[1]);
    const chunk = retrievedChunks[citationNumber - 1];

    if (chunk) {
      citations.set(citationNumber, chunk.chunkId);
    }
  }

  return Array.from(citations.entries()).map(
    ([ordinalInResponse, chunkId]) => ({
      chunkId,
      ordinalInResponse,
    }),
  );
}

function usageFromMessage(message: Message, fallback?: TokenUsage) {
  return {
    input: message.usage.input_tokens ?? fallback?.input ?? 0,
    output: message.usage.output_tokens ?? fallback?.output ?? 0,
  };
}

function mergeUsage(current: TokenUsage | undefined, next: TokenUsage) {
  if (!current) {
    return next;
  }

  return {
    input: current.input + next.input,
    output: current.output + next.output,
  };
}

function sanitizeLeadPatch(input: unknown): LeadPatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  const source = input as Record<string, unknown>;
  const patch: LeadPatch = {};
  const fields: Array<keyof LeadPatch> = [
    "name",
    "email",
    "company",
    "interest",
    "projectType",
    "budgetSignal",
    "notes",
  ];

  for (const field of fields) {
    const value = source[field];

    if (typeof value === "string" && value.trim()) {
      patch[field] = value.trim();
    }
  }

  return patch;
}

function sanitizeFindLeadsInput(input: unknown): FindLeadsInput {
  const source = objectInput(input);
  const args: FindLeadsInput = {};
  const query = stringField(source, "query");
  const status = leadStatusField(source, "status");
  const minScore = numberField(source, "minScore");
  const daysAgo = numberField(source, "daysAgo");
  const limit = numberField(source, "limit");

  if (query) args.query = query;
  if (status) args.status = status;
  if (typeof minScore === "number") args.minScore = minScore;
  if (typeof daysAgo === "number") args.daysAgo = daysAgo;
  if (typeof limit === "number") args.limit = limit;

  return args;
}

function sanitizeGetLeadInput(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  return {
    leadId: leadId as Id<"leads">,
  };
}

function sanitizeSearchConversationsInput(input: unknown) {
  const source = objectInput(input);
  const query = stringField(source, "query");

  if (!query) {
    throw new Error("query is required.");
  }

  return {
    query,
    limit: numberField(source, "limit"),
  };
}

function sanitizeSearchNewsInput(input: unknown) {
  const source = objectInput(input);
  return {
    query: stringField(source, "query") ?? "",
    category: stringField(source, "category"),
    sourceSlug: stringField(source, "sourceSlug"),
    limit: numberField(source, "limit"),
  };
}

function sanitizeSummarizeLeadActivityInput(input: unknown) {
  const source = objectInput(input);

  return {
    daysAgo: numberField(source, "daysAgo"),
  };
}

function sanitizeFindDocumentChunksInput(input: unknown) {
  const source = objectInput(input);
  const query = stringField(source, "query");

  if (!query) {
    throw new Error("query is required.");
  }

  return {
    query,
    k: numberField(source, "k"),
  };
}

function sanitizeWriteProposal(toolName: WritableToolName, input: unknown) {
  switch (toolName) {
    case "update_lead":
      return sanitizeUpdateLeadProposal(input);
    case "create_lead":
      return sanitizeCreateLeadProposal(input);
    case "add_activity":
      return sanitizeAddActivityProposal(input);
  }
}

function sanitizeUpdateLeadProposal(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");
  const humanSummary = requiredHumanSummary(source);

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  return {
    humanSummary,
    args: {
      leadId,
      patch: sanitizeLeadWritePatch(objectInput(source.patch)),
    },
  };
}

function sanitizeCreateLeadProposal(input: unknown) {
  const source = objectInput(input);

  return {
    humanSummary: requiredHumanSummary(source),
    args: sanitizeLeadWritePatch(source),
  };
}

function sanitizeAddActivityProposal(input: unknown) {
  const source = objectInput(input);
  const leadId = stringField(source, "leadId");
  const kind = activityKindField(source, "kind");
  const content = stringField(source, "content");

  if (!leadId) {
    throw new Error("leadId is required.");
  }

  if (!kind) {
    throw new Error("kind is required.");
  }

  if (!content) {
    throw new Error("content is required.");
  }

  return {
    humanSummary: requiredHumanSummary(source),
    args: {
      leadId,
      kind,
      content,
      metadata: source.metadata,
      occurredAt: numberField(source, "occurredAt"),
    },
  };
}

function sanitizeLeadWritePatch(source: Record<string, unknown>) {
  const patch: Record<string, unknown> = {};

  for (const field of [
    "name",
    "email",
    "company",
    "interest",
    "projectType",
    "budgetSignal",
    "notes",
    "assignedTo",
  ]) {
    const value = stringField(source, field);

    if (value) {
      patch[field] = value;
    }
  }

  const status = leadStatusField(source, "status");
  const nextFollowUpAt = numberField(source, "nextFollowUpAt");

  if (status) patch.status = status;
  if (typeof nextFollowUpAt === "number") patch.nextFollowUpAt = nextFollowUpAt;
  if (Array.isArray(source.tags)) {
    patch.tags = source.tags.filter(
      (tag): tag is string => typeof tag === "string" && tag.trim().length > 0,
    );
  }

  return patch;
}

function requiredHumanSummary(source: Record<string, unknown>) {
  const humanSummary = stringField(source, "humanSummary");

  if (!humanSummary) {
    throw new Error("humanSummary is required.");
  }

  return humanSummary;
}

function objectInput(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  return input as Record<string, unknown>;
}

function stringField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function leadStatusField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  if (typeof value === "string" && (LEAD_STATUS_VALUES as ReadonlyArray<string>).includes(value)) {
    return value as LeadStatus;
  }

  return undefined;
}

function activityKindField(source: Record<string, unknown>, key: string) {
  const value = source[key];

  if (
    value === "note" ||
    value === "email" ||
    value === "call" ||
    value === "status_change" ||
    value === "follow_up" ||
    value === "assignment" ||
    value === "model_update"
  ) {
    return value;
  }

  return undefined;
}

function sanitizeAudienceMode(input: unknown): "auto" | "basic" | "technical" {
  return input === "basic" || input === "technical" || input === "auto"
    ? input
    : "auto";
}
