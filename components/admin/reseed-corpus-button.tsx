"use client";

import { FolderSync } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type ReseedResponse = {
  ok?: boolean;
  inserted?: number;
  replaced?: number;
  unchanged?: number;
  errors?: number;
  error?: string;
  path?: string;
};

export function ReseedCorpusButton() {
  const [isWorking, setIsWorking] = useState(false);

  const handleReseed = async () => {
    setIsWorking(true);
    try {
      const response = await fetch("/api/admin/reseed-corpus", {
        method: "POST",
      });
      const body = (await response.json()) as ReseedResponse;
      if (!response.ok || !body.ok) {
        toast.error(
          `Reseed failed: ${body.error ?? response.status}${body.path ? ` (${body.path})` : ""}`,
        );
        return;
      }
      toast.success(
        `Reseed: ${body.inserted ?? 0} new, ${body.replaced ?? 0} updated, ${
          body.unchanged ?? 0
        } unchanged, ${body.errors ?? 0} errors`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Reseed failed.";
      toast.error(message);
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <Button
      variant="outline"
      className="gap-2"
      disabled={isWorking}
      onClick={handleReseed}
    >
      <FolderSync className="size-4" />
      {isWorking ? "Reseeding corpus..." : "Reseed /corpus"}
    </Button>
  );
}
