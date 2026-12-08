"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Bot,
  Building2,
  CalendarClock,
  Cpu,
  CalendarCheck,
  GitBranch,
  FileUp,
  Gauge,
  Mic,
  Newspaper,
  Network,
  Rocket,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Workflow,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";

import { api } from "@/convex/_generated/api";
import { CHAT_MODEL_LABEL } from "@/lib/chat/model-config";

import { caseStudies } from "@/lib/case-studies";
import { PORTFOLIO_GROUPS } from "@/lib/portfolio-apps";
import { trackEvent } from "@/lib/analytics";
import {
  externalLinkProps,
  offerAction,
  offerEmailHref,
  offerTiers,
} from "@/lib/site/offers";
import { cn } from "@/lib/utils";
import { NewsReader } from "@/components/news/news-reader";
import { CitationHighlightProvider } from "@/components/chat/citation-highlight-context";
import { ChatConsole } from "@/components/chat/chat-console";
import { CrmCapturePanel } from "@/components/chat/crm-capture-panel";
import { RetrievalPanel } from "@/components/chat/retrieval-panel";
import { DocumentUploader } from "@/components/upload/document-uploader";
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

const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ||
  process.env.NEXT_PUBLIC_OPERATOR_EMAIL ||
  "belchonen18@gmail.com";
const CALENDAR_URL = process.env.NEXT_PUBLIC_CALENDAR_URL;

// Scrolls to the chat and puts a question in the box. The visitor still presses send.
function askChat(prompt: string) {
  const chat = document.getElementById("chat-showcase");

  chat?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.dispatchEvent(
    new CustomEvent("open-brain:prefill-chat", { detail: { prompt } }),
  );
  window.setTimeout(() => {
    chat?.querySelector("textarea")?.focus();
  }, 450);
}

export function HomeHero() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useUser();
  const { openSignIn } = useClerk();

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

  const focusUploader = () => {
    document
      .getElementById("rag-upload")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const openCrmDashboard = () => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      openSignIn();
      return;
    }

    router.push("/admin/leads");
  };

  return (
    <CitationHighlightProvider>
      <HomeShell focusChat={focusChat} focusUploader={focusUploader}>

        <OfferLadder />

        <section id="crm" className="scroll-mt-28 border-b px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            <div>
              <Badge variant="outline">CRM</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                The chatbot is also a lightweight lead capture CRM.
              </h2>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">
                When visitors share a name, organization, contact details, or
                project interest, the operator dashboard turns that conversation
                into a lead record with scoring, status, follow-up fields,
                activities, and audit history.
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  className="gap-2"
                  onClick={openCrmDashboard}
                >
                  Open CRM dashboard
                  <ArrowUpRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2"
                  onClick={() =>
                    askBot(
                      "I am Sarah from Hope Foundation. We need help automating intake follow-up and our budget is around $5k.",
                    )
                  }
                >
                  Try lead capture
                  <UsersRound className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {crmHighlights.map((item) => (
                <Card key={item.title} className="border-border/80 shadow-none">
                  <CardContent className="p-5">
                    <div className="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      {item.icon}
                    </div>
                    <h3 className="mt-4 font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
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

        <PortfolioAppsSection />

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
      </HomeShell>
    </CitationHighlightProvider>
  );
}

function HomeShell({
  children,
  focusChat,
  focusUploader,
}: {
  children: ReactNode;
  focusChat: () => void;
  focusUploader: () => void;
}) {
  return (
    <div className="app-canvas min-h-screen text-foreground">
      <div className="mx-auto flex w-full max-w-[1600px]">
        <main className="min-w-0 flex-1">
          <section className="hero-grid relative isolate border-b">
            <ChatFirstHero
              focusChat={focusChat}
              focusUploader={focusUploader}
            />
          </section>
          {children}
        </main>
      </div>
    </div>
  );
}

type PanelKey = "intro" | "retrieval" | "crm" | "upload" | "stats";

const PANEL_LABELS: Record<PanelKey, string> = {
  intro: "Intro",
  retrieval: "Retrieval",
  crm: "CRM capture",
  upload: "Add docs",
  stats: "Stats",
};

function ChatFirstHero({
  focusChat,
  focusUploader,
}: {
  focusChat: () => void;
  focusUploader: () => void;
}) {
  const [openPanel, setOpenPanel] = useState<PanelKey | null>(null);
  const [mode, setMode] = useState<"chat" | "news">("chat");

  // On wide screens the column beside the chat would otherwise sit empty, so
  // show the live retrieval view there from the start.
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setOpenPanel((current) => current ?? "retrieval");
    }
  }, []);

  const toggle = (key: PanelKey) => {
    setOpenPanel((current) => (current === key ? null : key));
    if (key === "upload") {
      window.setTimeout(focusUploader, 50);
    }
  };

  return (
    <div
      id="chat-showcase"
      className="relative flex min-h-[calc(100vh-4rem)] w-full flex-col bg-surface-lowest/60 p-3 sm:p-5 lg:p-6"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-border bg-card p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("chat")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors",
              mode === "chat"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            aria-pressed={mode === "chat"}
            aria-label="Talk to O.Ben"
          >
            <Bot className="size-3.5" />
            <span className="hidden sm:inline">Talk to O.Ben</span>
            <span className="sm:hidden">O.Ben</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("news");
              trackEvent("news_mode_opened");
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors",
              mode === "news"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            aria-pressed={mode === "news"}
            aria-label="AI news feed"
          >
            <Newspaper className="size-3.5" />
            <span className="hidden sm:inline">AI news feed</span>
            <span className="sm:hidden">News</span>
          </button>
        </div>
        <PanelControls
          openPanel={openPanel}
          onToggle={toggle}
          className="hidden lg:flex"
        />
      </div>

      {mode === "news" ? (
        <motion.div
          className="min-h-0 flex-1"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          <NewsReader />
        </motion.div>
      ) : (
      <motion.div
        className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_minmax(0,420px)]"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <ChatConsole className="h-[min(78vh,820px)] min-h-[560px]" />
        <PanelControls
          openPanel={openPanel}
          onToggle={toggle}
          className="lg:hidden"
        />
        {openPanel && (
          <aside className="min-w-0 overflow-y-auto rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">{PANEL_LABELS[openPanel]}</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setOpenPanel(null)}
              >
                Close
              </Button>
            </div>
            {openPanel === "intro" && <IntroPanel focusChat={focusChat} />}
            {openPanel === "retrieval" && <RetrievalPanel className="h-[60vh] min-h-[420px]" />}
            {openPanel === "crm" && <CrmCapturePanel />}
            {openPanel === "upload" && (
              <div id="rag-upload">
                <DocumentUploader />
              </div>
            )}
            {openPanel === "stats" && <InferenceStatsCard />}
          </aside>
        )}
      </motion.div>
      )}
    </div>
  );
}

