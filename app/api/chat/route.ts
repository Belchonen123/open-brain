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
import { isCurrentUserAdmin } from "@/lib/admin";
import type { Id } from "@/convex/_generated/dataModel";
import {
  buildSystemPrompt,
  buildTools,
  type TwinContext,
} from "@/lib/chat/agent-config";
import {
  buildContextBlock,
  parseCitations,
  type RetrievedChunk,
} from "@/lib/chat/citations";
import {
  CHAT_EFFORT,
  CHAT_MAX_MESSAGE_CHARS,
  CHAT_MAX_TOKENS,
  CHAT_MAX_TOOL_HOPS,
  CHAT_MODEL,
} from "@/lib/chat/model-config";
import {
  clientKeyFromHeaders,
  createRateLimiter,
} from "@/lib/chat/rate-limit";
import {
  sanitizeAudienceMode,
  sanitizeFindDocumentChunksInput,
  sanitizeFindLeadsInput,
  sanitizeGetLeadInput,
  sanitizeLeadPatch,
  sanitizeSearchConversationsInput,
  sanitizeSearchNewsInput,
  sanitizeSummarizeLeadActivityInput,
  sanitizeWriteProposal,
  type WritableToolName,
} from "@/lib/chat/sanitize";

export const runtime = "nodejs";

// Visitors: 20 messages per 5 minutes per address. Signed-in operators: 60.
const visitorLimiter = createRateLimiter({ limit: 20, windowMs: 5 * 60 * 1000 });
const operatorLimiter = createRateLimiter({ limit: 60, windowMs: 5 * 60 * 1000 });

// Convex document ids are lowercase letters and digits.
const CONVEX_ID_PATTERN = /^[a-z0-9]{16,64}$/;

const GENERIC_CHAT_ERROR =
  "The assistant could not finish that reply. Please try again in a moment.";
const REFUSAL_MESSAGE =
  "I can't help with that one. Ask me about Ben's work, AI for your operations, or today's AI news.";

type ChatRequestBody = {
  conversationId?: string;
  sessionId?: string;
  userMessage?: string;
  audienceMode?: "auto" | "basic" | "technical";
};

type TokenUsage = {
  input: number;
  output: number;
};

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

  if (!CONVEX_ID_PATTERN.test(conversationId)) {
    return NextResponse.json(
      { error: "conversationId is not valid." },
      { status: 400 },
    );
  }

  if (!userMessage) {
    return NextResponse.json(
      { error: "userMessage is required." },
      { status: 400 },
    );
  }

  if (userMessage.length > CHAT_MAX_MESSAGE_CHARS) {
    return NextResponse.json(
      {
        error: `Messages are limited to ${CHAT_MAX_MESSAGE_CHARS} characters. Please shorten it and try again.`,
      },
      { status: 413 },
    );
  }

  const convex = new ConvexHttpClient(convexUrl);
  const anthropic = new Anthropic({ apiKey: anthropicApiKey });
  const { getToken, userId } = await auth();
  // Operator tools (CRM search and proposed writes) are for accounts on the
  // operator list only; any other signed-in account is treated as a visitor.
  const isOperator = Boolean(userId) && (await isCurrentUserAdmin());
  const limit = isOperator
    ? operatorLimiter(`user:${userId}`)
    : visitorLimiter(`ip:${clientKeyFromHeaders(request.headers)}`);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `You are sending messages quickly. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }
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
        const twin = await loadTwin(convex, isOperator);
        const systemPrompt = [
          buildSystemPrompt(isOperator, audienceMode, twin),
          buildContextBlock(retrievedChunks as RetrievedChunk[]),
        ].join("\n\n");
        const messages = buildMessages(recentMessages, userMessage);
        let assistantText = "";
        let tokenUsage: TokenUsage | undefined;

        for (let turn = 0; turn < CHAT_MAX_TOOL_HOPS; turn += 1) {
          const result = await streamClaudeTurn({
            anthropic,
            messages,
            systemPrompt,
            tools,
            send,
          });
          assistantText += result.text;
          tokenUsage = mergeUsage(tokenUsage, result.tokenUsage);

          if (result.message.stop_reason === "refusal") {
            // The model declined; anything streamed so far is incomplete.
            const note = assistantText.trim() ? `

${REFUSAL_MESSAGE}` : REFUSAL_MESSAGE;
            assistantText += note;
            send("delta", { text: note });
            break;
          }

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
        // Log the detail server-side; never send raw provider errors to visitors.
        send("error", { error: GENERIC_CHAT_ERROR });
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

/**
 * Reads Ben's digital twin. The public persona is for everyone; the private
 * profile query is only attempted for the operator and is refused by Convex
 * for anyone else. A failure here must never break the chat.
 */
async function loadTwin(
  convex: ConvexHttpClient,
  isOperator: boolean,
): Promise<TwinContext | undefined> {
  try {
    const [publicTwin, privateTwin] = await Promise.all([
      convex.query(api.twin.getPublicPersona, {}),
      isOperator
        ? convex.query(api.twin.getPrivateProfile, {}).catch(() => null)
        : Promise.resolve(null),
    ]);

    return {
      publicPersona: publicTwin?.publicPersona ?? null,
      privateProfile: privateTwin?.privateProfile ?? null,
    };
  } catch (error) {
    console.error("Twin lookup failed; answering without it.", error);
    return undefined;
  }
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
    model: CHAT_MODEL,
    max_tokens: CHAT_MAX_TOKENS,
    output_config: { effort: CHAT_EFFORT },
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

