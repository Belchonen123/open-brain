"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { type ActionCtx, internalAction } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

const CHUNK_SIZE = 3200;
const CHUNK_OVERLAP = 400;
const EMBEDDING_BATCH_SIZE = 16;
const OPENAI_EMBEDDING_URL = "https://api.openai.com/v1/embeddings";
const OPENAI_EMBEDDING_MODEL = "text-embedding-3-large";

type ParsedChunk = {
  text: string;
  ordinal: number;
};

type ChunkWithEmbedding = ParsedChunk & {
  tokenCount: number;
  embedding: number[];
};

type DocumentRow = {
  _id: Id<"documents">;
  title: string;
  sourceType: "seed" | "upload";
  storageId?: Id<"_storage">;
};

type OpenAIEmbeddingResponse = {
  data: Array<{
    embedding: number[];
  }>;
};

export const processDocument = internalAction({
  args: {
    documentId: v.id("documents"),
    inlineText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    try {
      await ctx.runMutation(internal.ingestHelpers._patchProcessing, {
        documentId: args.documentId,
      });

      const document = await ctx.runQuery(internal.ingestHelpers._getDocument, {
        documentId: args.documentId,
      });

      if (!document) {
        throw new Error("Document not found.");
      }

      const { text, mimeType } = await loadDocumentText(ctx, document, args.inlineText);
      const chunks = splitIntoChunks(text);
      const embeddedChunks = await embedChunks(chunks);
      const tokenCount = embeddedChunks.reduce(
        (sum, chunk) => sum + chunk.tokenCount,
        0,
      );

      await ctx.runMutation(internal.ingestHelpers._insertChunks, {
        documentId: args.documentId,
        chunks: embeddedChunks,
      });

      await ctx.runMutation(internal.ingestHelpers._patchReady, {
        documentId: args.documentId,
        chunkCount: embeddedChunks.length,
        tokenCount,
      });

      return {
        chunkCount: embeddedChunks.length,
        mimeType,
        tokenCount,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Document ingestion failed.";

      await ctx.runMutation(internal.ingestHelpers._patchError, {
        documentId: args.documentId,
        errorMessage,
      });

      throw error;
    }
  },
});

async function loadDocumentText(
  ctx: ActionCtx,
  document: DocumentRow,
  inlineText?: string,
) {
  if (document.sourceType === "seed") {
    if (!inlineText) {
      throw new Error("Seed document ingestion requires inlineText.");
    }

    return {
      text: inlineText,
      mimeType: "text/plain",
    };
  }

  if (!document.storageId) {
    throw new Error("Uploaded document is missing a storageId.");
  }

  const blob = await ctx.storage.get(document.storageId);

  if (!blob) {
    throw new Error("Uploaded file was not found in storage.");
  }

  const arrayBuffer = await blob.arrayBuffer();
  const mimeType = detectMimeType(blob.type, document.title);

  return {
    text: await parseDocument(arrayBuffer, mimeType),
    mimeType,
  };
}

function detectMimeType(contentType: string | undefined, fileName: string) {
  if (contentType) {
    return contentType;
  }

  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith(".pdf")) {
    return "application/pdf";
  }

  if (lowerName.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }

  if (lowerName.endsWith(".md")) {
    return "text/markdown";
  }

  return "text/plain";
}

async function parseDocument(arrayBuffer: ArrayBuffer, mimeType: string) {
  if (mimeType.includes("pdf")) {
    return await parsePdf(arrayBuffer);
  }

  if (
    mimeType.includes("wordprocessingml.document") ||
    mimeType.includes("docx")
  ) {
    return await parseDocx(arrayBuffer);
  }

  return new TextDecoder("utf-8").decode(arrayBuffer);
}

async function parsePdf(arrayBuffer: ArrayBuffer) {
  await ensurePdfNodePolyfills();
  await ensurePdfWorkerHandler();

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();

    if (pageText) {
      pages.push(pageText);
    }
  }

  return pages.join("\n\n");
}

async function ensurePdfWorkerHandler() {
  const globals = globalThis as Record<string, unknown> & {
    pdfjsWorker?: unknown;
  };

  if (globals.pdfjsWorker) {
    return;
  }

  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  globals.pdfjsWorker = {
    WorkerMessageHandler: worker.WorkerMessageHandler,
  };
}