function PanelControls({
  openPanel,
  onToggle,
  className,
}: {
  openPanel: PanelKey | null;
  onToggle: (key: PanelKey) => void;
  className?: string;
}) {
  const panelIcons: Record<PanelKey, ReactNode> = {
    intro: <Sparkles className="size-3.5" />,
    retrieval: <Network className="size-3.5" />,
    crm: <UsersRound className="size-3.5" />,
    upload: <FileUp className="size-3.5" />,
    stats: <Gauge className="size-3.5" />,
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {(Object.keys(PANEL_LABELS) as PanelKey[]).map((key) => (
        <Button
          key={key}
          type="button"
          size="sm"
          variant={openPanel === key ? "default" : "outline"}
          className="h-8 gap-1.5 px-3 text-xs"
          onClick={() => onToggle(key)}
          aria-pressed={openPanel === key}
        >
          {panelIcons[key]}
          {PANEL_LABELS[key]}
        </Button>
      ))}
    </div>
  );
}

function OfferLadder() {
  return (
    <section
      id="offers"
      className="scroll-mt-28 border-b px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="max-w-2xl">
          <Badge variant="outline">Offers</Badge>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight">
            Four ways to work together.
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Start with the free consultation. Everything after is fixed-scope,
            operator-grade, and built to ship.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {offerTiers.map((tier) => (
            <Card key={tier.name} className="flex border-border/80 shadow-none">
              <CardContent className="flex flex-1 flex-col gap-4 p-5">
                <h3 className="font-semibold leading-6">{tier.name}</h3>
                <p className="flex-1 text-sm leading-6 text-muted-foreground">
                  {tier.tagline}
                </p>
                <OfferButton tier={tier} />
                <a
                  href={offerEmailHref(tier, CONTACT_EMAIL)}
                  className="w-fit text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  or email Ben
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function OfferButton({ tier }: { tier: (typeof offerTiers)[number] }) {
  const action = offerAction(tier, CALENDAR_URL);
  const track = () => trackEvent("tier_card_clicked", { tier: tier.name });

  if (action.kind === "calendar") {
    return (
      <Button size="sm" className="w-fit gap-2" asChild>
        <a href={action.href} {...externalLinkProps(action.href)} onClick={track}>
          {tier.cta}
          <CalendarCheck className="size-4" />
        </a>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      className="w-fit gap-2"
      onClick={() => {
        track();
        askChat(action.prompt);
      }}
    >
      {tier.cta}
      <Bot className="size-4" />
    </Button>
  );
}

function PortfolioAppsSection() {
  return (
    <section
      id="other-apps"
      className="scroll-mt-28 border-b bg-muted/25 px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="max-w-2xl">
          <Badge variant="outline">Other apps</Badge>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight">
            A working portfolio, grouped by stack.
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Each link is a live deployment. Some are tools, some are clients,
            some are research. The stack groups show what the persistence layer
            looked like.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {PORTFOLIO_GROUPS.map((group) => (
            <div
              key={group.stack}
              className="rounded-md border border-border/80 bg-card p-5"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-semibold">{group.stack}</h3>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {group.apps.length}
                </Badge>
              </div>
              <p className="mb-4 text-xs leading-5 text-muted-foreground">
                {group.description}
              </p>
              <ul className="space-y-1.5">
                {group.apps.map((app) => (
                  <li key={app.href}>
                    <a
                      href={app.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">{app.name}</span>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </span>
                      {app.tag ? (
                        <Badge
                          variant="outline"
                          className="shrink-0 text-[10px] uppercase tracking-wide"
                        >
                          {app.tag}
                        </Badge>
                      ) : null}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ConsultButton() {
  const action = offerAction(offerTiers[0], CALENDAR_URL);
  const track = () => trackEvent("consult_cta_clicked", { section: "intro" });

  if (action.kind === "calendar") {
    return (
      <Button size="sm" className="gap-2" asChild>
        <a href={action.href} {...externalLinkProps(action.href)} onClick={track}>
          <CalendarCheck className="size-4" />
          Book a free consultation
        </a>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      className="gap-2"
      onClick={() => {
        track();
        askChat(action.prompt);
      }}
    >
      <CalendarCheck className="size-4" />
      Book a free consultation
    </Button>
  );
}

function IntroPanel({ focusChat }: { focusChat: () => void }) {
  return (
    <div className="space-y-4">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-primary label-caps">
        <Sparkles className="size-3.5" />
        Actualizer · AI for operators
      </span>
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-balance">
        We outfit your business for AI.
      </h1>
      <p className="text-sm leading-6 text-muted-foreground">
        15 years operating regulated businesses — now building AI systems for
        healthcare, legal, and operations. Everything on this site was built
        with AI. You&apos;re talking to it.
      </p>
      <div className="flex flex-wrap gap-2">
        <ConsultButton />
        <Button size="sm" variant="outline" className="gap-2" onClick={focusChat}>
          Talk to O.Ben
          <Bot className="size-4" />
        </Button>
        <Button size="sm" variant="outline" className="gap-2" asChild>
          <a href="#offers">
            See offers
            <ArrowDown className="size-4" />
          </a>
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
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
    </div>
  );
}

function InferenceStatsCard() {
  // Shows whether the chat's voice is coming from Ben's digital twin record.
  const twin = useQuery(api.twin.getTwinStatus, {});
  const twinLabel =
    twin === undefined
      ? "Checking…"
      : twin
        ? `Ben's digital twin · synced ${new Date(twin.syncedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
        : "Built-in persona";

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 shadow-sm md:flex-row">
      <div className="flex-1 space-y-3">
        <div className="flex items-center gap-2 text-primary">
          <Cpu className="size-4" />
          <span className="label-caps font-bold text-foreground">
            Inference Engine
          </span>
        </div>
        {[
          ["Chat model", CHAT_MODEL_LABEL],
          ["Embedding", "text-embedding-3-large · 1024 dims"],
          ["Vector store", "Convex vector search"],
          ["Voice", twinLabel],
        ].map(([label, value], index, arr) => (
          <div
            key={label}
            className={cn(
              "flex items-center justify-between gap-3 pb-2 text-[13px]",
              index < arr.length - 1 && "border-b border-border/40",
            )}
          >
            <span className="text-muted-foreground">{label}</span>
            <span className="font-medium">{value}</span>
          </div>
        ))}
      </div>
      <div className="hidden w-px bg-gradient-to-b from-transparent via-border to-transparent md:block" />
      <div className="flex-1 space-y-3">
        <div className="flex items-center gap-2 text-primary">
          <Gauge className="size-4" />
          <span className="label-caps font-bold text-foreground">
            Retrieval pipeline
          </span>
        </div>
        {[
          ["Search", "Vector + keyword, in parallel"],
          ["Ranking", "Reciprocal Rank Fusion"],
          ["Context", "Top 6 chunks, cited by number"],
        ].map(([label, value], index, arr) => (
          <div
            key={label}
            className={cn(
              "flex items-center justify-between gap-3 pb-2 text-[13px]",
              index < arr.length - 1 && "border-b border-border/40",
            )}
          >
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right font-medium">{value}</span>
          </div>
        ))}
        <p className="text-xs leading-5 text-muted-foreground">
          These are the settings in the code, not benchmark results. Open
          Retrieval and ask a question to watch the scores for each chunk.
        </p>
      </div>
    </div>
  );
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

const crmHighlights = [
  {
    title: "Lead records",
    description:
      "Captured identity, company, interest, project type, budget signal, status, and score.",
    icon: <UsersRound className="size-4" />,
  },
  {
    title: "Follow-up workflow",
    description:
      "Next follow-up dates, activity timelines, manual notes, and overdue indicators for operators.",
    icon: <CalendarClock className="size-4" />,
  },
  {
    title: "RAG source management",
    description:
      "Workspace tools for uploaded documents, seed content, chunks, reprocessing, and deletion.",
    icon: <FileUp className="size-4" />,
  },
  {
    title: "Operator metrics",
    description:
      "Conversation volume, retrieval events, latency, tokens, and estimated model spend.",
    icon: <Gauge className="size-4" />,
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
