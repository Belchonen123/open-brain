import { describe, expect, it } from "vitest";

import { buildNormKey, canonicalizeLink, parseFeed } from "@/convex/feedParser";

describe("canonicalizeLink", () => {
  it("strips tracking parameters and fragments, lowercases the host", () => {
    expect(
      canonicalizeLink("https://Example.COM/post?utm_source=x&id=7&fbclid=abc#top"),
    ).toBe("https://example.com/post?id=7");
  });

  it("returns the trimmed input when it is not a URL", () => {
    expect(canonicalizeLink("  not a url ")).toBe("not a url");
  });
});

describe("buildNormKey", () => {
  it("gives the same key to one story linked two ways", () => {
    const a = buildNormKey("Title A", "https://example.com/news/launch/?utm_medium=rss");
    const b = buildNormKey("Different title", "https://EXAMPLE.com/news/launch");
    expect(a).toBe("example.com/news/launch");
    expect(b).toBe(a);
  });

  it("falls back to the title for aggregator links", () => {
    expect(buildNormKey("Show HN: A  Thing!", "https://news.ycombinator.com/item?id=1")).toBe(
      "show hn a thing",
    );
  });
});

describe("parseFeed", () => {
  it("reads items from an RSS 2.0 feed", () => {
    const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>
      <item><title><![CDATA[First &amp; best]]></title><link>https://example.com/a</link>
      <guid>g-1</guid><pubDate>Mon, 01 Jun 2026 12:00:00 GMT</pubDate>
      <description>Summary one</description></item>
      <item><title>Second</title><link>https://example.com/b</link>
      <pubDate>Tue, 02 Jun 2026 12:00:00 GMT</pubDate></item>
    </channel></rss>`;
    const items = parseFeed(xml, "https://example.com/feed");
    expect(items).toHaveLength(2);
    expect(items[0].link).toBe("https://example.com/a");
    expect(items[0].guid).toBe("g-1");
    expect(items[0].publishedAt).toBe(Date.parse("2026-06-01T12:00:00Z"));
    expect(items[1].title).toBe("Second");
  });

  it("reads entries from an Atom feed", () => {
    const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
      <entry><title>Release v1.2</title><id>tag:example.com,2026:1</id>
      <link rel="alternate" href="https://example.com/releases/v1.2"/>
      <updated>2026-06-03T08:00:00Z</updated></entry></feed>`;
    const items = parseFeed(xml, "https://example.com/atom");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Release v1.2");
    expect(items[0].link).toBe("https://example.com/releases/v1.2");
  });

  it("returns nothing for a page that is not a feed", () => {
    expect(parseFeed("<html><body>Not found</body></html>", "https://example.com")).toEqual([]);
  });
});
