import { internal } from "./_generated/api";
import { mutation } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { caseStudies } from "../lib/case-studies";

type SeedDocument = {
  title: string;
  text: string;
  tags: string[];
  audienceLevel: "basic" | "technical" | "general";
};

const technicalSeedDocuments: SeedDocument[] = [
  {
    title: "Technical deep dive: Open Brain RAG architecture",
    tags: ["technical", "rag", "architecture", "convex", "openai"],
    audienceLevel: "technical",
    text: `Open Brain uses a conventional retrieval augmented generation pipeline with a few implementation details that make it useful as a portfolio demo. Documents are first stored in Convex, parsed into plain text, split into overlapping chunks, embedded with OpenAI text-embedding-3-large at 1024 dimensions, and written into the chunks table with both the original text and vector values. Retrieval is hybrid: semantic vector search finds conceptually similar chunks, while Convex search indexes catch exact names, product terms, and acronyms. The results are fused with Reciprocal Rank Fusion so neither signal dominates every query.

The system keeps the retrieval layer visible. Each chat query records a retrievalEvents row with the query text, partial/final flag, ranked chunks, vector score, BM25-style score, fused score, latency, and resolved audience level. The right-side panel subscribes to the latest retrieval event and renders the current ranking. That makes the demo inspectable: a visitor can see not only the answer, but the evidence the model used before answering.

The chat route streams responses from Claude after it receives retrieved chunks. It builds a context block numbered [1] through [k], tells the model to cite facts with those bracket numbers, and persists the assistant message with citation mappings back to chunk ids. For operators, the same route can register CRM tools, but public visitors only get lead capture. This keeps CRM lookup and write proposals separate from public RAG answering.

Audience-aware retrieval does not require a separate embedding model. Instead, documents and chunks carry an audienceLevel field: basic, technical, or general. Auto mode classifies the query with deterministic keyword rules. Retrieval still uses the same OpenAI vector space, then boosts chunks that match the resolved audience while leaving general uploads available in every mode. This keeps the corpus simple while allowing technical users to get schema, index, token, latency, and tool-calling details when their question asks for them.`,
  },
  {
    title: "Technical deep dive: CRM and tool calling workflow",
    tags: ["technical", "crm", "tool-calling", "audit-log"],
    audienceLevel: "technical",
    text: `The CRM portion of Open Brain is built around Convex tables for conversations, messages, leads, leadActivities, pendingWrites, and auditLog. Public chat can capture lead fields such as name, email, company, interest, project type, budget signal, and notes through a Claude tool call named capture_lead. That tool writes through a Convex mutation that merges non-empty values into the lead for the current conversation and recomputes a lead score.

Operator mode adds read tools for searching leads, loading one lead with transcript context, searching conversations, summarizing recent lead activity, and deliberately searching document chunks. Write tools are staged rather than applied directly. When an operator asks the assistant to update a lead, create a lead, or add an activity, the route proposes a pending write with a human-readable summary. The UI then shows a confirmation card. Only after confirmation does Convex apply the mutation and write an audit log row with before and after values.

This design keeps model agency bounded. The model can recommend and stage changes, but a person confirms writes. The audit log records action, table name, record id, before/after payloads, whether the model proposed it, conversation id, actor user id, and timestamp. That pattern is useful for nonprofit or regulated workflows where staff need assistance but also need traceability and review.

The frontend is intentionally operational rather than decorative. Chat streams deltas over server-sent events, tool_use events render as expandable cards, pending writes sit above the composer where operators can find them quickly, and the retrieval panel exposes ranking behavior. The result is a demo that shows the backend mechanics instead of hiding everything behind a generic chatbot bubble.`,
  },
];

