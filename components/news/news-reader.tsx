"use client";

import { useQuery } from "convex/react";
import { ChevronDown, ExternalLink, Newspaper, RefreshCcw } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const [sort, setSort] = useState<"authority" | "recent">("authority");
  const items = useQuery(api.feed.listRecentItems, { limit: 120, sort });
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
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title, snippet, or author"
            className="max-w-xs flex-1"
          />
          <FilterDropdown
            label="Sort"
            value={sort}
            displayValue={sort === "authority" ? "Authority + recency" : "Newest first"}
            options={[
              { value: "authority", label: "Authority + recency" },
              { value: "recent", label: "Newest first" },
            ]}
            onChange={(next) => setSort(next as "authority" | "recent")}
          />
          <FilterDropdown
            label="Tier"
            value={priority}
            displayValue={priority === "all" ? "All tiers" : priority}
            options={[
              { value: "all", label: "All tiers" },
              ...(["P0", "P1", "P2", "P3", "P4"] as const).map((tier) => ({
                value: tier,
                label: `${tier} · ${PRIORITY_LABEL[tier]}`,
              })),
            ]}
            onChange={setPriority}
          />
          <FilterDropdown
            label="Category"
            value={category}
            displayValue={
              category === "all" ? "All categories" : CATEGORY_LABEL[category] ?? category
            }
            options={[
              { value: "all", label: "All categories" },
              ...CATEGORY_ORDER.map((cat) => ({
                value: cat,
                label: CATEGORY_LABEL[cat],
              })),
            ]}
            onChange={setCategory}
          />
          {sources && sources.length > 0 ? (
            <FilterDropdown
              label="Source"
              value={sourceSlug}
              displayValue={
                sourceSlug === "all"
                  ? "Any source"
                  : (sources as FeedSource[]).find((s) => s.slug === sourceSlug)?.name ??
                    sourceSlug
              }
              options={[
                { value: "all", label: "Any source" },
                ...(sources as FeedSource[])
                  .filter(
                    (source) => category === "all" || source.category === category,
                  )
                  .map((source) => ({
                    value: source.slug,
                    label: source.name,
                  })),
              ]}
              onChange={setSourceSlug}
            />
          ) : null}
          {(priority !== "all" || category !== "all" || sourceSlug !== "all" || search) ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={() => {
                setPriority("all");
                setCategory("all");
                setSourceSlug("all");
                setSearch("");
              }}
            >
              Clear
            </Button>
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

function FilterDropdown({
  label,
  value,
  displayValue,
  options,
  onChange,
}: {
  label: string;
  value: string;
  displayValue: string;
  options: { value: string; label: string }[];
  onChange: (next: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
        >
          <span className="text-muted-foreground">{label}:</span>
          <span className="font-medium">{displayValue}</span>
          <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value === option.value}
            onCheckedChange={(checked) => {
              if (checked) onChange(option.value);
            }}
          >
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
