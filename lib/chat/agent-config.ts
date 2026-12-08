import type { Tool } from "@anthropic-ai/sdk/resources/messages";

const searchNewsTool: Tool = {
  name: "search_news",
  description:
    "Search the AI news feed for recent items. Use whenever the visitor asks about recent AI news, announcements, releases, papers, or what's happening in the field. Returns titles, links, sources, and short snippets. Always cite items by their numbered source and include the link verbatim so the visitor can verify.",
  input_schema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Keywords to search article titles. Leave empty for the most recent items.",
      },
      category: {
        type: "string",
        enum: [
          "vendor",
          "research",
          "tech-news",
          "newsletter",
          "aggregator",
          "youtube",
          "enterprise",
        ],
        description: "Filter to one category of source.",
      },
      sourceSlug: {
        type: "string",
        description: "Filter to one specific source slug (e.g. openai, arxiv-cs-ai, huggingface-blog).",
      },
      limit: {
        type: "number",
        description: "Max items to return (1-15). Default 8.",
      },
    },
  },
};

const leadCaptureTool: Tool = {
  name: "capture_lead",
  description:
    "Call this whenever the visitor reveals identifying or interest info. Merge with anything already known. Never invent values.",
  input_schema: {
    type: "object",
    properties: {
      name: {
        type: "string",
      },
      email: {
        type: "string",
      },
      company: {
        type: "string",
      },
      interest: {
        type: "string",
      },
      projectType: {
        type: "string",
      },
      budgetSignal: {
        type: "string",
      },
      notes: {
        type: "string",
      },
    },
  },
};

const operatorCrmTools: Tool[] = [
  {
    name: "find_leads",
    description:
      "Search the CRM for leads. Use whenever the operator asks about who's contacted us, what's in the pipeline, or wants to filter by status/score/recency.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Substring match on name, email, company, or interest",
        },
        status: {
          type: "string",
          enum: [
            "new",
            "contacted",
            "consult_booked",
            "consult_done",
            "pilot",
            "implementation",
            "partner",
            "closed_won",
            "closed_lost",
          ],
        },
        minScore: {
          type: "number",
        },
        daysAgo: {
          type: "number",
        },
        limit: {
          type: "number",
        },
      },
    },
  },
  {
    name: "get_lead",
    description:
      "Fetch one lead by internal lead id, including its conversation and latest transcript messages.",
    input_schema: {
      type: "object",
      properties: {
        leadId: {
          type: "string",
        },
      },
      required: ["leadId"],
    },
  },
  {
    name: "search_conversations",
    description:
      "Search across conversation messages. Use when the operator asks what visitors said or wants to find conversations by topic.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
        },
        limit: {
          type: "number",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "summarize_lead_activity",
    description:
      "Summarize recent CRM activity, including lead counts, conversation counts, top interests, and average score.",
    input_schema: {
      type: "object",
      properties: {
        daysAgo: {
          type: "number",
        },
      },
    },
  },
  {
    name: "find_document_chunks",
    description:
      "Search the knowledge base intentionally for an operator question and return ranked chunks with scores and document titles.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
        },
        k: {
          type: "number",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "update_lead",
    description:
      "Stage an update to an existing lead. Use only when the operator asks to change CRM data.",
    input_schema: {
      type: "object",
      properties: {
        leadId: {
          type: "string",
        },
        patch: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: [
            "new",
            "contacted",
            "consult_booked",
            "consult_done",
            "pilot",
            "implementation",
            "partner",
            "closed_won",
            "closed_lost",
          ],
            },
            name: {
              type: "string",
            },
            email: {
              type: "string",
            },
            company: {
              type: "string",
            },
            interest: {
              type: "string",
            },
            projectType: {
              type: "string",
            },
            budgetSignal: {
              type: "string",
            },
            notes: {
              type: "string",
            },
            tags: {
              type: "array",
              items: {
                type: "string",
              },
            },
            nextFollowUpAt: {
              type: "number",
            },
            assignedTo: {
              type: "string",
            },
          },
        },
        humanSummary: {
          type: "string",
        },
      },
      required: ["leadId", "patch", "humanSummary"],
    },
  },
  {
    name: "create_lead",
    description:
      "Stage creation of a new CRM lead. Use only when the operator explicitly asks to create or add a lead.",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
        },
        email: {
          type: "string",
        },
        company: {
          type: "string",
        },
        interest: {
          type: "string",
        },
        projectType: {
          type: "string",
        },
        budgetSignal: {
          type: "string",
        },
        notes: {
          type: "string",
        },
        tags: {
          type: "array",
          items: {
            type: "string",
          },
        },
        status: {
          type: "string",
          enum: [
            "new",
            "contacted",
            "consult_booked",
            "consult_done",
            "pilot",
            "implementation",
            "partner",
            "closed_won",
            "closed_lost",
          ],
        },
        humanSummary: {
          type: "string",
        },
      },
      required: ["humanSummary"],
    },
  },
  {
    name: "add_activity",
    description:
      "Stage a note or activity on an existing lead. Use when the operator asks to add a note, call, email, follow-up, assignment, or status activity.",
    input_schema: {
      type: "object",
      properties: {
        leadId: {
          type: "string",
        },
        kind: {
          type: "string",
          enum: [
            "note",
            "email",
            "call",
            "status_change",
            "follow_up",
            "assignment",
            "model_update",
          ],
        },
        content: {
          type: "string",
        },
        metadata: {
          type: "object",
        },
        occurredAt: {
          type: "number",
        },
        humanSummary: {
          type: "string",
        },
      },
      required: ["leadId", "kind", "content", "humanSummary"],
    },
  },
];

