"use client";

import { useAction, useQuery } from "convex/react";
import { Brain, Search } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type SearchResult = {
  chunkId: Id<"chunks">;
  documentId: Id<"documents">;
  documentTitle: string;
  text: string;
  ordinal: number;
  vectorScore: number;
  bm25Score: number;
  fusedScore: number;
  rank: number;
};

export function KnowledgeBaseBrowser() {
  const stats = useQuery(api.documents.corpusStats);
  const hybridSearch = useAction(api.retrieval.hybridSearch);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [lastQuery, setLastQuery] = useState("");

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      return;
    }

    setIsSearching(true);
    setLastQuery(trimmedQuery);

    try {
      const nextResults = await hybridSearch({
        query: trimmedQuery,
        k: 20,
      });
      setResults(nextResults as SearchResult[]);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Knowledge base search failed.",
      );
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 items-center justify-center rounded-md border bg-card">
              <Brain className="size-4" />
            </div>
            <div>
              <CardTitle>Knowledge Base</CardTitle>
              <CardDescription>
                Inspect corpus coverage and run hybrid retrieval against all
                chunks.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-4">
            <StatTile label="Total docs" value={stats?.totalDocs} />
            <StatTile label="Total chunks" value={stats?.totalChunks} />
            <StatTile label="Total tokens" value={stats?.totalTokens} />
            <StatTile label="Avg chunk size" value={stats?.avgChunkSize} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle>Ask the corpus</CardTitle>
          <CardDescription>
            Search top-ranked chunks with the same hybrid retrieval used by chat.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleSearch}>
            <div className="relative min-w-0 flex-1">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="What does my knowledge base know about..."
                className="pl-8"
              />
            </div>
            <Button type="submit" disabled={isSearching || !query.trim()}>
              {isSearching ? "Searching..." : "Search"}
            </Button>
          </form>

          {isSearching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <SearchResultSkeleton key={index} />
              ))}
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Top {results.length} results for &quot;{lastQuery}&quot;
              </p>
              {results.map((result) => (
                <SearchResultCard key={result.chunkId} result={result} />
              ))}
            </div>
          ) : stats?.totalDocs === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
              <p className="font-medium">Seed the knowledge base to get started.</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                The corpus has no documents yet, so retrieval cannot return
                grounded chunks.
              </p>
              <Button asChild className="mt-4" size="sm">
                <Link href="/admin/seed">Go to seed page</Link>
              </Button>
            </div>
          ) : lastQuery ? (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
              <p className="font-medium">No chunks matched that search.</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Try a shorter query or use exact terms from a source document.
              </p>
            </div>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
              <p className="font-medium">Search your retrieval corpus.</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Ask what the knowledge base knows and inspect the ranked source
                chunks before they reach the assistant.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SearchResultSkeleton() {
  return (
    <article className="rounded-md border bg-background p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-5 w-16" />
      </div>
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="mb-4 h-4 w-4/5" />
      <div className="grid gap-2 md:grid-cols-3">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </article>
  );
}

function StatTile({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="rounded-md border bg-background p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-3 h-6 w-20" />
      ) : (
        <p className="mt-2 font-mono text-2xl font-semibold">
          {value.toLocaleString()}
        </p>
      )}
    </div>
  );
}

function SearchResultCard({ result }: { result: SearchResult }) {
  return (
    <article className="rounded-md border bg-background p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-medium">{result.documentTitle}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Chunk {result.ordinal}
          </p>
        </div>
        <Badge variant="secondary">Rank #{result.rank}</Badge>
      </div>
      <p className="mb-4 line-clamp-4 text-sm leading-6 text-muted-foreground">
        {result.text}
      </p>
      <div className="grid gap-2 md:grid-cols-3">
        <ScoreBar label="Vector" value={result.vectorScore} tone="blue" />
        <ScoreBar label="BM25" value={result.bm25Score} tone="green" />
        <ScoreBar label="Fused" value={result.fusedScore} tone="amber" />
      </div>
    </article>
  );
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
  const gradient =
    tone === "blue"
      ? "from-sky-500 to-cyan-300"
      : tone === "green"
        ? "from-emerald-500 to-lime-300"
        : "from-amber-500 to-yellow-300";

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-muted-foreground">
          {formatScore(value)}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full bg-gradient-to-r", gradient)}
          style={{ width: `${normalizeScore(value)}%` }}
        />
      </div>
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
