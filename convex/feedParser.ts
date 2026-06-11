// Minimal RSS 2.0 / Atom parser. Regex-based on purpose so we don't pull a
// dep into the Convex bundle. Handles the >95% case for the seed sources;
// pathological feeds (CDATA-inside-CDATA, weird namespaces) may slip through.

export type ParsedFeedItem = {
  guid: string;
  title: string;
  link: string;
  summary?: string;
  contentSnippet?: string;
  author?: string;
  publishedAt: number;
};

// Authority weight per the strategy doc: P0 wins over P1 wins over ...
export const PRIORITY_RANK: Record<string, number> = {
  P0: 5,
  P1: 4,
  P2: 3,
  P3: 2,
  P4: 1,
};

const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "ref_source",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
];

// Strip tracking params, lowercase host, drop fragment.
export function canonicalizeLink(link: string): string {
  try {
    const url = new URL(link);
    for (const param of TRACKING_PARAMS) url.searchParams.delete(param);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    return url.toString();
  } catch {
    return link.trim();
  }
}

// Build a fuzzy key for "same story" detection across sources. Prefers the
// canonical link if recognisable, otherwise falls back to a normalised title.
export function buildNormKey(title: string, link: string): string {
  const url = canonicalizeLink(link);
  try {
    const parsed = new URL(url);
    if (parsed.hostname && parsed.hostname !== "news.ycombinator.com") {
      const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
      if (path.length > 4) return `${parsed.hostname}${path}`;
    }
  } catch {
    /* ignore */
  }
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 160);
}

export function parseFeed(xml: string, fallbackUrl: string): ParsedFeedItem[] {
  const stripped = xml.replace(/<!--[\s\S]*?-->/g, "");
  const isAtom = /<feed[\s>]/i.test(stripped) && /xmlns="http:\/\/www\.w3\.org\/2005\/Atom"/i.test(stripped);

  const items: ParsedFeedItem[] = [];
  const itemRegex = isAtom
    ? /<entry\b[\s\S]*?<\/entry>/gi
    : /<item\b[\s\S]*?<\/item>/gi;

  for (const block of stripped.match(itemRegex) ?? []) {
    const title = stripTags(decode(pick(block, "title") ?? ""));
    const linkRaw = isAtom
      ? (pickAttr(block, "link", "href") ?? pick(block, "link"))
      : pick(block, "link");
    const link = ((linkRaw ?? "") || fallbackUrl).trim();
    const guidRaw =
      pick(block, "guid") ??
      pick(block, "id") ??
      link ??
      title ??
      "";
    const guid = (guidRaw || `${title}|${link}`).trim();

    const summary = stripTags(
      decode(
        pick(block, "summary") ??
          pick(block, "description") ??
          pick(block, "content:encoded") ??
          pick(block, "content") ??
          "",
      ),
    );
    const author = stripTags(decode(pick(block, "author") ?? pick(block, "dc:creator") ?? ""));
    const published =
      pick(block, "pubDate") ??
      pick(block, "published") ??
      pick(block, "updated") ??
      pick(block, "dc:date");

    const publishedAt = published ? toEpoch(published) : Date.now();

    if (!title && !link) continue;

    items.push({
      guid,
      title: (title || "Untitled").slice(0, 500),
      link,
      summary: summary ? summary.slice(0, 4000) : undefined,
      contentSnippet: summary ? truncate(summary, 280) : undefined,
      author: author ? author.slice(0, 200) : undefined,
      publishedAt,
    });
  }

  return items;
}

function pick(block: string, tag: string): string | undefined {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`<${escaped}\\b[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i"));
  return match ? match[1].trim() : undefined;
}

function pickAttr(block: string, tag: string, attr: string): string | undefined {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedAttr = attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(
    new RegExp(`<${escapedTag}\\b[^>]*\\b${escapedAttr}="([^"]+)"`, "i"),
  );
  return match ? match[1].trim() : undefined;
}

function stripTags(input: string): string {
  if (!input) return "";
  const noCdata = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const noTags = noCdata.replace(/<[^>]+>/g, " ");
  // Decode any entities that survived the first pass (some feeds double-escape).
  const decoded = decode(noTags);
  // Strip again in case decoding revealed more tags (Reddit/Substack do this).
  const noTags2 = decoded.replace(/<[^>]+>/g, " ");
  return noTags2.replace(/\s+/g, " ").trim();
}

function decode(input: string): string {
  if (!input) return "";
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCharCode(parseInt(code, 16)),
    );
}

function truncate(input: string, max: number) {
  if (input.length <= max) return input;
  return `${input.slice(0, max - 1).trimEnd()}…`;
}

function toEpoch(value: string): number {
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed) ? parsed : Date.now();
}

// ── HTML fallback parsers ─────────────────────────────────────────────────
// These scrape the rendered listing page for sources that don't expose RSS.
// Heuristic, narrow, and explicit per source — small breakage radius.

export function parseAnthropicHtml(
  html: string,
  baseUrl: string,
): ParsedFeedItem[] {
  const stripped = html.replace(/<!--[\s\S]*?-->/g, "");
  const linkRegex =
    /<a[^>]*href="(\/news\/[^"#?]+|\/engineering\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen = new Set<string>();
  const items: ParsedFeedItem[] = [];

  for (const match of stripped.matchAll(linkRegex)) {
    const path = match[1];
    if (seen.has(path)) continue;
    seen.add(path);
    const inner = match[2];
    const title = stripTagsForHtml(decode(inner));
    if (!title || title.length < 6) continue;
    const link = new URL(path, baseUrl).toString();
    items.push({
      guid: link,
      title: title.slice(0, 300),
      link,
      publishedAt: Date.now(),
    });
    if (items.length >= 30) break;
  }
  return items;
}

export function parseMetaAiHtml(
  html: string,
  baseUrl: string,
): ParsedFeedItem[] {
  const stripped = html.replace(/<!--[\s\S]*?-->/g, "");
  const linkRegex =
    /<a[^>]*href="(\/blog\/[a-z0-9][^"#?]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen = new Set<string>();
  const items: ParsedFeedItem[] = [];

  for (const match of stripped.matchAll(linkRegex)) {
    const path = match[1];
    if (seen.has(path)) continue;
    seen.add(path);
    const inner = match[2];
    const title = stripTagsForHtml(decode(inner));
    if (!title || title.length < 6) continue;
    const link = new URL(path, baseUrl).toString();
    items.push({
      guid: link,
      title: title.slice(0, 300),
      link,
      publishedAt: Date.now(),
    });
    if (items.length >= 30) break;
  }
  return items;
}

function stripTagsForHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