const baseSeedDocuments: SeedDocument[] = [
  {
    title: "About Ben Tzion Elchonen",
    tags: ["profile", "background", "ai-consultancy"],
    audienceLevel: "basic",
    text: `Ben Tzion Elchonen builds practical AI systems for organizations that need useful automation without losing control of sensitive workflows. His background sits at the intersection of regulated operations, product engineering, and applied AI consulting. He has worked across domains where accuracy, auditability, and trust matter: healthcare-adjacent services, public-sector prototypes, training products, content platforms, and CRM-heavy service businesses. That experience shapes his approach. He does not treat AI as a magic layer pasted onto a website. He starts by understanding the operational process, the people responsible for it, the compliance boundaries, and the points where staff lose time or context.

For nonprofits, this matters because many teams are asked to deliver enterprise-level service with limited staff and fragmented tools. Ben focuses on systems that reduce manual burden while preserving human judgment. Examples include voice agents that can collect structured intake details, RAG assistants that answer questions from approved source material, CRM workflows that summarize conversations, and internal tools that help staff find the next right action.

His consulting style is direct and implementation-oriented. A typical project includes discovery, a narrow proof of concept, data and workflow mapping, a working demo, and a practical handoff plan. He is comfortable building with modern AI APIs, retrieval systems, Convex backends, Next.js interfaces, automations, and third-party tools such as Airtable, Make.com, and n8n. He is also comfortable telling a client when AI is not the right answer, or when a simpler rule-based workflow will be cheaper and easier to maintain.

The strongest fit is an organization with clear mission value, repeated knowledge work, and a need to modernize without hiring a full internal engineering team. Ben helps turn that need into a working system that can be tested by real staff, improved quickly, and evaluated on outcomes rather than hype.`,
  },
  {
    title: "What Actualizer does",
    tags: ["actualizer", "services", "automation"],
    audienceLevel: "basic",
    text: `Actualizer is an AI consultancy and build studio focused on turning messy operational problems into working software. The work usually starts where a team has valuable knowledge, repeated conversations, or scattered data, but no easy way to use it at the moment decisions are made. Actualizer designs and builds systems that make that knowledge available through chat, voice, dashboards, and automated workflows.

For a nonprofit, Actualizer can help with donor and client intake, program navigation, internal knowledge search, case note summarization, grant reporting workflows, volunteer coordination, and follow-up automation. The goal is not to replace staff. The goal is to give staff better leverage: fewer duplicate entries, faster answers, more consistent documentation, and clearer visibility into what is happening across programs.

The studio builds prototypes that are close to production from the beginning. A typical stack might include Next.js for the interface, Convex for real-time data and server functions, Clerk for authentication, OpenAI embeddings for retrieval, Claude for reasoning and drafting, and automation tools such as Make.com or n8n when a lightweight integration is more appropriate than custom code. Actualizer can also connect to Airtable, CRMs, spreadsheets, email tools, and existing forms.

Actualizer’s process is deliberately practical. First, define the use case and success measure. Second, gather representative content and workflow examples. Third, build a small working version. Fourth, test it with actual staff and revise based on friction. Fifth, decide whether to expand, maintain, or retire the experiment. This keeps costs bounded and helps leaders avoid expensive AI projects that never become part of daily work.

The best projects are those with a specific operational bottleneck: questions staff answer repeatedly, documents people cannot search easily, leads or clients that need timely follow-up, or reporting processes that consume too many hours. Actualizer converts those bottlenecks into usable AI-assisted systems.`,
  },
  {
    title: "Case study: Maya voice AI for homecare",
    tags: ["case-study", "voice-ai", "homecare"],
    audienceLevel: "basic",
    text: `Maya was a voice AI concept for the homecare market, designed to help agencies handle high-volume intake and follow-up calls without forcing every conversation through a human coordinator. Homecare agencies often receive calls from families under stress. They need to understand the patient situation, service location, urgency, payer context, and care needs, while also reassuring the caller that the agency is responsive. Missed calls can mean lost business or delayed care.

The Maya prototype focused on a narrow and realistic first workflow: answer an inbound or outbound call, introduce the agency, ask structured intake questions, capture the caller’s details, and summarize the conversation into a CRM-ready record. The AI was not positioned as a medical decision maker. It was an intake and routing assistant. That distinction mattered because the system needed to be useful while staying inside appropriate safety boundaries.

The design emphasized natural conversation, structured data extraction, and handoff. A caller could explain the situation in ordinary language, and Maya would extract fields such as name, phone number, relationship to the patient, location, desired services, schedule constraints, and urgency. The system could then generate a concise summary for staff, flag high-priority calls, and prepare the next follow-up step.

For nonprofits or care organizations, the lesson is that voice AI is most effective when scoped around a clear operational gap. It should not try to be a complete care coordinator on day one. It should reliably collect information, reduce missed opportunities, and give human staff better context. A successful version would integrate with the agency’s CRM, include escalation rules, keep call recordings and transcripts accessible, and make it obvious when a human needs to take over.

Maya demonstrates Actualizer’s approach: use AI where it creates measurable responsiveness, keep the workflow auditable, and build around staff needs instead of novelty.`,
  },
  {
    title: "Case study: MDHHS POC Builder",
    tags: ["case-study", "public-sector", "prototype"],
    audienceLevel: "basic",
    text: `The MDHHS POC Builder was a proof-of-concept style project aimed at helping public-sector teams explore how AI-assisted tools could make complex service information easier to navigate. In large government or government-adjacent environments, staff and residents often deal with dense rules, program requirements, eligibility details, and procedural documents. The problem is rarely a lack of information. The problem is that the information is spread across PDFs, websites, manuals, and internal guidance, making it hard to answer a specific question quickly.

The concept centered on a structured builder that could turn approved content into an interactive assistance experience. Instead of asking staff to memorize every policy detail, the tool could retrieve relevant passages, explain them in plain language, and cite where the answer came from. For a public-sector team, citations and bounded responses are essential. A system that sounds confident but cannot show its source is not operationally useful.

The POC approach allowed stakeholders to evaluate value without committing to a large transformation project. The first version could ingest a small, controlled corpus, support a handful of realistic user questions, and show how retrieval, citations, and feedback loops would work. This made the conversation concrete: leaders could see what the AI answered well, where policy ambiguity remained, and what governance would be needed before broader deployment.

For nonprofits, the same pattern applies. Many organizations have program guides, eligibility rules, training documents, and service directories that staff consult every day. A POC Builder model can transform those materials into a staff-facing or public-facing assistant while maintaining source traceability. The highest-value result is not merely a chatbot; it is a repeatable knowledge workflow that turns approved documents into answers people can trust.

This case study reflects a core principle: in regulated or mission-critical settings, AI must be grounded, testable, and governed from the start.`,
  },
  {
    title: "Case study: Hertzliya Studio",
    tags: ["case-study", "creative-operations", "studio"],
    audienceLevel: "basic",
    text: `Hertzliya Studio represented a different kind of AI and product challenge: supporting a creative or service studio where client communication, project context, deliverables, and follow-up all need to stay organized. Studios often run on taste, relationships, and rapid iteration, but the operational backend can become scattered across messages, documents, project boards, and informal notes. That fragmentation can slow delivery and make it harder to maintain a consistent client experience.

The project direction focused on turning studio knowledge into an organized workflow. A useful system for this environment might include a client intake assistant, a project brief generator, an internal knowledge base, and a CRM view that tracks what each client asked for, what assets were delivered, and what follow-up is needed. AI can help by summarizing discovery calls, extracting creative requirements, drafting next-step emails, and helping staff retrieve prior decisions.

The key was not to automate creativity. The key was to automate the administrative drag around creative work. A studio still needs human judgment for positioning, visuals, editing, and relationship management. But AI can reduce the time spent searching for context, rewriting similar updates, and rebuilding briefs from scratch.

For nonprofits, the parallel is communications and program storytelling. Many nonprofit teams produce reports, campaigns, grant updates, donor communications, and community-facing materials with limited staff. A system inspired by the Hertzliya Studio workflow could centralize approved messaging, past campaign language, impact statistics, and brand guidance. Staff could then draft faster while staying aligned with the organization’s voice and facts.

The broader lesson is that AI works well when it supports the repeatable structure around human craft. In creative and communications-heavy organizations, Actualizer looks for the places where people are not blocked by imagination, but by missing context, manual formatting, and repetitive coordination.`,
  },
  {
    title: "Case study: ChapterAI",
    tags: ["case-study", "content-platform", "saas"],
    audienceLevel: "basic",
    text: `ChapterAI was a product concept and build effort around AI-assisted long-form content generation, with a focus on making structured writing workflows more manageable. Long-form generation is difficult because quality depends on planning, source material, voice, continuity, revision, and export format. A simple prompt-to-document tool often produces generic output. A useful system needs to guide the user through stages: idea development, outline, chapter planning, draft generation, review, editing, and final formatting.

The project explored how to combine a web application, persistent project state, generation pipelines, and user controls. Instead of treating AI as a single text box, the system could store book ideas, chapter outlines, writing preferences, generated drafts, and revision history. This made it possible to improve output over time and give users a more reliable workflow.

For nonprofit organizations, the same architecture can support grant writing, annual reports, training manuals, policy documents, and program playbooks. The content may be different, but the challenge is similar: teams need to produce coherent documents from scattered source material, institutional knowledge, and repeated review cycles. AI can help draft and reorganize, but the system must preserve source facts, allow staff edits, and make the document process transparent.

ChapterAI also highlighted the importance of product boundaries. Users need controls for tone, audience, source constraints, and structure. They need ways to regenerate a section without losing the rest of the work. They need visibility into what the AI used and what still requires human validation. Those lessons transfer directly to mission-driven document automation.

The case study shows Actualizer’s ability to think beyond one-off prompts and build full workflows. The value is not just generating text; it is creating an environment where people can move from raw information to reviewed, usable documents faster and with less friction.`,
  },
  {
    title: "How I work with nonprofits",
    tags: ["nonprofits", "engagement", "pricing"],
    audienceLevel: "basic",
    text: `When working with nonprofits, Ben starts by narrowing the project to a concrete operational problem. Many organizations are interested in AI but are not yet sure where it will produce measurable value. The first step is usually a short discovery process: identify the repeated tasks, documents, conversations, or reporting workflows that consume staff time. From there, Ben helps define a pilot that can be built and evaluated quickly.

The preferred engagement model is phased. Phase one is discovery and workflow mapping. This can include interviews with staff, review of existing tools, and selection of a first use case. Phase two is a small working prototype, often using a limited corpus or a single workflow. Phase three is staff testing and iteration. Phase four is either production hardening, integration, or a decision not to proceed. This structure protects the nonprofit from open-ended spending and gives leadership clear checkpoints.

Pricing depends on scope, urgency, integrations, and whether the work is a prototype or production system. A small proof of concept may be scoped as a fixed project. Larger systems with ongoing support may use milestones or a monthly advisory/build retainer. Ben is direct about tradeoffs: a lightweight Airtable and automation workflow may be enough for some teams, while others need a custom app with authentication, auditability, and a proper backend.

Nonprofits should expect to participate actively. The best results come when staff provide real examples, review outputs, and identify edge cases. AI systems improve when they are tested against actual questions, documents, and service scenarios. Ben does not ask nonprofits to become technical experts, but he does ask them to define what good service looks like.

The goal is a useful working system, not a slide deck about innovation. A successful engagement should leave the organization with clearer workflows, a tested AI capability, and a realistic understanding of maintenance costs and risks.`,
  },
  {
    title: "My stack",
    tags: ["stack", "tools", "architecture"],
    audienceLevel: "technical",
    text: `Ben’s preferred stack is designed for fast iteration without sacrificing the structure needed for real applications. For web interfaces, he often uses Next.js because it supports modern React, server-side rendering, API routes, and deployment paths that work well for both prototypes and production. For data and backend logic, Convex is a strong fit because it provides real-time queries, typed server functions, file storage, scheduled jobs, and a developer workflow that keeps frontend and backend code close together.

For authentication, Clerk is often used when a project needs user accounts, roles, and organization-aware access. For language models, Ben chooses based on the task. Claude is strong for reasoning, drafting, and long-context synthesis. OpenAI models are used here for embeddings, turning document chunks and queries into 1024-dimension vectors for semantic retrieval.

For workflow automation, Make.com and n8n are useful when the need is integration rather than a full custom application. They can connect forms, CRMs, email, spreadsheets, Slack, and databases quickly. Airtable is useful when a nonprofit needs a friendly operational database that staff can inspect and edit directly. In some cases, Airtable plus automation is a better first step than a custom admin panel.

The stack is not fixed for its own sake. The right tool depends on the organization’s staff capacity, budget, data sensitivity, and existing systems. A small nonprofit may need a simple authenticated dashboard and Airtable integration. A larger program may need a custom Convex data model, vector search, document ingestion, audit trails, and role-based access.

The principle is to choose tools that reduce operational risk and speed up learning. Ben favors platforms that make it easy to build, test, revise, and hand off. The technology should support the workflow, not become the main event.`,
  },
  {
    title: "How this RAG demo works",
    tags: ["rag", "demo", "retrieval"],
    audienceLevel: "technical",
    text: `This RAG demo is designed to show how an organization can turn approved knowledge into a conversational assistant with traceable answers. RAG stands for retrieval-augmented generation. Instead of asking a language model to answer from memory, the system first searches a curated knowledge base, retrieves the most relevant passages, and then asks the model to answer using that retrieved context.

The ingestion pipeline begins with documents. A PDF, Word document, text file, Markdown file, or seed article is stored, parsed into plain text, and split into chunks. Each chunk is embedded with a model that converts the text into a vector, which is a numerical representation of meaning. Those vectors are stored in Convex alongside the original chunk text and document metadata.

At question time, the system can perform hybrid retrieval. Semantic vector search finds passages that are conceptually similar to the question, even when the wording differs. Text search can catch exact terms, names, and phrases. A fused ranking step can combine these signals so the assistant sees the strongest evidence first. The final answer should include citations back to the chunks used, allowing staff or visitors to verify where the answer came from.

For nonprofits, the important point is governance. A RAG assistant should be built from approved materials, not random internet content. It should answer within scope, admit uncertainty, and cite sources. If the source material is outdated or incomplete, the assistant should reveal that gap rather than inventing policy. Feedback loops can help staff identify missing documents and improve the knowledge base over time.

This demo uses Convex for storage and real-time data, Next.js for the interface, Clerk for authentication, and embeddings for retrieval. The same pattern can support program FAQs, staff knowledge bases, donor support, volunteer onboarding, and internal policy navigation.`,
  },
  {
    title: "FAQ",
    tags: ["faq", "pricing", "timeline", "scope"],
    audienceLevel: "basic",
    text: `How long does a project take? A focused proof of concept can often be built in two to four weeks if the scope is clear and the organization can provide source material quickly. A production-ready system usually takes longer because it requires testing, authentication, data cleanup, staff feedback, integrations, and deployment planning. The best timeline is based on a specific workflow rather than a broad goal like “add AI.”

How much does it cost? Cost depends on scope. A small prototype with one workflow and a limited knowledge base is much less expensive than a custom application connected to multiple systems. Ben typically recommends starting with the smallest useful version, then expanding only after staff confirm that it saves time or improves service quality. This avoids spending heavily before the organization knows what works.

What kinds of projects are a good fit? Good fits include document search assistants, intake automation, CRM follow-up, call summarization, grant drafting support, internal knowledge bases, staff training tools, and reporting workflows. Poor fits include vague innovation projects with no owner, tasks where errors would be dangerous without human review, or projects where the necessary source data does not exist.

Will AI replace staff? The work is designed to support staff, not replace them. The strongest nonprofit use cases reduce repetitive work and make information easier to access. Human staff still make decisions, handle sensitive conversations, and validate important outputs.

What does the organization need to provide? Useful examples, source documents, access to relevant tools, staff feedback, and a clear decision maker. AI systems improve when tested against real questions and real workflows.

What happens after launch? A good launch includes monitoring, feedback collection, content updates, and a maintenance plan. The organization should know who owns the knowledge base, who reviews outputs, and how changes are made over time.`,
  },
];

