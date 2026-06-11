export type FeedCategory =
  | "vendor"
  | "research"
  | "tech-news"
  | "newsletter"
  | "aggregator"
  | "youtube"
  | "enterprise"
  | "sdk"
  | "docs";

export type FeedPriority = "P0" | "P1" | "P2" | "P3" | "P4";

export type ParseStrategy = "rss" | "html-anthropic" | "html-meta";

export type SeedFeedSource = {
  slug: string;
  name: string;
  feedUrl: string;
  siteUrl?: string;
  category: FeedCategory;
  priority: FeedPriority;
  mirrorToRag: boolean;
  parseStrategy?: ParseStrategy;
  notes?: string;
};

// Tiered launch portfolio per the June 2026 AI RSS strategy:
//   P0 = official labs + cloud/platform vendors
//   P1 = SDK release atoms + research preprints
//   P2 = practitioner blogs and newsletters
//   P3 = communities and aggregators
//   P4 = supplemental / lower weight
//
// Authority order for dedupe later:
//   official lab > docs/release notes > repo releases > arXiv > practitioner > community
export const SEED_FEED_SOURCES: SeedFeedSource[] = [
  // ─── P0 · Labs & platforms (canonical announcements) ───────────────
  {
    slug: "openai",
    name: "OpenAI News",
    feedUrl: "https://openai.com/news/rss.xml",
    siteUrl: "https://openai.com/news",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
  },
  {
    slug: "anthropic-news",
    name: "Anthropic Newsroom",
    feedUrl: "https://www.anthropic.com/news",
    siteUrl: "https://www.anthropic.com/news",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
    parseStrategy: "html-anthropic",
    notes:
      "No official RSS endpoint exists; scraping the listing page directly. Re-check periodically.",
  },
  {
    slug: "anthropic-engineering",
    name: "Anthropic Engineering",
    feedUrl: "https://www.anthropic.com/engineering",
    siteUrl: "https://www.anthropic.com/engineering",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
    parseStrategy: "html-anthropic",
    notes:
      "No official RSS endpoint exists; scraping the listing page directly.",
  },
  {
    slug: "google-blog",
    name: "Google Blog (all)",
    feedUrl: "https://blog.google/rss/",
    siteUrl: "https://blog.google",
    category: "vendor",
    priority: "P0",
    mirrorToRag: false,
    notes:
      "Broader than AI alone — tag/filter aggressively. Linked RSS confirmed from the AI section.",
  },
  {
    slug: "google-ai",
    name: "Google AI",
    feedUrl: "https://blog.google/technology/ai/rss/",
    siteUrl: "https://blog.google/technology/ai",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
  },
  {
    slug: "deepmind",
    name: "Google DeepMind",
    feedUrl: "https://deepmind.google/blog/rss.xml",
    siteUrl: "https://deepmind.google/blog",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
  },
  {
    slug: "meta-ai",
    name: "Meta AI",
    feedUrl: "https://ai.meta.com/blog/",
    siteUrl: "https://ai.meta.com/blog",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
    parseStrategy: "html-meta",
    notes: "Meta deprecated their RSS feed; scraping the listing page.",
  },
  {
    slug: "aws-ml",
    name: "AWS Machine Learning Blog",
    feedUrl: "https://aws.amazon.com/blogs/machine-learning/feed/",
    siteUrl: "https://aws.amazon.com/blogs/machine-learning",
    category: "enterprise",
    priority: "P0",
    mirrorToRag: false,
  },
  {
    slug: "nvidia",
    name: "NVIDIA Blog",
    feedUrl: "https://blogs.nvidia.com/feed/",
    siteUrl: "https://blogs.nvidia.com",
    category: "vendor",
    priority: "P0",
    mirrorToRag: false,
  },
  {
    slug: "huggingface-blog",
    name: "Hugging Face Blog",
    feedUrl: "https://huggingface.co/blog/feed.xml",
    siteUrl: "https://huggingface.co/blog",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
    notes: "Mixed official + community posts — tag accordingly.",
  },
  {
    slug: "langchain-blog",
    name: "LangChain Blog",
    feedUrl: "https://blog.langchain.com/rss/",
    siteUrl: "https://blog.langchain.com",
    category: "vendor",
    priority: "P0",
    mirrorToRag: true,
  },

  // ─── P1 · SDK release atoms (implementer truth) ────────────────────
  {
    slug: "sdk-openai-python",
    name: "openai-python releases",
    feedUrl: "https://github.com/openai/openai-python/releases.atom",
    siteUrl: "https://github.com/openai/openai-python/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "sdk-anthropic-python",
    name: "anthropic-sdk-python releases",
    feedUrl: "https://github.com/anthropics/anthropic-sdk-python/releases.atom",
    siteUrl: "https://github.com/anthropics/anthropic-sdk-python/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "sdk-langchain",
    name: "langchain releases",
    feedUrl: "https://github.com/langchain-ai/langchain/releases.atom",
    siteUrl: "https://github.com/langchain-ai/langchain/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
    notes: "Very high volume — needs package-aware filtering downstream.",
  },
  {
    slug: "sdk-langgraph",
    name: "langgraph releases",
    feedUrl: "https://github.com/langchain-ai/langgraph/releases.atom",
    siteUrl: "https://github.com/langchain-ai/langgraph/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "sdk-llamaindex",
    name: "llama_index releases",
    feedUrl: "https://github.com/run-llama/llama_index/releases.atom",
    siteUrl: "https://github.com/run-llama/llama_index/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "sdk-vercel-ai",
    name: "Vercel AI SDK releases",
    feedUrl: "https://github.com/vercel/ai/releases.atom",
    siteUrl: "https://github.com/vercel/ai/releases",
    category: "sdk",
    priority: "P1",
    mirrorToRag: false,
  },

  // ─── P1 · Research / preprints ─────────────────────────────────────
  {
    slug: "arxiv-cs-ai",
    name: "arXiv cs.AI",
    feedUrl: "https://rss.arxiv.org/rss/cs.AI",
    siteUrl: "https://arxiv.org/list/cs.AI/recent",
    category: "research",
    priority: "P1",
    mirrorToRag: false,
    notes: "Daily batch announced 8PM ET. No Fri/Sat batches.",
  },
  {
    slug: "arxiv-cs-lg",
    name: "arXiv cs.LG",
    feedUrl: "https://rss.arxiv.org/rss/cs.LG",
    siteUrl: "https://arxiv.org/list/cs.LG/recent",
    category: "research",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "arxiv-cs-cl",
    name: "arXiv cs.CL",
    feedUrl: "https://rss.arxiv.org/rss/cs.CL",
    siteUrl: "https://arxiv.org/list/cs.CL/recent",
    category: "research",
    priority: "P1",
    mirrorToRag: false,
  },
  {
    slug: "arxiv-stat-ml",
    name: "arXiv stat.ML",
    feedUrl: "https://rss.arxiv.org/rss/stat.ML",
    siteUrl: "https://arxiv.org/list/stat.ML/recent",
    category: "research",
    priority: "P1",
    mirrorToRag: false,
  },

  // ─── P2 · Practitioner blogs / newsletters ─────────────────────────
  {
    slug: "simon-willison",
    name: "Simon Willison's Weblog",
    feedUrl: "https://simonwillison.net/atom/everything/",
    siteUrl: "https://simonwillison.net",
    category: "newsletter",
    priority: "P2",
    mirrorToRag: true,
  },
  {
    slug: "latent-space",
    name: "Latent Space (swyx)",
    feedUrl: "https://www.latent.space/feed",
    siteUrl: "https://www.latent.space",
    category: "newsletter",
    priority: "P2",
    mirrorToRag: true,
  },
  {
    slug: "interconnects",
    name: "Interconnects (Nathan Lambert)",
    feedUrl: "https://www.interconnects.ai/feed",
    siteUrl: "https://www.interconnects.ai",
    category: "newsletter",
    priority: "P2",
    mirrorToRag: true,
  },
  {
    slug: "one-useful-thing",
    name: "One Useful Thing (Ethan Mollick)",
    feedUrl: "https://www.oneusefulthing.org/feed",
    siteUrl: "https://www.oneusefulthing.org",
    category: "newsletter",
    priority: "P2",
    mirrorToRag: true,
  },
  {
    slug: "venturebeat-ai",
    name: "VentureBeat AI",
    feedUrl: "https://venturebeat.com/category/ai/feed/",
    siteUrl: "https://venturebeat.com/category/ai",
    category: "tech-news",
    priority: "P2",
    mirrorToRag: false,
  },
  {
    slug: "marktechpost",
    name: "MarkTechPost",
    feedUrl: "https://www.marktechpost.com/feed/",
    siteUrl: "https://www.marktechpost.com",
    category: "newsletter",
    priority: "P2",
    mirrorToRag: false,
  },

  // ─── P3 · Community / aggregators (low default weight) ─────────────
  {
    slug: "hn-frontpage-100",
    name: "Hacker News front page (100+ points)",
    feedUrl: "https://hnrss.org/frontpage?points=100",
    siteUrl: "https://news.ycombinator.com",
    category: "aggregator",
    priority: "P3",
    mirrorToRag: false,
  },
  {
    slug: "reddit-machinelearning",
    name: "r/MachineLearning",
    feedUrl: "https://www.reddit.com/r/MachineLearning/.rss",
    siteUrl: "https://www.reddit.com/r/MachineLearning",
    category: "aggregator",
    priority: "P3",
    mirrorToRag: false,
    notes: "Reddit rate-limits cloud IPs aggressively. Set a User-Agent.",
  },
  {
    slug: "reddit-localllama",
    name: "r/LocalLLaMA",
    feedUrl: "https://www.reddit.com/r/LocalLLaMA/.rss",
    siteUrl: "https://www.reddit.com/r/LocalLLaMA",
    category: "aggregator",
    priority: "P3",
    mirrorToRag: false,
  },
  {
    slug: "lobsters-ai",
    name: "Lobste.rs AI/vibecoding",
    feedUrl: "https://lobste.rs/t/ai,vibecoding.rss",
    siteUrl: "https://lobste.rs/t/ai",
    category: "aggregator",
    priority: "P3",
    mirrorToRag: false,
  },

  // ─── P4 · Supplemental video ───────────────────────────────────────
  {
    slug: "yt-two-minute-papers",
    name: "Two Minute Papers (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCbfYPyITQ-7l4upoX8nvctg",
    siteUrl: "https://www.youtube.com/@TwoMinutePapers",
    category: "youtube",
    priority: "P4",
    mirrorToRag: false,
  },
  {
    slug: "yt-ai-explained",
    name: "AI Explained (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCNJ1Ymd5yFuUPtn21xtRbbw",
    siteUrl: "https://www.youtube.com/@aiexplained-official",
    category: "youtube",
    priority: "P4",
    mirrorToRag: false,
  },
  {
    slug: "yt-yannic-kilcher",
    name: "Yannic Kilcher (YT)",
    feedUrl:
      "https://www.youtube.com/feeds/videos.xml?channel_id=UCZHmQk67mSJgfCCTn7xBfew",
    siteUrl: "https://www.youtube.com/@YannicKilcher",
    category: "youtube",
    priority: "P4",
    mirrorToRag: false,
  },
];
