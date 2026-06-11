"use client";

import { useAction, useMutation } from "convex/react";
import { Newspaper, RefreshCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";

export function FeedControls() {
  const seed = useMutation(api.feed.seedSources);
  const fetchAll = useAction(api.feed.triggerFetchAll);
  const [seeding, setSeeding] = useState(false);
  const [fetching, setFetching] = useState(false);

  const onSeed = async () => {
    setSeeding(true);
    try {
      const result = await seed({});
      toast.success(
        `Seeded sources: ${result.inserted} new, ${result.updated} updated.`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to seed sources.";
      toast.error(message);
    } finally {
      setSeeding(false);
    }
  };

  const onFetch = async () => {
    setFetching(true);
    try {
      const result = await fetchAll({});
      toast.success(
        `Fetched feeds: ${result.ok} ok, ${result.failed} failed of ${result.total}.`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to fetch feeds.";
      toast.error(message);
    } finally {
      setFetching(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-3">
      <Button
        type="button"
        variant="outline"
        className="gap-2"
        disabled={seeding}
        onClick={onSeed}
      >
        <Newspaper className="size-4" />
        {seeding ? "Seeding sources..." : "Seed feed sources"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="gap-2"
        disabled={fetching}
        onClick={onFetch}
      >
        <RefreshCcw className="size-4" />
        {fetching ? "Fetching feeds..." : "Fetch all feeds now"}
      </Button>
    </div>
  );
}
