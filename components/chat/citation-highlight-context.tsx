"use client";

import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  useContext,
  useState,
} from "react";

import type { Id } from "@/convex/_generated/dataModel";

type CitationHighlightContextValue = {
  highlightedChunkId: Id<"chunks"> | null;
  setHighlightedChunkId: Dispatch<SetStateAction<Id<"chunks"> | null>>;
};

const CitationHighlightContext =
  createContext<CitationHighlightContextValue | null>(null);

export function CitationHighlightProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [highlightedChunkId, setHighlightedChunkId] =
    useState<Id<"chunks"> | null>(null);

  return (
    <CitationHighlightContext.Provider
      value={{ highlightedChunkId, setHighlightedChunkId }}
    >
      {children}
    </CitationHighlightContext.Provider>
  );
}

export function useCitationHighlight() {
  const context = useContext(CitationHighlightContext);

  if (!context) {
    throw new Error(
      "useCitationHighlight must be used inside CitationHighlightProvider.",
    );
  }

  return context;
}
