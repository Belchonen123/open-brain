"use client";

import { motion } from "framer-motion";
import {
  ArrowDown,
  Bot,
  Building2,
  GitBranch,
  Mic,
  Network,
  Rocket,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { caseStudies } from "@/lib/case-studies";
import { CitationHighlightProvider } from "@/components/chat/citation-highlight-context";
import { ChatConsole } from "@/components/chat/chat-console";
import { RetrievalPanel } from "@/components/chat/retrieval-panel";
import { ContactSection } from "@/components/site/contact-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function HomeHero() {
  const askBot = (prompt: string) => {
    focusChat();
    window.dispatchEvent(
      new CustomEvent("open-brain:prefill-chat", {
        detail: { prompt },
      }),
    );
  };

  const focusChat = () => {
    const chat = document.getElementById("chat-showcase");

    chat?.scrollIntoView({ behavior: "smooth", block: "start" });

    window.setTimeout(() => {
      chat?.querySelector("textarea")?.focus();
    }, 450);
  };

  return (
    <CitationHighlightProvider>
      <main className="min-h-screen bg-background text-foreground">
        <section className="hero-grid relative isolate flex min-h-[85vh] overflow-hidden border-b">
          <div className="mx-auto grid w-full max-w-[1600px] gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(360px,2fr)] lg:px-8">
            <div id="chat-showcase" className="min-w-0 space-y-4">
              <HeroPanels />
            </div>

            <motion.div
              className="flex min-w-0 flex-col justify-center gap-7 pb-8 pt-2 lg:pb-12 lg:pt-0"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            >
              <Badge variant="secondary" className="w-fit gap-1.5">
                <Sparkles className="size-3.5" />
                Live RAG portfolio demo
              </Badge>

              <div className="space-y-5">
                <h1 className="max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
                  Watch RAG happen in real time.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                  Speak or type. See the system retrieve, rank, and cite -
                  live. Built by Ben Tzion Elchonen with Convex, Claude, and
                  OpenAI embeddings.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  size="lg"
                  className="min-h-11 gap-2"
                  onClick={focusChat}
                >
                  Talk to it now
                  <Bot className="size-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-11 gap-2"
                  asChild
                >
                  <a href="#architecture">
                    See how it&apos;s built
                    <ArrowDown className="size-4" />
                  </a>
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <SignalCard
                  icon={<Network className="size-4" />}
                  label="Retrieves"
                  value="Hybrid search"
                />
                <SignalCard
                  icon={<GitBranch className="size-4" />}
                  label="Ranks"
                  value="Live scoring"
                />
                <SignalCard
                  icon={<Bot className="size-4" />}
                  label="Answers"
                  value="Cited chat"
                />
              </div>
            </motion.div>
          </div>
        </section>

        <section id="about" className="scroll-mt-28 border-b px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <Badge variant="outline">About</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Built by an operator who ships AI into real workflows.
              </h2>
            </div>
            <div className="space-y-5 text-base leading-8 text-muted-foreground">
              <p>
                Ben Tzion Elchonen is a Detroit-based AI builder and operator
                with 15+ years in regulated industries, including Medicaid
                homecare operations and nonprofit-adjacent service delivery. He
                founded Actualizer to help organizations turn automation and AI
                into working systems, not slide decks.
              </p>
              <p>
                His current work includes AI and automation leadership at
                Alegria, voice-AI systems for intake and operations, and a
                rapid-shipping track record across RAG apps, internal tools,
                workflow automation, and proof-of-concepts that become usable
                products fast.
              </p>
            </div>
          </div>
        </section>

        <section
          id="approach"
          className="scroll-mt-28 border-b bg-muted/25 px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="max-w-2xl">
              <Badge variant="outline">Approach</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Practical AI for teams that cannot afford fragile demos.
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {approachItems.map((item) => (
                <Card key={item.title} className="border-border/80 shadow-none">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex size-9 items-center justify-center rounded-md bg-background text-muted-foreground">
                      {item.icon}
                    </div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="services" className="scroll-mt-28 border-b px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="max-w-2xl">
              <Badge variant="outline">Services</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Focused build work for nonprofits and regulated operators.
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {services.map((service) => (
                <Card
                  key={service.title}
                  className="flex border-border/80 shadow-none"
                >
                  <CardContent className="flex flex-1 flex-col p-5">
                    <div className="mb-4 flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      {service.icon}
                    </div>
                    <h3 className="font-semibold leading-6">{service.title}</h3>
                    <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                      {service.description}
                    </p>
                    <button
                      type="button"
                      className="mt-5 min-h-11 rounded-md text-left text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      aria-label={`Ask the bot about ${service.title}`}
                      onClick={() => askBot(service.prompt)}
                    >
                      Ask the bot about this
                    </button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section
          id="case-studies"
          className="scroll-mt-28 border-b bg-muted/25 px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="max-w-2xl">
              <Badge variant="outline">Case studies</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Applied AI work across care, content, knowledge, and agents.
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {caseStudies.map((caseStudy) => (
                <Sheet key={caseStudy.slug}>
                  <SheetTrigger asChild>
                    <Card
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${caseStudy.title} case study`}
                      className="group flex cursor-pointer border-border/80 shadow-none transition-colors hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <CardContent className="flex flex-1 flex-col p-5">
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <h3 className="font-semibold leading-6">
                            {caseStudy.title}
                          </h3>
                          <Badge variant="secondary" className="shrink-0">
                            Study
                          </Badge>
                        </div>
                        <p className="text-sm font-medium leading-6">
                          {caseStudy.outcome}
                        </p>
                        <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                          {caseStudy.summary}
                        </p>
                        <div className="mt-5 flex flex-wrap gap-1.5">
                          {caseStudy.stack.map((item) => (
                            <Badge
                              key={item}
                              variant="outline"
                              className="text-[11px]"
                            >
                              {item}
                            </Badge>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="mt-5 min-h-11 rounded-md text-left text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                          aria-label={`Ask the bot about ${caseStudy.title}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            askBot(caseStudy.prompt);
                          }}
                        >
                          Ask the bot
                        </button>
                      </CardContent>
                    </Card>
                  </SheetTrigger>
                  <SheetContent className="w-full overflow-hidden sm:max-w-2xl">
                    <SheetHeader>
                      <SheetTitle>{caseStudy.title}</SheetTitle>
                    </SheetHeader>
                    <div className="mt-5 flex h-[calc(100vh-112px)] flex-col gap-5 overflow-y-auto pr-2">
                      <div>
                        <p className="text-base font-medium leading-7">
                          {caseStudy.outcome}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {caseStudy.stack.map((item) => (
                            <Badge key={item} variant="secondary">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-4 text-sm leading-7 text-muted-foreground">
                        {caseStudy.writeup.split("\n\n").map((paragraph) => (
                          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                        ))}
                      </div>
                      <Button
                        type="button"
                        className="mt-auto min-h-11 w-fit"
                        aria-label={`Ask the bot about ${caseStudy.title}`}
                        onClick={() => askBot(caseStudy.prompt)}
                      >
                        Ask the bot about {caseStudy.title}
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>
              ))}
            </div>
          </div>
        </section>

        <section
          id="architecture"
          className="scroll-mt-28 px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <Badge variant="outline">Architecture</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                A portfolio site that exposes the retrieval layer.
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["Convex", "Stores documents, chunks, messages, leads, and retrieval events."],
                ["OpenAI embeddings", "Embeds queries and document chunks for semantic recall."],
                ["Claude", "Streams cited answers and proposes CRM updates for operators."],
              ].map(([title, body]) => (
                <Card key={title} className="border-border/80 shadow-none">
                  <CardContent className="space-y-2 p-5">
                    <h3 className="font-semibold">{title}</h3>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {body}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
        <ContactSection />
      </main>
    </CitationHighlightProvider>
  );
}

function HeroPanels() {
  const isPhone = useIsPhone();
  const [activePanel, setActivePanel] = useState<"chat" | "retrieval">("chat");

  if (isPhone) {
    return (
      <Tabs
        value={activePanel}
        onValueChange={(value) => setActivePanel(value as "chat" | "retrieval")}
        className="min-w-0"
      >
        <TabsList className="grid h-11 w-full grid-cols-2">
          <TabsTrigger value="chat" className="min-h-10">
            Chat
          </TabsTrigger>
          <TabsTrigger value="retrieval" className="min-h-10">
            Retrieval
          </TabsTrigger>
        </TabsList>
        <div className="mt-3">
          {activePanel === "chat" ? (
            <ChatConsole className="h-[72vh] min-h-[560px]" />
          ) : (
            <RetrievalPanel className="h-[72vh] min-h-[560px]" />
          )}
        </div>
      </Tabs>
    );
  }

  return (
    <div className="grid min-h-0 gap-4 lg:grid-rows-[minmax(420px,52vh)_minmax(260px,28vh)]">
      <ChatConsole className="h-[620px] lg:h-full" />
      <RetrievalPanel className="h-[420px] lg:h-full" />
    </div>
  );
}

function useIsPhone() {
  const [isPhone, setIsPhone] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setIsPhone(query.matches);

    update();
    query.addEventListener("change", update);

    return () => query.removeEventListener("change", update);
  }, []);

  return isPhone;
}

const approachItems = [
  {
    title: "Ship in days, not quarters",
    description:
      "Start with the workflow that matters, build a thin working version, and tighten it with real operator feedback.",
    icon: <Rocket className="size-4" />,
  },
  {
    title: "Regulated-industry fluency",
    description:
      "Design around compliance, messy handoffs, role-based access, audit trails, and the operational realities of care teams.",
    icon: <ShieldCheck className="size-4" />,
  },
  {
    title: "Production AI, not demos",
    description:
      "Connect models to data, permissions, logging, review loops, and dashboards so the system can survive actual use.",
    icon: <Building2 className="size-4" />,
  },
];

const services = [
  {
    title: "AI Intake & Voice Agents",
    description:
      "Phone and chat intake agents that collect context, qualify needs, and hand off cleanly to staff.",
    prompt:
      "How would Ben build an AI intake or voice agent for a nonprofit service team?",
    icon: <Mic className="size-4" />,
  },
  {
    title: "RAG & Knowledge Apps",
    description:
      "Searchable assistants over policies, program docs, training material, and internal knowledge bases.",
    prompt:
      "What kind of RAG or knowledge base app could Ben build for our organization?",
    icon: <Network className="size-4" />,
  },
  {
    title: "Workflow Automation",
    description:
      "Make.com, n8n, Airtable, Claude, and API workflows that remove repeat admin work.",
    prompt:
      "How does Ben use Make.com, n8n, Airtable, and Claude for workflow automation?",
    icon: <Workflow className="size-4" />,
  },
  {
    title: "Custom Internal Tools",
    description:
      "Dashboards, portals, approval queues, document tools, and operations apps built around the team.",
    prompt:
      "What custom internal tools has Ben built, and what could he build for us?",
    icon: <GitBranch className="size-4" />,
  },
  {
    title: "Fractional AI Lead for Nonprofits",
    description:
      "Hands-on AI strategy, vendor selection, prototypes, governance, and implementation leadership.",
    prompt:
      "What would it look like to work with Ben as a fractional AI lead for a nonprofit?",
    icon: <Bot className="size-4" />,
  },
];

function SignalCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border bg-background/70 p-3 backdrop-blur">
      <div className="mb-3 flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {icon}
      </div>
      <p className="text-xs font-medium uppercase text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}