async function ensurePdfNodePolyfills() {
  const globals = globalThis as Record<string, unknown> & {
    DOMMatrix?: unknown;
    ImageData?: unknown;
    Path2D?: unknown;
  };

  if (!globals.DOMMatrix) {
    globals.DOMMatrix = class DOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;

      constructor(init?: string | number[]) {
        if (Array.isArray(init) && init.length >= 6) {
          [this.a, this.b, this.c, this.d, this.e, this.f] = init;
        }
      }

      multiply() {
        return this;
      }

      translate() {
        return this;
      }

      scale() {
        return this;
      }

      rotate() {
        return this;
      }

      inverse() {
        return this;
      }

      transformPoint(point: { x?: number; y?: number }) {
        return {
          x: point.x ?? 0,
          y: point.y ?? 0,
        };
      }
    };
  }

  if (!globals.ImageData) {
    globals.ImageData = class ImageData {
      data: Uint8ClampedArray;
      width: number;
      height: number;

      constructor(dataOrWidth: Uint8ClampedArray | number, width: number, height?: number) {
        if (typeof dataOrWidth === "number") {
          this.width = dataOrWidth;
          this.height = width;
          this.data = new Uint8ClampedArray(this.width * this.height * 4);
        } else {
          this.data = dataOrWidth;
          this.width = width;
          this.height = height ?? 0;
        }
      }
    };
  }

  if (!globals.Path2D) {
    globals.Path2D = class Path2D {};
  }
}

async function parseDocx(arrayBuffer: ArrayBuffer) {
  const mammoth = await import("mammoth");
  const extractRawText = mammoth.extractRawText ?? mammoth.default.extractRawText;
  const result = await extractRawText({
    buffer: Buffer.from(arrayBuffer),
  });

  return result.value;
}

function splitIntoChunks(text: string): ParsedChunk[] {
  const normalizedText = text.replace(/\r\n/g, "\n").trim();

  if (!normalizedText) {
    return [];
  }

  const rawChunks = splitRecursive(normalizedText);
  const chunks: string[] = [];

  for (const rawChunk of rawChunks) {
    const textWithOverlap =
      chunks.length > 0
        ? `${chunks[chunks.length - 1].slice(-CHUNK_OVERLAP)}${rawChunk}`
        : rawChunk;

    chunks.push(textWithOverlap.trim());
  }

  return chunks
    .filter((chunk) => chunk.length > 0)
    .map((chunk, ordinal) => ({
      text: chunk,
      ordinal,
    }));
}

function splitRecursive(text: string): string[] {
  if (text.length <= CHUNK_SIZE) {
    return [text];
  }

  const separator = chooseSeparator(text);

  if (!separator) {
    const chunks: string[] = [];

    for (let start = 0; start < text.length; start += CHUNK_SIZE) {
      chunks.push(text.slice(start, start + CHUNK_SIZE));
    }

    return chunks;
  }

  const parts = text.split(separator);
  const chunks: string[] = [];
  let current = "";

  for (const part of parts) {
    const next = current ? `${current}${separator}${part}` : part;

    if (next.length > CHUNK_SIZE) {
      if (current) {
        chunks.push(...splitRecursive(current));
      }
      current = part;
    } else {
      current = next;
    }
  }

  if (current) {
    chunks.push(...splitRecursive(current));
  }

  return chunks;
}

function chooseSeparator(text: string) {
  for (const separator of ["\n\n", "\n", ". ", ", "]) {
    if (text.includes(separator)) {
      return separator;
    }
  }

  return "";
}

async function embedChunks(chunks: ParsedChunk[]): Promise<ChunkWithEmbedding[]> {
  if (chunks.length === 0) {
    return [];
  }

  const apiKey = getOpenAIKey();

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const embeddedChunks: ChunkWithEmbedding[] = [];

  for (let start = 0; start < chunks.length; start += EMBEDDING_BATCH_SIZE) {
    const batch = chunks.slice(start, start + EMBEDDING_BATCH_SIZE);
    const response = await fetch(OPENAI_EMBEDDING_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_EMBEDDING_MODEL,
        input: batch.map((chunk) => chunk.text),
        dimensions: 1024,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `OpenAI embedding request failed with status ${response.status}: ${body.slice(0, 500)}`,
      );
    }

    const json = (await response.json()) as OpenAIEmbeddingResponse;

    if (json.data.length !== batch.length) {
      throw new Error("OpenAI returned an unexpected embedding count.");
    }

    for (let index = 0; index < batch.length; index += 1) {
      embeddedChunks.push({
        ...batch[index],
        tokenCount: estimateTokenCount(batch[index].text),
        embedding: json.data[index].embedding,
      });
    }
  }

  return embeddedChunks;
}

function estimateTokenCount(text: string) {
  return Math.ceil(text.length / 4);
}

function getOpenAIKey() {
  return process.env.OPENAI_API_KEY ?? process.env.openai;
}
