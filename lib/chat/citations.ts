import type { Id } from "@/convex/_generated/dataModel";

export type RetrievedChunk = {
  chunkId: Id<"chunks">;
  documentId: Id<"documents">;
  documentTitle: string;
  text: string;
  ordinal: number;
  vectorScore: number;
  bm25Score: number;
  fusedScore: number;
  rank: number;
  queryText: string;
  audienceLevel: "basic" | "technical" | "general";
};

export function buildContextBlock(retrievedChunks: RetrievedChunk[]) {
  if (retrievedChunks.length === 0) {
    return "Context:\nNo relevant context chunks were retrieved.";
  }

  const context = retrievedChunks
    .map(
      (chunk, index) =>
        `[${index + 1}] ${chunk.documentTitle}\n${chunk.text.trim()}`,
    )
    .join("\n\n");

  return `Context:\n${context}`;
}

export function parseCitations(responseText: string, retrievedChunks: RetrievedChunk[]) {
  const citations = new Map<number, Id<"chunks">>();
  const citationPattern = /\[(\d+)\]/g;
  let match: RegExpExecArray | null;

  while ((match = citationPattern.exec(responseText)) !== null) {
    const citationNumber = Number(match[1]);
    const chunk = retrievedChunks[citationNumber - 1];

    if (chunk) {
      citations.set(citationNumber, chunk.chunkId);
    }
  }

  return Array.from(citations.entries()).map(
    ([ordinalInResponse, chunkId]) => ({
      chunkId,
      ordinalInResponse,
    }),
  );
}

