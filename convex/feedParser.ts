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
