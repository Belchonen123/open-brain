import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AnalyticsProvider } from "@/components/providers/analytics-provider";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { Footer } from "@/components/site/footer";
import { TopNav } from "@/components/site/top-nav";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000"),
  ),
  title: {
    default: "Open Brain | Live RAG Portfolio Demo",
    template: "%s | Open Brain",
  },
  description:
    "Speak or type and watch retrieval, ranking, citations, and CRM capture happen live.",
  openGraph: {
    title: "Open Brain | Live RAG Portfolio Demo",
    description:
      "A live RAG and CRM portfolio demo by Ben Tzion Elchonen.",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Open Brain live RAG portfolio demo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Open Brain | Live RAG Portfolio Demo",
    description:
      "Speak or type and watch retrieval, ranking, citations, and CRM capture happen live.",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <ClerkProvider>
          <ConvexClientProvider>
            <ThemeProvider>
              <TooltipProvider>
                <AnalyticsProvider>
                  <div className="flex min-h-screen flex-col">
                    <TopNav />
                    <main className="flex flex-1 flex-col">{children}</main>
                    <Footer />
                  </div>
                </AnalyticsProvider>
              </TooltipProvider>
            </ThemeProvider>
            <Toaster closeButton richColors position="top-right" />
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
