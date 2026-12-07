import { describe, expect, it } from "vitest";

import {
  buildContextBlock,
  parseCitations,
  type RetrievedChunk,
} from "@/lib/chat/citations";

function chunk(id: string, title: string, text: string): RetrievedChunk {
  return {
    chunkId: id as RetrievedChunk["chunkId"],
    documentId: `doc-${id}` as RetrievedChunk["documentId"],
    documentTitle: title,
    text,
    ordinal: 0,
    vectorScore: 0.5,
    bm25Score: 0.5,
    fusedScore: 0.03,
    rank: 1,
    queryText: "q",
    audienceLevel: "general",
  };
}

const chunks = [chunk("c1", "Pipeline", " First. "), chunk("c2", "CRM", "Second.")];

describe("buildContextBlock", () => {
  it("numbers chunks from 1 so the model can cite them", () => {
    expect(buildContextBlock(chunks)).toBe(
      "Context:\n[1] Pipeline\nFirst.\n\n[2] CRM\nSecond.",
    );
  });

  it("says so when nothing was retrieved", () => {
    expect(buildContextBlock([])).toContain("No relevant context chunks");
  });
});

describe("parseCitations", () => {
  it("maps cited numbers to chunk ids, once each", () => {
    expect(parseCitations("A [1] and B [2], again [1].", chunks)).toEqual([
      { chunkId: "c1", ordinalInResponse: 1 },
      { chunkId: "c2", ordinalInResponse: 2 },
    ]);
  });

  it("ignores numbers that match no retrieved chunk", () => {
    expect(parseCitations("See [7] and [0].", chunks)).toEqual([]);
  });
});
