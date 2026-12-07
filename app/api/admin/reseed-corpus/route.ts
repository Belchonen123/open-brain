import crypto from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { auth } from "@clerk/nextjs/server";
import { fetchMutation } from "convex/nextjs";

import { api } from "@/convex/_generated/api";
import { isCurrentUserAdmin } from "@/lib/admin";

export const runtime = "nodejs";

const CORPUS_DIR = path.join(process.cwd(), "corpus");
const AUDIENCE_VALUES = new Set(["basic", "technical", "general"] as const);

type ReseedResult = {
  file: string;
  title: string;
  status: "inserted" | "replaced" | "unchanged" | "skipped" | "error";
  reason?: string;
};

export async function POST() {
  const { userId, getToken } = await auth();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(await isCurrentUserAdmin())) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const token = await getToken({ template: "convex" });
  if (!token) {
    return Response.json({ error: "no_convex_token" }, { status: 401 });
  }

  let entries: string[] = [];
  try {
    entries = (await readdir(CORPUS_DIR)).filter((file) =>
      file.toLowerCase().endsWith(".md"),
    );
  } catch {
    return Response.json(
      { error: "corpus_dir_missing", path: CORPUS_DIR },
      { status: 400 },
    );
  }

  const results: ReseedResult[] = [];

  for (const file of entries) {
    if (file.toLowerCase() === "readme.md") continue;
    try {
      const raw = await readFile(path.join(CORPUS_DIR, file), "utf8");
      const parsed = parseMarkdown(raw, file);
      const contentHash = crypto
        .createHash("sha256")
        .update(parsed.body)
        .digest("hex");

      const result = await fetchMutation(
        api.corpus.ingestCorpusFile,
        {
          title: parsed.title,
          tags: parsed.tags,
          audienceLevel: parsed.audienceLevel,
          contentHash,
          text: parsed.body,
        },
        { token },
      );

      results.push({
        file,
        title: parsed.title,
        status: result.skipped ? "unchanged" : result.reason,
      });
    } catch (error) {
      results.push({
        file,
        title: file,
        status: "error",
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return Response.json({
    ok: true,
    inserted: results.filter((r) => r.status === "inserted").length,
    replaced: results.filter((r) => r.status === "replaced").length,
    unchanged: results.filter((r) => r.status === "unchanged").length,
    errors: results.filter((r) => r.status === "error").length,
    results,
  });
}

function parseMarkdown(raw: string, file: string) {
  let body = raw.replace(/^﻿/, "");
  let frontmatter: Record<string, unknown> = {};

  const fmMatch = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fmMatch) {
    body = body.slice(fmMatch[0].length);
    frontmatter = parseSimpleYaml(fmMatch[1]);
  }

  const headingMatch = body.match(/^\s*#\s+(.+?)\s*$/m);
  const title =
    typeof frontmatter.title === "string"
      ? frontmatter.title
      : headingMatch
      ? headingMatch[1].trim()
      : path.basename(file, path.extname(file));

  const tags = Array.isArray(frontmatter.tags)
    ? (frontmatter.tags as unknown[]).filter(
        (tag): tag is string => typeof tag === "string" && tag.trim().length > 0,
      )
    : ["corpus"];

  const audienceRaw =
    typeof frontmatter.audienceLevel === "string"
      ? frontmatter.audienceLevel
      : "basic";
  const audienceLevel = (
    AUDIENCE_VALUES.has(audienceRaw as never) ? audienceRaw : "basic"
  ) as "basic" | "technical" | "general";

  return { title, tags, audienceLevel, body: body.trim() };
}

function parseSimpleYaml(input: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const line of input.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colon = trimmed.indexOf(":");
    if (colon < 0) continue;
    const key = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      out[key] = value
        .slice(1, -1)
        .split(",")
        .map((part) => part.trim().replace(/^['"]|['"]$/g, ""))
        .filter(Boolean);
    } else {
      out[key] = value.replace(/^['"]|['"]$/g, "");
    }
  }
  return out;
}
