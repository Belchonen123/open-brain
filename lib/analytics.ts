"use client";

type Trackable = Record<string, string | number | boolean | null | undefined>;

type PostHogClient = {
  init: (key: string, options: Record<string, unknown>) => void;
  capture: (event: string, properties?: Trackable) => void;
};

let posthogInstance: PostHogClient | null = null;
let initPromise: Promise<PostHogClient | null> | null = null;

function isEnabled() {
  return (
    typeof window !== "undefined" &&
    Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY)
  );
}

async function ensurePostHog(): Promise<PostHogClient | null> {
  if (!isEnabled()) return null;
  if (posthogInstance) return posthogInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const moduleName = "posthog-js";
      const mod = (await import(/* @vite-ignore */ moduleName)) as {
        default: PostHogClient;
      };
      const client = mod.default;
      const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY!;
      const apiHost =
        process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
      client.init(apiKey, {
        api_host: apiHost,
        capture_pageview: true,
        autocapture: false,
        disable_session_recording: true,
        persistence: "localStorage",
      });
      posthogInstance = client;
      return client;
    } catch (error) {
      console.warn("analytics: failed to init posthog", error);
      return null;
    }
  })();

  return initPromise;
}

export function initAnalytics() {
  void ensurePostHog();
}

export function trackEvent(event: string, properties?: Trackable) {
  if (!isEnabled()) return;
  void ensurePostHog().then((client) => {
    client?.capture(event, properties);
  });
}
