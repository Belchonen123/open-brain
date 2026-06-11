"use client";

import { useQuery } from "convex/react";
import { ExternalLink, Newspaper, RefreshCcw } from "lucide-react";
import { useMemo, useState } from "react";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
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

type FeedItem = Doc<"feedItems">;
type FeedSource = Doc<"feedSources">;

const CATEGORY_ORDER = [
  "vendor",
  "sdk",
  "research",
  "newsletter",
  "tech-news",
  "enterprise",
  "aggregator",
  "youtube",
  "docs",
] as const;

const CATEGORY_LABEL: Record<string, string> = {
  vendor: "Labs",
  sdk: "Builder updates",
  research: "Research",
  newsletter: "Practitioner",
  "tech-news": "Tech news",
  enterprise: "Platform",
  aggregator: "Community",
  youtube: "Video",
  docs: "Docs",
};

const PRIORITY_LABEL: Record<string, string> = {
  P0: "Canonical",
  P1: "Builder / research",
  P2: "Practitioner",
  P3: "Community",
  P4: "Supplemental",
};

const PRIORITY_BADGE: Record<string, string> = {
  P0: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  P1: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300",
  P2: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-300",
  P3: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  P4: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300",
};

export function NewsReader({ className }: { className?: string }) {
  const items = useQuery(api.feed.listRecentItems, { limit: 80 });
  const sources = useQuery(api.feed.listSources);
  const [category, setCategory] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [sourceSlug, setSourceSlug] = useState<string>("all");
  const [search, setSearch] = useState("");

  const sourcesBySlug = useMemo(() => {
    const map = new Map<string, FeedSource>();
    for (const source of (sources ?? []) as FeedSource[]) map.set(source.slug, source);
    return map;
  }, [sources]);

  const filtered = useMemo(() => {
    const all = ((items ?? []) as FeedItem[]).slice();
    const needle = search.trim().toLowerCase();
    return all.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (sourceSlug !== "all" && item.sourceSlug !== sourceSlug) return false;
      if (priority !== "all") {
        const sourcePriority = sourcesBySlug.get(item.sourceSlug)?.priority;
        if (sourcePriority !== priority) return false;
      }
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        (item.contentSnippet ?? "").toLowerCase().includes(needle) ||
        (item.author ?? "").toLowerCase().includes(needle)
      );
    });
  }, [items, category, priority, sourceSlug, search, sourcesBySlug]);

  return (
    <Card className={cn("border-border/80 shadow-none", className)}>
      <CardHeader className="gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Newspaper className="size-5" />
              AI news feed
            </CardTitle>
            <CardDescription>
              Live items from labs, research, tech press, newsletters, and
              community feeds. Mirrored items are searchable by O.Ben.
            </CardDescription>
          </div>
          {items === undefined ? null : (
            <Badge variant="secondary" className="gap-1">
              <RefreshCcw className="size-3" />
              {items.length} items
            </Badge>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title, snippet, or author"
            className="max-w-md"
          />
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              active={priority === "all"}
              onClick={() => setPriority("all")}
            >
              All tiers
            </FilterChip>
            {(["P0", "P1", "P2", "P3", "P4"] as const).map((tier) => (
              <FilterChip
                key={tier}
                active={priority === tier}
                onClick={() => setPriority(tier)}
              >
                {tier} · {PRIORITY_LABEL[tier]}
              </FilterChip>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              active={category === "all"}
              onClick={() => setCategory("all")}
            >
              All categories
            </FilterChip>
            {CATEGORY_ORDER.map((cat) => (
              <FilterChip
                key={cat}
                active={category === cat}
                onClick={() => setCategory(cat)}
              >
                {CATEGORY_LABEL[cat]}
              </FilterChip>
            ))}
          </div>
          {sources && sources.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <FilterChip
                active={sourceSlug === "all"}
                onClick={() => setSourceSlug("all")}
              >
                Any source
              </FilterChip>
              {(sources as FeedSource[])
                .filter((source) => category === "all" || source.category === category)
                .map((source) => (
                  <FilterChip
                    key={source.slug}
                    active={sourceSlug === source.slug}
                    onClick={() => setSourceSlug(source.slug)}
                  >
                    {source.name}
                  </FilterChip>
                ))}
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent>
        {items === undefined ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            No items match these filters yet. If the feed is fresh, an operator
            needs to run <code>feed.seedSources</code> then <code>feed.triggerFetchAll</code>.
          </p>
        ) : (
          <ul className="space-y-3">
            {filtered.map((item) => {
              const source = sourcesBySlug.get(item.sourceSlug);
              return (
                <li
                  key={item._id}
                  className="rounded-md border bg-card p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    {source?.priority ? (
                      <Badge
                        variant="outline"
                        className={cn("font-mono", PRIORITY_BADGE[source.priority])}
                      >
                        {source.priority}
                      </Badge>
                    ) : null}
                    <Badge variant="outline">
                      {source?.name ?? item.sourceSlug}
                    </Badge>
                    <Badge variant="secondary">
                      {CATEGORY_LABEL[item.category] ?? item.category}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(item.publishedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="font-medium leading-snug hover:underline"
                  >
                    {item.title}
                    <ExternalLink className="ml-1 inline-block size-3 align-baseline text-muted-foreground" />
                  </a>
                  {item.contentSnippet ? (
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                      {item.contentSnippet}
                    </p>
                  ) : null}
                  {item.author ? (
                    <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                      {item.author}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "outline"}
      className="h-7 px-2.5 text-xs"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
