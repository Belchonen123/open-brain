export type CaseStudy = {
  slug: string;
  title: string;
  seedTitle: string;
  outcome: string;
  summary: string;
  stack: string[];
  prompt: string;
  writeup: string;
};

export const caseStudies = [
  {
    slug: "maya",
    title: "Maya",
    seedTitle: "Case study: Maya voice AI for homecare",
    outcome: "Homecare voice intake that turns stressful calls into CRM-ready context.",
    summary:
      "Maya focused on inbound and outbound intake for homecare agencies, where missed calls or thin notes can delay care and lose referrals. The prototype collected caller details, patient context, service needs, location, urgency, and next steps while keeping the AI safely scoped as an intake and routing assistant.",
    stack: ["Voice AI", "CRM", "Structured extraction", "Homecare"],
    prompt: "Tell me about the Maya homecare voice intake case study.",
    writeup: `Maya was a voice AI concept for the homecare market, designed to help agencies handle high-volume intake and follow-up calls without forcing every conversation through a human coordinator. Homecare agencies often receive calls from families under stress. They need to understand the patient situation, service location, urgency, payer context, and care needs, while also reassuring the caller that the agency is responsive. Missed calls can mean lost business or delayed care.

The Maya prototype focused on a narrow and realistic first workflow: answer an inbound or outbound call, introduce the agency, ask structured intake questions, capture the caller's details, and summarize the conversation into a CRM-ready record. The AI was not positioned as a medical decision maker. It was an intake and routing assistant. That distinction mattered because the system needed to be useful while staying inside appropriate safety boundaries.

The design emphasized natural conversation, structured data extraction, and handoff. A caller could explain the situation in ordinary language, and Maya would extract fields such as name, phone number, relationship to the patient, location, desired services, schedule constraints, and urgency. The system could then generate a concise summary for staff, flag high-priority calls, and prepare the next follow-up step.

For nonprofits or care organizations, the lesson is that voice AI is most effective when scoped around a clear operational gap. It should reliably collect information, reduce missed opportunities, and give human staff better context. A successful version would integrate with the agency's CRM, include escalation rules, keep call recordings and transcripts accessible, and make it obvious when a human needs to take over.`,
  },
  {
    slug: "mdhhs-poc-builder",
    title: "MDHHS POC Builder",
    seedTitle: "Case study: MDHHS POC Builder",
    outcome: "Michigan Home Help scheduling from authorization PDFs, made inspectable.",
    summary:
      "The POC Builder explored how dense authorization documents and service rules could become a structured scheduling assistant. The useful part was not a generic chatbot; it was a grounded workflow that retrieved approved passages, extracted constraints, and showed the source behind each recommendation.",
    stack: ["PDF parsing", "RAG", "Scheduling", "Public sector"],
    prompt: "Tell me about the MDHHS POC Builder and scheduling from auth PDFs.",
    writeup: `The MDHHS POC Builder was a proof-of-concept project aimed at helping public-sector and homecare-adjacent teams navigate complex service information. The specific research direction was Michigan Home Help scheduling from authorization PDFs: take dense authorization material, extract the service limits and relevant constraints, and help an operator understand how care hours could be translated into a workable schedule.

In large government or government-adjacent environments, staff and residents often deal with dense rules, program requirements, eligibility details, and procedural documents. The problem is rarely a lack of information. The problem is that the information is spread across PDFs, websites, manuals, and internal guidance, making it hard to answer a specific operational question quickly.

The concept centered on a structured builder that could turn approved content into an interactive assistance experience. Instead of asking staff to memorize every policy detail, the tool could retrieve relevant passages, explain them in plain language, and cite where the answer came from. For a public-sector team, citations and bounded responses are essential. A system that sounds confident but cannot show its source is not operationally useful.

The POC approach allowed stakeholders to evaluate value without committing to a large transformation project. The first version could ingest a controlled corpus, support realistic user questions, and show how retrieval, citations, extracted fields, and feedback loops would work. This made the conversation concrete: leaders could see what the AI answered well, where ambiguity remained, and what governance would be needed before broader deployment.`,
  },
  {
    slug: "hertzliya-studio",
    title: "Hertzliya Studio",
    seedTitle: "Case study: Hertzliya Studio",
    outcome: "Multi-modal content generation around the operational drag of studio work.",
    summary:
      "Hertzliya Studio explored how creative teams can use AI without automating away the craft. The system direction centered on briefs, client context, content generation, follow-up, and reusable knowledge so the studio could move faster while keeping human taste in charge.",
    stack: ["Multi-modal AI", "Content ops", "CRM", "Briefs"],
    prompt: "Tell me about the Hertzliya Studio multi-modal content generation case study.",
    writeup: `Hertzliya Studio represented a creative-operations AI challenge: supporting a studio where client communication, project context, deliverables, content generation, and follow-up all need to stay organized. Studios often run on taste, relationships, and rapid iteration, but the operational backend can become scattered across messages, documents, project boards, and informal notes. That fragmentation slows delivery and makes it harder to maintain a consistent client experience.

The project direction focused on turning studio knowledge into an organized workflow. A useful system for this environment can include a client intake assistant, a project brief generator, an internal knowledge base, multi-modal content generation, and a CRM view that tracks what each client asked for, what assets were delivered, and what follow-up is needed. AI helps by summarizing discovery calls, extracting creative requirements, drafting next-step emails, and helping staff retrieve prior decisions.

The key was not to automate creativity. The key was to automate the administrative drag around creative work. A studio still needs human judgment for positioning, visuals, editing, and relationship management. AI can reduce the time spent searching for context, rewriting similar updates, and rebuilding briefs from scratch.

For nonprofits, the parallel is communications and program storytelling. Many nonprofit teams produce reports, campaigns, grant updates, donor communications, and community-facing materials with limited staff. A system inspired by Hertzliya Studio could centralize approved messaging, past campaign language, impact statistics, and brand guidance so staff can draft faster while staying aligned with the organization's voice and facts.`,
  },
  {
    slug: "chapterai",
    title: "ChapterAI",
    seedTitle: "Case study: ChapterAI",
    outcome: "Claude-powered book generation as a full workflow, not one prompt.",
    summary:
      "ChapterAI treated long-form generation as product infrastructure: projects, outlines, chapter plans, drafts, revisions, and export. The lesson transfers to nonprofits that need grant drafts, annual reports, training manuals, or policy documents from scattered source material.",
    stack: ["Claude", "Next.js", "Document workflows", "SaaS"],
    prompt: "Tell me about ChapterAI and Claude-powered book generation.",
    writeup: `ChapterAI was a product concept and build effort around Claude-powered long-form content generation, with a focus on making structured writing workflows more manageable. Long-form generation is difficult because quality depends on planning, source material, voice, continuity, revision, and export format. A simple prompt-to-document tool often produces generic output. A useful system guides the user through stages: idea development, outline, chapter planning, draft generation, review, editing, and final formatting.

The project explored how to combine a web application, persistent project state, generation pipelines, and user controls. Instead of treating AI as a single text box, the system could store book ideas, chapter outlines, writing preferences, generated drafts, and revision history. This made it possible to improve output over time and give users a more reliable workflow.

For nonprofit organizations, the same architecture can support grant writing, annual reports, training manuals, policy documents, and program playbooks. The content may be different, but the challenge is similar: teams need to produce coherent documents from scattered source material, institutional knowledge, and repeated review cycles. AI can help draft and reorganize, but the system must preserve source facts, allow staff edits, and make the document process transparent.

ChapterAI highlighted the importance of product boundaries. Users need controls for tone, audience, source constraints, and structure. They need ways to regenerate a section without losing the rest of the work. They need visibility into what the AI used and what still requires human validation.`,
  },
  {
    slug: "pilot-computer-use",
    title: "Pilot",
    seedTitle: "Case study: Pilot Computer Use agent",
    outcome: "A Computer Use agent research artifact for operating real software under supervision.",
    summary:
      "Pilot framed computer-use automation as a research artifact: how far can an agent go when it must inspect screens, click through workflows, and report uncertainty? The point was to study controlled autonomy, not to pretend browser agents are ready for unsupervised critical operations.",
    stack: ["Computer Use", "Agent research", "Browser automation", "Human review"],
    prompt: "Tell me about Pilot, the Computer Use agent research artifact.",
    writeup: `Pilot was a Computer Use agent research artifact focused on what it takes for an AI system to operate real software interfaces under supervision. Instead of only calling APIs, a computer-use agent has to inspect screens, reason about visible state, click through workflows, type into fields, recover from errors, and explain what it did. That makes it powerful, but also risky if the task boundaries are vague.

The project framed agentic computer use as a research and evaluation problem. The goal was not to claim that browser agents should run critical operations unattended. The goal was to understand where controlled autonomy is useful, where it fails, and what guardrails a production system would need. Those guardrails include task scoping, step logging, screenshots or traces, human confirmation before writes, credential boundaries, and clear stop conditions.

For operations teams, the most realistic use cases are repetitive browser workflows that do not yet have clean APIs: gathering data from portals, checking statuses, preparing draft updates, reconciling records, or walking through a checklist. Pilot explored how an agent could reduce the manual burden while still giving a human operator visibility and control.

For nonprofits and regulated teams, the lesson is that agentic automation should be introduced carefully. A useful first version might prepare work, collect evidence, or draft a next action rather than directly submitting irreversible changes. The research artifact shows Ben's interest in practical AI systems that interact with real tools while respecting auditability, review, and operational risk.`,
  },
] satisfies CaseStudy[];
