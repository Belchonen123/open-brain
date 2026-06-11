"use client";

import { AnimatePresence, motion } from "framer-motion";
import { DatabaseZap, Glasses, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useCitationHighlight } from "@/components/chat/citation-highlight-context";
import { cn } from "@/lib/utils";
import { useSessionId } from "@/lib/use-session-id";

type RetrievalChunk = {
  chunkId: Id<"chunks">;
  documentTitle: string;
  ordinal: number;
  text: string;
  vectorScore: number;
  bm25Score: number;
  fusedScore: number;
  rank: number;
  audienceLevel?: "basic" | "technical" | "general";
};

export function RetrievalPanel({ className }: { className?: string }) {
  const sessionId = useSessionId();
  const { highlightedChunkId } = useCitationHighlight();
  const [conversationId, setConversationId] = useState<Id<"conversations">>();
  const [glassMode, setGlassMode] = useState(true);
  const getOrCreateConversation = useMutation(api.chat.getOrCreateConversation);
  const retrieval = useQuery(
    api.retrieval.recentForConversation,
    conversationId ? { conversationId, limit: 1 } : "skip",
  );

  useEffect(() => {
    setConversationId(undefined);
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || conversationId) {
      return;
    }

    void getOrCreateConversation({ sessionId }).then(setConversationId);
  }, [conversationId, getOrCreateConversation, sessionId]);

  const chunks = retrieval?.chunks ?? [];

  return (
    <Card
      className={cn(
        "flex h-[680px] min-h-0 flex-col overflow-hidden border-border/80 shadow-none transition-colors",
        glassMode &&
          "bg-gradient-to-br from-card/90 to-muted/40 backdrop-blur-md",
        className,
      )}
    >
      <CardHeader className="border-b">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <DatabaseZap className="size-4 text-muted-foreground" />
              Retrieving from knowledge base
            </CardTitle>
            <CardDescription>
              Ranked chunks update as hybrid search runs.
              {retrieval?.resolvedAudienceLevel ? (
                <span className="ml-1">
                  Mode: {audienceLabel(retrieval.resolvedAudienceLevel)}.
                </span>
              ) : null}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant={glassMode ? "secondary" : "outline"}
            size="sm"
            className="min-h-11 gap-1.5"
            onClick={() => setGlassMode((enabled) => !enabled)}
            aria-label={glassMode ? "Turn glass mode off" : "Turn glass mode on"}
          >
            <Glasses className="size-4" />
            Glass
          </Button>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="space-y-3 p-4">
            {retrieval === undefined ? (
              <LoadingRows />
            ) : chunks.length > 0 ? (
              <AnimatePresence mode="popLayout" initial={false}>
                {chunks.map((chunk: RetrievalChunk) => (
                  <RetrievalCard
                    key={chunk.chunkId}
                    chunk={chunk}
                    glassMode={glassMode}
                    isHighlighted={highlightedChunkId === chunk.chunkId}
                  />
                ))}
              </AnimatePresence>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex min-h-52 flex-col items-center justify-center rounded-md border border-dashed bg-muted/25 px-6 text-center"
              >
                <Search className="mb-3 size-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Type or speak - retrieval shows up here in real time.
                </p>
              </motion.div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function RetrievalCard({
  chunk,
  glassMode,
  isHighlighted,
}: {
  chunk: RetrievalChunk;
  glassMode: boolean;
  isHighlighted: boolean;
}) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{
        duration: 1,
        ease: [0.16, 1, 0.3, 1],
        layout: { duration: 1, ease: [0.16, 1, 0.3, 1] },
      }}
      className={cn(
        "rounded-lg border p-3 hover:border-primary/45 hover:shadow-sm",
        glassMode ? "bg-background/62 backdrop-blur" : "bg-card",
        isHighlighted &&
          "border-primary/70 ring-2 ring-primary/35 shadow-[0_0_24px_rgba(0,0,0,0.12)]",
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate text-sm font-semibold">
              {chunk.documentTitle}
            </h3>
            <AudienceBadge audienceLevel={chunk.audienceLevel ?? "general"} />
          </div>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            Chunk {chunk.ordinal}
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0 font-mono">
          #{chunk.rank}
        </Badge>
      </div>
      <p className="mb-3 line-clamp-2 text-xs leading-5 text-muted-foreground">
        {chunk.text}
      </p>
      <div className="space-y-2">
        <ScoreBar label="Vector" value={chunk.vectorScore} tone="blue" />
        <ScoreBar label="BM25" value={chunk.bm25Score} tone="green" />
        <ScoreBar label="Fused" value={chunk.fusedScore} tone="amber" />
      </div>
    </motion.article>
  );
}

function AudienceBadge({
  audienceLevel,
}: {
  audienceLevel: "basic" | "technical" | "general";
}) {
  const label = audienceLabel(audienceLevel);
  const className =
    audienceLevel === "technical"
      ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
      : audienceLevel === "basic"
        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        : "border-muted-foreground/20 bg-muted text-muted-foreground";

  return (
    <Badge variant="outline" className={cn("shrink-0 text-[10px]", className)}>
      {label}
    </Badge>
  );
}

function audienceLabel(audienceLevel: "basic" | "technical" | "general") {
  if (audienceLevel === "technical") {
    return "Technical";
  }

  if (audienceLevel === "basic") {
    return "Simple";
  }

  return "General";
}

function ScoreBar({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "blue" | "green" | "amber";
}) {
  const normalizedValue = normalizeScore(value);
  const gradient =
    tone === "blue"
      ? "from-sky-500 to-cyan-300"
      : tone === "green"
        ? "from-emerald-500 to-lime-300"
        : "from-amber-500 to-yellow-300";

  return (
    <div className="grid grid-cols-[52px_1fr_52px] items-center gap-2 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <motion.div
          className={cn("h-full rounded-full bg-gradient-to-r", gradient)}
          initial={{ width: 0 }}
          animate={{ width: `${normalizedValue}%` }}
          transition={{ duration: 0.35 }}
        />
      </div>
      <span className="font-mono text-right tabular-nums text-muted-foreground">
        {formatScore(value)}
      </span>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="rounded-lg border p-3">
          <Skeleton className="mb-3 h-4 w-2/3" />
          <Skeleton className="mb-3 h-8 w-full" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  );
}

function normalizeScore(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  if (value <= 1) {
    return Math.max(value * 100, 4);
  }

  return Math.min(value * 3000, 100);
}

function formatScore(value: number) {
  if (!Number.isFinite(value)) {
    return "0.000";
  }

  return value >= 1 ? value.toFixed(1) : value.toFixed(3);
}
