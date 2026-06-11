export type PortfolioApp = {
  name: string;
  href: string;
  tag?: string;
};

export type PortfolioGroup = {
  stack: "Supabase" | "No DB" | "Convex";
  description: string;
  apps: PortfolioApp[];
};

export const PORTFOLIO_GROUPS: PortfolioGroup[] = [
  {
    stack: "Supabase",
    description: "Postgres-backed apps with real-time auth and storage.",
    apps: [
      {
        name: "Book Generator",
        href: "https://book-generator-n3hb.vercel.app",
        tag: "MIH",
      },
    ],
  },
  {
    stack: "No DB",
    description: "Single-purpose tools that ship without a persistence layer.",
    apps: [
      {
        name: "Simple Text-to-Speech",
        href: "https://simple-text-to-speach.vercel.app/",
      },
      {
        name: "Text-to-Speech (Fancy)",
        href: "https://text-to-speach-fancy.vercel.app/",
      },
      {
        name: "Screen Recorder",
        href: "https://screen-recorder-wine-eight.vercel.app",
      },
      {
        name: "MDHHS Time & Task",
        href: "https://mdhhs-time-and-task.vercel.app",
      },
      {
        name: "Build Me a Game",
        href: "https://build-me-a-game.vercel.app/",
      },
      {
        name: "File Converter",
        href: "https://file-converter-theta-lake.vercel.app",
      },
      {
        name: "Python ↔ TypeScript Learning",
        href: "https://python-typescript-learning-app.vercel.app/",
      },
      {
        name: "Nutrition Analyzer",
        href: "https://nutrition-analyzer-tau.vercel.app/",
      },
      {
        name: "Rebbe",
        href: "https://rebbe.vercel.app/",
      },
      {
        name: "Concrete Quote App",
        href: "https://concrete-quote-app.vercel.app",
      },
    ],
  },
  {
    stack: "Convex",
    description: "Stateful apps with real-time queries and server actions.",
    apps: [
      {
        name: "Transcribe Audio MVP",
        href: "https://transcribe-audio-transcribe-mvp.vercel.app/",
      },
      {
        name: "AI Virtual Workers Platform",
        href: "https://ai-virtual-workers-platform.vercel.app",
      },
      {
        name: "ChapterAI",
        href: "https://chapterai-psi.vercel.app",
      },
      {
        name: "Drip Funnel Mastery",
        href: "https://drip-funnel-mastery.vercel.app/",
      },
      {
        name: "Vault Training",
        href: "https://vault-training.vercel.app",
      },
      {
        name: "Teletherapy",
        href: "https://xenodochial-curran-05c215.vercel.app/",
        tag: "teletherapy",
      },
      {
        name: "Bubble Chambers",
        href: "https://bubble-chambers.vercel.app",
      },
      {
        name: "BuildABook",
        href: "https://buildabook.org/",
        tag: "kids books",
      },
      {
        name: "Upwork Clone",
        href: "https://upwork-clone-pearl.vercel.app/",
      },
      {
        name: "Filed",
        href: "https://filed-seven.vercel.app",
      },
    ],
  },
];
