"use client";

import { useAction } from "convex/react";
import { useEffect, useRef } from "react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const DEBOUNCE_MS = 250;
const MIN_WORDS = 3;
type AudienceMode = "auto" | "basic" | "technical";

export function useLiveRetrieval(
  composerText: string,
  conversationId: Id<"conversations"> | undefined,
  audienceMode: AudienceMode = "auto",
) {
  const hybridSearch = useAction(api.retrieval.hybridSearch);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();

    if (!conversationId) {
      return;
    }

    const query = composerText.trim();

    if (countWords(query) < MIN_WORDS) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      void hybridSearch({
        query,
        k: 8,
        conversationId,
        isPartial: true,
        audienceMode,
      }).catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Live retrieval failed.", error);
        }
      });
    }, DEBOUNCE_MS);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [audienceMode, composerText, conversationId, hybridSearch]);
}

function countWords(text: string) {
  if (!text) {
    return 0;
  }

  return text.split(/\s+/).filter(Boolean).length;
}
