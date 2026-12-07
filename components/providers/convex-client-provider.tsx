"use client";

import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { type ReactNode, useMemo } from "react";

const BUILD_PLACEHOLDER_URL = "https://build-placeholder.convex.cloud";

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const convex = useMemo(() => {
    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

    if (!convexUrl) {
      // In the browser a missing address is a real misconfiguration: fail
      // loudly so the error screen shows instead of a silently dead app.
      if (typeof window !== "undefined") {
        throw new Error("NEXT_PUBLIC_CONVEX_URL is not configured.");
      }
      // While the pages are being built there is no browser and nothing is
      // fetched, so a stand-in address lets the build finish (pull-request
      // previews are built without the project's settings).
      return new ConvexReactClient(BUILD_PLACEHOLDER_URL);
    }

    return new ConvexReactClient(convexUrl);
  }, []);

  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      {children}
    </ConvexProviderWithClerk>
  );
}
