"use client";

import { createParser, type EventSourceMessage } from "eventsource-parser";
import { useUser } from "@clerk/nextjs";
import { AnimatePresence, motion } from "framer-motion";
import {
  Command,
  Cpu,
  DatabaseZap,
  GraduationCap,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import {
  FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { useConvexAuth, useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCitationHighlight } from "@/components/chat/citation-highlight-context";
import { PendingWriteCard } from "@/components/chat/pending-write-card";
import { useLiveRetrieval } from "@/components/chat/use-live-retrieval";
import { useVoiceInput } from "@/components/chat/use-voice-input";
import { cn } from "@/lib/utils";
import { resetOpenBrainSessionId, useSessionId } from "@/lib/use-session-id";
import { useLeadSource } from "@/lib/use-lead-source";
import { trackEvent } from "@/lib/analytics";

type LocalMessage = {
  id: string;
  persistedId?: Id<"messages">;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  toolEvents?: ToolUseEvent[];
  isStreaming?: boolean;
  isPendingFirstToken?: boolean;
  isError?: boolean;
};

type Citation = {
  chunkId: Id<"chunks">;
  ordinalInResponse: number;
};

type ToolUseEvent = {
  id?: string;
  name: string;
  input: unknown;
  result: unknown;
  isError?: boolean;
};

type PrefillChatEvent = CustomEvent<{ prompt: string }>;
type AudienceMode = "auto" | "basic" | "technical";

type StreamPayload =
  | {
      text?: string;
    }
  | {
      error?: string;
    }
  | {
      id?: string;
      name?: string;
      input?: unknown;
      result?: unknown;
      isError?: boolean;
    };

const operatorSuggestedQueries = [
  "Show me leads from the last 7 days",
  "Find conversations mentioning Medicaid",
  "Summarize this week's activity",
  "What's in the knowledge base about voice agents",
];

const visitorSuggestedQueries = [
  "What kind of AI automation does Ben build?",
  "How does Ben work with healthcare and homecare operators?",
  "What's a free consultation with Ben actually look like?",
  "What's new in AI this week?",
];

export function ChatConsole({ className }: { className?: string }) {
  const sessionId = useSessionId();
  const leadSource = useLeadSource();
  const { isSignedIn } = useUser();
  const viewportRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const lastAutoSubmittedVoiceRef = useRef("");
  const wasListeningRef = useRef(false);
  const [conversationId, setConversationId] = useState<Id<"conversations">>();
  const [draft, setDraft] = useState("");
  const [audienceMode, setAudienceMode] = useState<AudienceMode>("auto");
  const [localMessages, setLocalMessages] = useState<LocalMessage[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { isAuthenticated: isConvexAuthenticated } = useConvexAuth();
  const isOperator = Boolean(isSignedIn);
  const voice = useVoiceInput();
  const getOrCreateConversation = useMutation(api.chat.getOrCreateConversation);
  const appendUserMessage = useMutation(api.chat.appendUserMessage);
  const persistedMessages = useQuery(
    api.chat.listMessages,
    conversationId ? { conversationId } : "skip",
  );
  const pendingWrites = useQuery(
    api.pendingWrites.listPendingWritesForConversation,
    conversationId && isOperator && isConvexAuthenticated
      ? { conversationId }
      : "skip",
  );
  const voiceComposerText = `${voice.transcript} ${voice.interimTranscript}`
    .trim()
    .replace(/\s+/g, " ");
  const retrievalText = voice.isListening ? voiceComposerText : draft;
  useLiveRetrieval(retrievalText, conversationId, audienceMode);

  useEffect(() => {
    const handlePrefill = (event: Event) => {
      const { prompt } = (event as PrefillChatEvent).detail ?? {};

      if (!prompt) {
        return;
      }

      setDraft(prompt);

      window.setTimeout(() => {
        document
          .getElementById("chat-showcase")
          ?.querySelector("textarea")
          ?.focus();
      }, 100);
    };

    window.addEventListener("open-brain:prefill-chat", handlePrefill);

    return () => {
      window.removeEventListener("open-brain:prefill-chat", handlePrefill);
    };
  }, []);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (event.key === "Escape" && voice.isListening) {
        event.preventDefault();
        voice.stop();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
        return;
      }

      if (!isEditable && event.key === "/") {
        event.preventDefault();
        composerRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleShortcuts);

    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [voice]);

  useEffect(() => {
    if (!sessionId || conversationId) {
      return;
    }

    void getOrCreateConversation({ sessionId, source: leadSource })
      .catch((error) => {
        if (isUnsupportedConvexFieldError(error, "source")) {
          return getOrCreateConversation({ sessionId });
        }

        throw error;
      })
      .then(setConversationId)
      .catch(() => {
        toast.error("Unable to start a chat session.");
      });
  }, [conversationId, getOrCreateConversation, leadSource, sessionId]);

  const visibleMessages = useMemo(() => {
    const persisted = persistedMessages ?? [];
    const persistedIds = new Set(
      persisted.map((message: Doc<"messages">) => message._id),
    );
    const persistedFingerprints = new Set(
      persisted.map(
        (message: Doc<"messages">) => `${message.role}:${message.content}`,
      ),
    );
    const pending = localMessages.filter((message) => {
      if (message.persistedId && persistedIds.has(message.persistedId)) {
        return false;
      }

      if (
        !message.isStreaming &&
        persistedFingerprints.has(`${message.role}:${message.content}`)
      ) {
        return false;
      }

      if (
        message.role === "assistant" &&
        !message.isStreaming &&
        persisted.some(
          (persistedMessage: Doc<"messages">) =>
            persistedMessage.role === "assistant" &&
            persistedMessage.content === message.content,
        )
      ) {
        return false;
      }

      return true;
    });

    return [
      ...persisted.map((message: Doc<"messages">) => ({
        id: message._id,
        role: message.role,
        content: message.content,
        citations: message.citations,
        toolEvents: [],
      })),
      ...pending,
    ];
  }, [localMessages, persistedMessages]);
  const scrollSignature = useMemo(
    () =>
      visibleMessages
        .map((message) => `${message.id}:${message.content.length}`)
        .join("|"),
    [visibleMessages],
  );

  useLayoutEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) {
      return;
    }

    const scrollToBottom = () => {
      bottomRef.current?.scrollIntoView({
        block: "end",
        behavior: "auto",
      });
      viewport.scrollTop = viewport.scrollHeight;
    };

    scrollToBottom();
    const frame = window.requestAnimationFrame(scrollToBottom);

    return () => window.cancelAnimationFrame(frame);
  }, [scrollSignature, visibleMessages.length]);

  useEffect(() => {
    if (!voice.isListening) {
      return;
    }

    setDraft(voiceComposerText);
  }, [voice.isListening, voiceComposerText]);

  const sendMessage = useCallback(async (rawContent: string) => {
    if (!conversationId || isSubmitting) {
      return;
    }

    const content = rawContent.trim();

    if (!content) {
      return;
    }

    const userLocalId = crypto.randomUUID();
    const assistantLocalId = crypto.randomUUID();
    trackEvent("chat_message_sent");
    setDraft("");
    setIsSubmitting(true);
    setLocalMessages((messages) => [
      ...messages,
      {
        id: userLocalId,
        role: "user",
        content,
      },
      {
        id: assistantLocalId,
        role: "assistant",
        content: "",
        isStreaming: true,
        isPendingFirstToken: true,
      },
    ]);

    try {
      const persistedUserId = await appendUserMessage({
        conversationId,
        content,
      });

      setLocalMessages((messages) =>
        messages.map((message) =>
          message.id === userLocalId
            ? { ...message, persistedId: persistedUserId }
            : message,
        ),
      );

      await streamAssistantResponse({
        conversationId,
        sessionId,
        userMessage: content,
        audienceMode,
        onDelta: (text) => {
          setLocalMessages((messages) =>
            messages.map((message) =>
              message.id === assistantLocalId
                ? {
                    ...message,
                    content: `${message.content}${text}`,
                    isPendingFirstToken: false,
                  }
                : message,
            ),
          );
        },
        onToolUse: (toolEvent) => {
          setLocalMessages((messages) =>
            messages.map((message) =>
              message.id === assistantLocalId
                ? {
                    ...message,
                    toolEvents: [...(message.toolEvents ?? []), toolEvent],
                    isPendingFirstToken: false,
                  }
                : message,
            ),
          );
        },
        onError: (message) => {
          setLocalMessages((messages) =>
            messages.map((localMessage) =>
              localMessage.id === assistantLocalId
                ? {
                    ...localMessage,
                    content: message,
                    isError: true,
                    isPendingFirstToken: false,
                    isStreaming: false,
                  }
                : localMessage,
            ),
          );
          toast.error(message);
        },
      });

      setLocalMessages((messages) =>
        messages.map((message) =>
          message.id === assistantLocalId
            ? {
                ...message,
                isStreaming: false,
                isPendingFirstToken: false,
              }
            : message,
        ),
      );
    } catch (error) {
      const message = getFriendlyChatError(error);
      setLocalMessages((messages) =>
        messages.map((localMessage) =>
          localMessage.id === assistantLocalId
            ? {
                ...localMessage,
                content: message,
                isError: true,
                isPendingFirstToken: false,
                isStreaming: false,
              }
            : localMessage,
        ),
      );
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }, [appendUserMessage, audienceMode, conversationId, isSubmitting, sessionId]);

  useEffect(() => {
    if (wasListeningRef.current && !voice.isListening) {
      const content = voiceComposerText.trim();

      if (
        countWords(content) >= 4 &&
        content !== lastAutoSubmittedVoiceRef.current
      ) {
        lastAutoSubmittedVoiceRef.current = content;
        void sendMessage(content);
      }
    }

    wasListeningRef.current = voice.isListening;
  }, [sendMessage, voice.isListening, voiceComposerText]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleMicClick = () => {
    if (voice.isListening) {
      voice.stop();
      return;
    }

    lastAutoSubmittedVoiceRef.current = "";
    voice.start();
  };

  const chooseQuestion = (question: string) => {
    setDraft(question);
    setPaletteOpen(false);
    window.setTimeout(() => composerRef.current?.focus(), 50);
  };

  const restartChat = () => {
    voice.stop();
    resetOpenBrainSessionId();
    setConversationId(undefined);
    setDraft("");
    setLocalMessages([]);
    setIsSubmitting(false);
    setPaletteOpen(false);
    toast.success("Started a new chat.");
    window.setTimeout(() => composerRef.current?.focus(), 100);
  };

  return (
    <>
      <Card
        className={cn(
          "flex h-[680px] min-h-0 flex-col border-border/80 shadow-none",
          className,
        )}
      >
      <CardHeader className="border-b bg-muted/30">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="font-heading text-primary">
              Talk to O.Ben
            </CardTitle>
            <CardDescription>
              Ben&apos;s AI counterpart — answers from his work in healthcare,
              legal, and operations, with live AI news.
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 gap-1.5"
              onClick={restartChat}
              aria-label="Restart chat"
            >
              <RotateCcw className="size-3.5" />
              Restart
            </Button>
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="size-3.5" />
              RAG
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <ScrollArea className="min-h-0 flex-1">
          <div ref={viewportRef} className="h-full overflow-y-auto">
            <div className="space-y-4 p-4">
              <AnimatePresence initial={false}>
                {visibleMessages.length > 0 ? (
                  visibleMessages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex max-w-[88%] flex-col gap-2"
                  >
                    <div className="flex items-center gap-2 label-caps uppercase text-primary">
                      <Sparkles className="size-3.5" />
                      O.Ben
                    </div>
                    <div className="rounded-2xl rounded-tl-sm border border-secondary/60 bg-secondary/30 p-4 text-sm leading-relaxed text-foreground">
                      <p className="font-medium">I&apos;m O.Ben — Ben&apos;s AI counterpart.</p>
                      <p className="mt-1 text-muted-foreground">
                        Ask about AI for healthcare, legal, or operations —
                        or about today&apos;s AI news, which I&apos;ll pull from
                        the live feed and cite. Try{" "}
                        <span className="font-medium italic text-primary">
                          &quot;What did OpenAI ship this week?&quot;
                        </span>
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div ref={bottomRef} aria-hidden="true" />
            </div>
          </div>
        </ScrollArea>
        {isOperator && pendingWrites && pendingWrites.length > 0 ? (
          <div className="sticky bottom-[88px] z-10 border-t bg-background/95 p-3 backdrop-blur">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-muted-foreground">
                Pending confirmations
              </p>
              <Badge variant="secondary">{pendingWrites.length}</Badge>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {pendingWrites.map((pendingWrite: Doc<"pendingWrites">) => (
                  <motion.div
                    key={pendingWrite._id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                  >
                    <PendingWriteCard
                      pendingWrite={pendingWrite}
                      conversationId={conversationId!}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : null}
        <form className="border-t p-3" onSubmit={handleSubmit}>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <AudienceModeSelector
                value={audienceMode}
                onChange={setAudienceMode}
              />
              {isOperator ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-300">
                      Operator mode
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Suggested queries
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {operatorSuggestedQueries.map((query) => (
                      <Button
                        key={query}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11 shrink-0"
                        onClick={() => setDraft(query)}
                      >
                        {query}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
              <Textarea
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={
                  isOperator
                    ? "Ask the assistant about leads, conversations, or your knowledge base..."
                    : "Ask O.Ben about AI for your business — or what's new today..."
                }
                className="max-h-36 min-h-12 resize-none"
                disabled={!conversationId || isSubmitting}
                aria-label="Chat composer"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="min-h-11 min-w-11 shrink-0"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick-question palette"
            >
              <Command className="size-4" />
            </Button>
            {voice.isSupported ? (
              <Button
                type="button"
                variant={voice.isListening ? "destructive" : "outline"}
                size="icon"
                className={cn(
                  "relative min-h-11 min-w-11 shrink-0",
                  voice.isListening && "text-destructive-foreground",
                )}
                onClick={handleMicClick}
                aria-label={voice.isListening ? "Stop voice input" : "Start voice input"}
              >
                <Mic className="size-4" />
                {voice.isListening ? <VoiceWaveform /> : null}
              </Button>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="min-h-11 min-w-11 shrink-0"
                      disabled
                      aria-label="Voice input unavailable"
                    >
                      <Mic className="size-4" />
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Voice input requires Chrome/Edge.</TooltipContent>
              </Tooltip>
            )}
            <Button
              type="submit"
              size="icon"
              className="min-h-11 min-w-11 shrink-0"
              disabled={!conversationId || isSubmitting || !draft.trim()}
              aria-label="Send message"
            >
              <Send className="size-4" />
            </Button>
          </div>
        </form>
      </CardContent>
      </Card>
      <QuickQuestionDialog
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        questions={isOperator ? operatorSuggestedQueries : visitorSuggestedQueries}
        onChoose={chooseQuestion}
      />
    </>
  );
}

function VoiceWaveform() {
  return (
    <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-red-500 shadow-sm shadow-red-500/40">
      <span className="voice-wave-bar" />
      <span className="voice-wave-bar [animation-delay:120ms]" />
      <span className="voice-wave-bar [animation-delay:240ms]" />
    </span>
  );
}

function QuickQuestionDialog({
  open,
  onOpenChange,
  questions,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: string[];
  onChoose: (question: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Quick questions</DialogTitle>
          <DialogDescription>
            Choose a starter prompt, then press Enter to send from the composer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {questions.map((question) => (
            <button
              key={question}
              type="button"
              className="min-h-11 w-full rounded-md border bg-background px-3 py-2 text-left text-sm hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => onChoose(question)}
            >
              {question}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AudienceModeSelector({
  value,
  onChange,
}: {
  value: AudienceMode;
  onChange: (value: AudienceMode) => void;
}) {
  const options: Array<{
    value: AudienceMode;
    label: string;
    icon: typeof Sparkles;
  }> = [
    { value: "auto", label: "Auto", icon: Sparkles },
    { value: "basic", label: "Simple", icon: GraduationCap },
    { value: "technical", label: "Technical", icon: Cpu },
  ];

  return (
    <div
      className="flex w-fit items-center rounded-md border bg-muted/30 p-1"
      aria-label="Audience mode"
      role="radiogroup"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const isSelected = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              isSelected && "bg-background text-foreground shadow-sm",
            )}
            onClick={() => onChange(option.value)}
          >
            <Icon className="size-3.5" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function MessageBubble({
  message,
}: {
  message: Pick<
    LocalMessage,
    "role" | "content" | "citations" | "isPendingFirstToken" | "isError"
    | "toolEvents"
  >;
}) {
  const isAssistant = message.role === "assistant";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
      className={cn("flex", isAssistant ? "justify-start" : "justify-end")}
    >
      <div
        className={cn(
          "chat-prose max-w-[min(86%,65ch)] px-3.5 py-2.5 text-sm",
          isAssistant
            ? "rounded-2xl rounded-tl-sm border border-secondary/60 bg-secondary/25 text-card-foreground"
            : "rounded-2xl rounded-tr-sm bg-primary text-primary-foreground",
          message.isError && "border-destructive bg-destructive/5 text-destructive",
        )}
      >
        {message.isPendingFirstToken ? (
          <div className="w-56 space-y-2 py-1">
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-8/12" />
          </div>
        ) : isAssistant ? (
          <div className="space-y-2">
            {message.content ? (
              <MarkdownMessage
                content={message.content}
                citations={message.citations ?? []}
              />
            ) : null}
            {message.toolEvents?.map((toolEvent, index) => (
              <ToolUseCard
                key={toolEvent.id ?? `${toolEvent.name}-${index}`}
                toolEvent={toolEvent}
              />
            ))}
          </div>
        ) : (
          <p className="whitespace-pre-wrap">{message.content}</p>
        )}
      </div>
    </motion.div>
  );
}

function ToolUseCard({ toolEvent }: { toolEvent: ToolUseEvent }) {
  return (
    <details
      className={cn(
        "rounded-md border bg-muted/30 p-2 text-xs",
        toolEvent.isError && "border-destructive/40 bg-destructive/5",
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 font-medium">
        <DatabaseZap className="size-3.5 text-muted-foreground" />
        <span>{toolLabel(toolEvent.name)}</span>
        <span className="text-muted-foreground">
          - {toolResultSummary(toolEvent.result)}
        </span>
      </summary>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <JsonBlock label="Input" value={toolEvent.input} />
        <JsonBlock label="Output" value={toolEvent.result} />
      </div>
    </details>
  );
}

function JsonBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="min-w-0 rounded-md border bg-background p-2">
      <p className="mb-1 text-[11px] font-medium text-muted-foreground">
        {label}
      </p>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-4">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

function toolLabel(name: string) {
  switch (name) {
    case "find_leads":
      return "Searched leads";
    case "get_lead":
      return "Loaded lead";
    case "search_conversations":
      return "Searched conversations";
    case "summarize_lead_activity":
      return "Summarized activity";
    case "find_document_chunks":
      return "Searched knowledge base";
    case "capture_lead":
      return "Captured lead";
    default:
      return name.replace(/_/g, " ");
  }
}

function toolResultSummary(result: unknown) {
  if (Array.isArray(result)) {
    return `${result.length} result${result.length === 1 ? "" : "s"}`;
  }

  if (result && typeof result === "object") {
    const source = result as Record<string, unknown>;

    if (Array.isArray(source.messages)) {
      return `${source.messages.length} message${source.messages.length === 1 ? "" : "s"}`;
    }

    if (Array.isArray(source.topInterests)) {
      return `${source.topInterests.length} interest${source.topInterests.length === 1 ? "" : "s"}`;
    }

    if (source.ok === false) {
      return "error";
    }
  }

  return "completed";
}

function MarkdownMessage({
  content,
  citations,
}: {
  content: string;
  citations: Citation[];
}) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => {
          if (href?.startsWith("#citation-")) {
            const citationNumber = Number(href.replace("#citation-", ""));
            const citation = citations.find(
              (item) => item.ordinalInResponse === citationNumber,
            );

            if (citation) {
              return (
                <CitationPopover
                  citationNumber={citationNumber}
                  chunkId={citation.chunkId}
                />
              );
            }

            return <span>{children}</span>;
          }

          return (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline underline-offset-4"
            >
              {children}
            </a>
          );
        },
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        ul: ({ children }) => (
          <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">
            {children}
          </ol>
        ),
        code: ({ children }) => (
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
            {children}
          </code>
        ),
      }}
    >
      {linkCitations(content)}
    </ReactMarkdown>
  );
}

function CitationPopover({
  citationNumber,
  chunkId,
}: {
  citationNumber: number;
  chunkId: Id<"chunks">;
}) {
  const { isSignedIn } = useUser();
  const { setHighlightedChunkId } = useCitationHighlight();
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const chunk = useQuery(api.retrieval.chunkForCitation, { chunkId });
  const isOperator = Boolean(isSignedIn);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const showCitation = () => {
    clearCloseTimer();
    setOpen(true);
    setHighlightedChunkId(chunkId);
  };

  const hideCitationSoon = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setHighlightedChunkId((current) => (current === chunkId ? null : current));
    }, 160);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    setHighlightedChunkId(nextOpen ? chunkId : null);
  };

  return (
    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              badgeVariants({ variant: "outline" }),
              "mx-0.5 inline-flex h-5 cursor-pointer px-1.5 text-[11px]",
            )}
            onMouseEnter={showCitation}
            onMouseLeave={hideCitationSoon}
            onFocus={showCitation}
            onBlur={hideCitationSoon}
          >
            [{citationNumber}]
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-96"
          onMouseEnter={showCitation}
          onMouseLeave={hideCitationSoon}
        >
          {chunk ? (
            <div className="space-y-3">
              <div>
                <p className="font-semibold">{chunk.documentTitle}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  Chunk {chunk.ordinal}
                </p>
              </div>
              <ScrollArea className="max-h-56 rounded-md border bg-muted/25 p-3">
                <p className="whitespace-pre-wrap text-xs leading-5">
                  {chunk.text}
                </p>
              </ScrollArea>
              {isOperator ? (
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={`/admin/documents/${chunk.documentId}`}>
                    View source document
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => setSheetOpen(true)}
                >
                  View source document
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
        </PopoverContent>
      </Popover>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>{chunk?.documentTitle ?? "Source chunk"}</SheetTitle>
          <SheetDescription>
            Read-only citation excerpt from chunk {chunk?.ordinal ?? citationNumber}.
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="mx-4 min-h-0 flex-1 rounded-md border bg-muted/20 p-4">
          <p className="whitespace-pre-wrap text-sm leading-6">
            {chunk?.text ?? "Loading citation text..."}
          </p>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function linkCitations(content: string) {
  return content.replace(/\[(\d+)\]/g, "[[$1]](#citation-$1)");
}

async function streamAssistantResponse({
  conversationId,
  sessionId,
  userMessage,
  audienceMode,
  onDelta,
  onToolUse,
  onError,
}: {
  conversationId: Id<"conversations">;
  sessionId: string | null;
  userMessage: string;
  audienceMode: AudienceMode;
  onDelta: (text: string) => void;
  onToolUse: (toolEvent: ToolUseEvent) => void;
  onError: (message: string) => void;
}) {
  const response = await fetchChatWithRetry({
    conversationId,
    sessionId,
    userMessage,
    audienceMode,
  });

  if (!response.ok || !response.body) {
    throw new Error(`Chat request failed with status ${response.status}.`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createParser({
    onEvent: (event: EventSourceMessage) => {
      const payload = parseStreamPayload(event.data);

      if (event.event === "delta" && "text" in payload && payload.text) {
        onDelta(payload.text);
      }

      if (event.event === "error" && "error" in payload && payload.error) {
        onError(getFriendlyChatError(new Error(payload.error)));
      }

      if (
        event.event === "tool_use" &&
        "name" in payload &&
        typeof payload.name === "string"
      ) {
        onToolUse({
          id: "id" in payload ? payload.id : undefined,
          name: payload.name,
          input: "input" in payload ? payload.input : undefined,
          result: "result" in payload ? payload.result : undefined,
          isError:
            "isError" in payload && typeof payload.isError === "boolean"
              ? payload.isError
              : undefined,
        });
      }
    },
  });

  while (true) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    parser.feed(decoder.decode(value, { stream: true }));
  }

  parser.reset({ consume: true });
}

async function fetchChatWithRetry({
  conversationId,
  sessionId,
  userMessage,
  audienceMode,
}: {
  conversationId: Id<"conversations">;
  sessionId: string | null;
  userMessage: string;
  audienceMode: AudienceMode;
}) {
  const request = () =>
    fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      conversationId,
      sessionId,
      userMessage,
      audienceMode,
    }),
  });

  try {
    return await request();
  } catch (error) {
    if (!isFetchFailedError(error)) {
      throw error;
    }

    await new Promise((resolve) => window.setTimeout(resolve, 750));
    return await request();
  }
}

function getFriendlyChatError(error: unknown) {
  if (isFetchFailedError(error)) {
    return "The local chat server connection was interrupted. Please try again.";
  }

  return error instanceof Error ? error.message : "Unable to send message.";
}

function isFetchFailedError(error: unknown) {
  return error instanceof Error && error.message.toLowerCase() === "fetch failed";
}

function isUnsupportedConvexFieldError(error: unknown, fieldName: string) {
  return (
    error instanceof Error &&
    error.message.includes(`extra field \`${fieldName}\``)
  );
}

function parseStreamPayload(data: string): StreamPayload {
  try {
    return JSON.parse(data) as StreamPayload;
  } catch {
    return {};
  }
}

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
