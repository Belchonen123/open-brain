export type FeedCategory =
  | "vendor"
  | "research"
  | "tech-news"
  | "newsletter"
  | "aggregator"
  | "youtube"
  | "enterprise";

export type SeedFeedSource = {
  slug: string;
  name: string;
  feedUrl: string;
  siteUrl?: string;
  category: FeedCategory;
  mirrorToRag: boolean;
  notes?: string;
};

// Stage 1 MVP per the AI News RSS directory (June 2026).
// Full-text official feeds prioritized. Excerpt-only and community-scraped
// feeds intentionally deferred to Stage 2.
export const SEED_FEED_SOURCES: SeedFeedSource[] = [
  {
    slug: "openai",
    name: "OpenAI News",
    feedUrl: "https://openai.com/news/rss.xml",
    siteUrl: "https://openai.com/news",
    category: "vendor",
    mirrorToRag: true,
  },
  {
    slug: "google-deepmind",
    name: "Google DeepMind",
    feedUrl: "https://deepmind.google/blog/rss.xml",
    siteUrl: "https://deepmind.google/blog",
    category: "vendor",
    mirrorToRag: true,
  },
  {
    slug: "google-ai",
    name: "Google AI",
    feedUrl: "https://blog.google/technology/ai/rss/",
    siteUrl: "https://blog.google/technology/ai",
    category: "vendor",
    mirrorToRag: true,
  },
  {
    slug: "meta-ai",
    name: "Meta AI",
    feedUrl: "https://ai.meta.com/blog/rss/",
    siteUrl: "https://ai.meta.com/blog",
    category: "vendor",
    mirrorToRag: true,
  },
  {
    slug: "nvidia",
    name: "NVIDIA Blog",
    feedUrl: "https://blogs.nvidia.com/feed/",
    siteUrl: "https://blogs.nvidia.com",
    category: "vendor",
    mirrorToRag: false,
  },
  {
    slug: "aws-ml",
    name: "AWS Machine Learning",
    feedUrl: "https://aws.amazon.com/blogs/machinelearning/feed/",
    siteUrl: "https://aws.amazon.com/blogs/machinelearning",
    category: "vendor",
    mirrorToRag: false,
  },
  {
    slug: "huggingface-blog",
    name: "Hugging Face Blog",
    feedUrl: "https://huggingface.co/blog/feed.xml",
    siteUrl: "https://huggingface.co/blog",
    category: "research",
    mirrorToRag: true,
  },
  {
    slug: "arxiv-cs-ai",
    name: "arXiv cs.AI",
    feedUrl: "https://rss.arxiv.org/rss/cs.AI",
    siteUrl: "https://arxiv.org/list/cs.AI/recent",
    category: "research",
    mirrorToRag: false,
    notes: "Daily batch announced 8PM ET; no Fri/Sat batches.",
  },
  {
    slug: "arxiv-cs-lg",
    name: "arXiv cs.LG",
    feedUrl: "https://rss.arxiv.org/rss/cs.LG",
    siteUrl: "https://arxiv.org/list/cs.LG/recent",
    category: "research",
    mirrorToRag: false,
  },
  {
    slug: "arxiv-cs-cl",
    name: "arXiv cs.CL",
    feedUrl: "https://rss.arxiv.org/rss/cs.CL",
    siteUrl: "https://arxiv.org/list/cs.CL/recent",
    category: "research",
    mirrorToRag: false,
  },
  {
    slug: "venturebeat-ai",
    name: "VentureBeat AI",
    feedUrl: "https://venturebeat.com/category/ai/feed/",
    siteUrl: "https://venturebeat.com/category/ai",
    category: "enterprise",
    mirrorToRag: true,
  },
  {
    slug: "marktechpost",
    name: "MarkTechPost",
    feedUrl: "https://www.marktechpost.com/feed/",
    siteUrl: "https://www.marktechpost.com",
    category: "newsletter",
    mirrorToRag: false,
  },
  {
    slug: "hn-frontpage-100",
    name: "Hacker News front page (100+ points)",
    feedUrl: "https://hnrss.org/frontpage?points=100",
    siteUrl: "https://news.ycombinator.com",
    category: "aggregator",
    mirrorToRag: false,
  },
  {
    slug: "reddit-machinelearning",
    name: "r/MachineLearning",
    feedUrl: "https://www.reddit.com/r/MachineLearning/.rss",
    siteUrl: "https://www.reddit.com/r/MachineLearning",
    category: "aggregator",
    mirrorToRag: false,
    notes: "Reddit aggressively rate-limits cloud IPs; set User-Agent.",
  },
  {
    slug: "reddit-localllama",
    name: "r/LocalLLaMA",
    feedUrl: "https://www.reddit.com/r/LocalLLaMA/.rss",
    siteUrl: "https://www.reddit.com/r/LocalLLaMA",
    category: "aggregator",
    mirrorToRag: false,
  },
  {
    slug: "lobsters-ai",
    name: "Lobste.rs AI/vibecoding",
    feedUrl: "https://lobste.rs/t/ai,vibecoding.rss",
    siteUrl: "https://lobste.rs/t/ai",
    category: "aggregator",
    mirrorToRag: false,
  },
  {
    slug: "yt-two-minute-papers",
    name: "Two Minute Papers (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCbfYPyITQ-7l4upoX8nvctg",
    siteUrl: "https://www.youtube.com/@TwoMinutePapers",
    category: "youtube",
    mirrorToRag: false,
  },
  {
    slug: "yt-ai-explained",
    name: "AI Explained (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCNJ1Ymd5yFuUPtn21xtRbbw",
    siteUrl: "https://www.youtube.com/@aiexplained-official",
    category: "youtube",
    mirrorToRag: false,
  },
  {
    slug: "yt-yannic-kilcher",
    name: "Yannic Kilcher (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCZHmQk67mSJgfCCTn7xBfew",
    siteUrl: "https://www.youtube.com/@YannicKilcher",
    category: "youtube",
    mirrorToRag: false,
  },
  {
    slug: "latent-space",
    name: "Latent Space (swyx)",
    feedUrl: "https://www.latent.space/feed",
    siteUrl: "https://www.latent.space",
    category: "newsletter",
    mirrorToRag: true,
  },
  {
    slug: "interconnects",
    name: "Interconnects (Nathan Lambert)",
    feedUrl: "https://www.interconnects.ai/feed",
    siteUrl: "https://www.interconnects.ai",
    category: "newsletter",
    mirrorToRag: true,
  },
  {
    slug: "one-useful-thing",
    name: "One Useful Thing (Ethan Mollick)",
    feedUrl: "https://www.oneusefulthing.org/feed",
    siteUrl: "https://www.oneusefulthing.org",
    category: "newsletter",
    mirrorToRag: true,
  },
  {
    slug: "simon-willison",
    name: "Simon Willison's Weblog",
    feedUrl: "https://simonwillison.net/atom/everything/",
    siteUrl: "https://simonwillison.net",
    category: "newsletter",
    mirrorToRag: false,
  },
];