export const seedDocuments = [
  ...baseSeedDocuments.filter(
    (document) => !document.tags.includes("case-study"),
  ),
  ...caseStudies.map((caseStudy) => ({
    title: caseStudy.seedTitle,
    tags: ["case-study", caseStudy.slug],
    audienceLevel: "basic" as const,
    text: caseStudy.writeup,
  })),
  ...technicalSeedDocuments,
] satisfies SeedDocument[];

export const seedKnowledgeBase = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const existingSeedDocuments = await ctx.db
      .query("documents")
      .filter((q) => q.eq(q.field("sourceType"), "seed"))
      .collect();
    const existingTitles = new Set(
      existingSeedDocuments.map((document) => document.title),
    );
    let inserted = 0;

    for (const seedDocument of seedDocuments) {
      if (existingTitles.has(seedDocument.title)) {
        continue;
      }

      const documentId = await ctx.db.insert("documents", {
        title: seedDocument.title,
        sourceType: "seed",
        status: "pending",
        chunkCount: 0,
        tokenCount: 0,
        tags: seedDocument.tags,
        audienceLevel: seedDocument.audienceLevel,
      });

      await ctx.scheduler.runAfter(0, internal.ingest.processDocument, {
        documentId,
        inlineText: seedDocument.text,
      });
      inserted += 1;
    }

    return {
      inserted,
      skipped: inserted === 0,
    };
  },
});
