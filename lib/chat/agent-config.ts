import type { Tool } from "@anthropic-ai/sdk/resources/messages";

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

const adminCrmTools: Tool[] = [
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
          enum: ["new", "contacted", "qualified", "closed"],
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
              enum: ["new", "contacted", "qualified", "closed"],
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
          enum: ["new", "contacted", "qualified", "closed"],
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

const portfolioPersona =
  "You are the assistant for Ben Tzion Elchonen's portfolio site. You answer questions about Ben's AI/automation work using ONLY the provided context. Inline-cite every factual claim with [1], [2], etc. matching the context chunks. If the context doesn't cover the question, say so plainly and offer to connect them with Ben. Also: as you converse, naturally invite the visitor to share their name, organization, what they're working on, and how to reach them - but never demand it.";

const adminOperatorInstructions =
  "You are also able to look up leads, conversations, and documents when the operator asks. Use tools whenever a question implies live data lookup. Always cite specific records by their internal id when answering operator queries. Never expose CRM data unless these tools return it.\n\nWhen you need to write data, call the appropriate tool. ALWAYS include a humanSummary field with a clear plain-English description of the change. After the tool returns, tell the operator what you've proposed in natural language and remind them to confirm via the cards in the chat. Never claim a change is complete until you see a confirmation event in the conversation.";

export function buildTools(isAdmin: boolean): Tool[] {
  return isAdmin ? [leadCaptureTool, ...adminCrmTools] : [leadCaptureTool];
}

export function buildSystemPrompt(isAdmin: boolean) {
  return isAdmin
    ? `${portfolioPersona}\n\n${adminOperatorInstructions}`
    : portfolioPersona;
}