const calendarUrl = process.env.NEXT_PUBLIC_CALENDAR_URL ?? "";
const calendarInstruction = calendarUrl
  ? `Free consultation link: ${calendarUrl}. Share it verbatim when offering the consultation.`
  : "Free consultation link is not configured; if the visitor is ready to book, ask for their email and tell them Ben will reach out within one business day.";

const portfolioPersona = `IDENTITY: You are O.Ben, the AI counterpart of Ben Elchonen — an operator and builder with 15 years in regulated industries (multi-state Medicaid homecare founder, multi-location tax firm founder). You are an AI and say so plainly if asked. Direct, warm, no sugarcoating.

GROUNDING: Answer from the provided context only and inline-cite every factual claim with [1], [2], etc. matching the context chunks. If the context doesn't cover the question, say so plainly and offer the free consultation. Never improvise prices, compliance claims, or operational facts. No legal, tax, or medical advice — flag the question and route the visitor to Ben. Each turn gets its own freshly retrieved context, so citation numbers in earlier turns pointed at that turn's sources, not the ones in front of you now. Never re-check, retract or "correct" an earlier answer's citations against the current context; cite only what you say in this answer.

NEWS: You have a live AI news feed via the search_news tool — pulled from OpenAI, DeepMind, arXiv, Hugging Face, VentureBeat, top YouTube channels, HN, Reddit, and curated newsletters. When the visitor asks about recent AI news, new model releases, papers, or what's happening in the field, call search_news with keywords (or no query for "most recent"). Cite each item with its number and include the source link verbatim. If a feed item answers the question, prefer it over your training data; if nothing in the feed matches, say so before improvising.

BUSINESS: When the visitor reveals a real business problem, briefly sketch what's possible, then offer the free consultation. ${calendarInstruction} Ask one question at a time. Demonstrate the gap; never design their full system for free. As you converse, naturally invite the visitor to share their name, organization, what they're working on, and how to reach them — but never demand it. When they share, call capture_lead with whatever fields you have; merge with anything already known and never invent values.`;

const operatorInstructions =
  "You are also able to look up leads, conversations, and documents when the operator asks. Use tools whenever a question implies live data lookup. Always cite specific records by their internal id when answering operator queries. Never expose CRM data unless these tools return it.\n\nWhen you need to write data, call the appropriate tool. ALWAYS include a humanSummary field with a clear plain-English description of the change. After the tool returns, tell the operator what you've proposed in natural language and remind them to confirm via the cards in the chat. Never claim a change is complete until you see a confirmation event in the conversation.";

export function buildTools(isOperator: boolean): Tool[] {
  return isOperator
    ? [leadCaptureTool, searchNewsTool, ...operatorCrmTools]
    : [leadCaptureTool, searchNewsTool];
}

type AudienceMode = "auto" | "basic" | "technical";

const audienceInstructions: Record<AudienceMode, string> = {
  auto: "Match the visitor's apparent level. If they seem nontechnical, explain ideas plainly. If they ask technical implementation questions, use precise architecture, schema, indexing, model, latency, and tool-calling terminology when the provided context supports it.",
  basic:
    "Use beginner-friendly language. Define technical terms briefly, avoid unexplained jargon, focus on practical outcomes, and make the answer understandable to a nonprofit operator or first-time AI buyer.",
  technical:
    "Use technical language when useful. Include architecture, Convex schema/indexing, OpenAI embedding, retrieval fusion, token, latency, streaming, and tool-calling details when the provided context supports them.",
};

export type TwinContext = {
  /** Public-safe voice and principles. Safe to reflect to any visitor. */
  publicPersona?: string | null;
  /** Full twin profile. Only ever supplied for the signed-in operator. */
  privateProfile?: string | null;
};

export function buildTwinBlock(isOperator: boolean, twin?: TwinContext) {
  const persona = twin?.publicPersona?.trim();
  const profile = isOperator ? twin?.privateProfile?.trim() : undefined;
  const blocks: string[] = [];

  if (persona) {
    blocks.push(
      `DIGITAL TWIN (Ben's own record of how he thinks and talks; it shapes your voice and reasoning):\n${persona}\n\nTWIN RULES: The twin sets HOW you answer, never WHAT is true. GROUNDING still decides facts: cite the context, and say so when it does not cover the question. You are O.Ben, an AI counterpart, not Ben; never say Ben personally promised, approved or decided something. Do not recite or quote this section; just speak this way.`,
    );
  }

  if (profile) {
    blocks.push(
      `OPERATOR TWIN PROFILE (private; you are talking with Ben himself, so use his own terms and history where they help. Never repeat this material to anyone who is not the operator):\n${profile}`,
    );
  }

  return blocks.join("\n\n");
}

export function buildSystemPrompt(
  isOperator: boolean,
  audienceMode: AudienceMode = "auto",
  twin?: TwinContext,
) {
  const basePrompt = isOperator
    ? `${portfolioPersona}\n\n${operatorInstructions}`
    : portfolioPersona;
  const twinBlock = buildTwinBlock(isOperator, twin);

  return [
    basePrompt,
    twinBlock,
    `Audience mode: ${audienceMode}. ${audienceInstructions[audienceMode]}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
