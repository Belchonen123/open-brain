"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { BarChart3, LayoutDashboard, Plus, Brain, Settings } from "lucide-react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

type NavItem = {
  label: string;
  icon: typeof Brain;
  action: "chat" | "dashboard" | "analytics" | "settings";
};

const navItems: NavItem[] = [
  { label: "Intelligence", icon: Brain, action: "chat" },
  { label: "Dashboard", icon: LayoutDashboard, action: "dashboard" },
  { label: "Analytics", icon: BarChart3, action: "analytics" },
  { label: "Settings", icon: Settings, action: "settings" },
];

export function PortfolioSidebar({ open = true }: { open?: boolean } = {}) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useUser();
  const { openSignIn } = useClerk();

  const focusChat = () => {
    const chat = document.getElementById("chat-showcase");
    chat?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => chat?.querySelector("textarea")?.focus(), 450);
  };

  const requireAuth = (path: string) => {
    if (!isLoaded) {
      return;
    }
    if (!isSignedIn) {
      openSignIn();
      return;
    }
    router.push(path);
  };

  const handleNav = (action: NavItem["action"]) => {
    switch (action) {
      case "chat":
        focusChat();
        break;
      case "dashboard":
        requireAuth("/admin");
        break;
      case "analytics":
        requireAuth("/admin/metrics");
        break;
      case "settings":
        requireAuth("/admin");
        break;
    }
  };

  return (
    <aside
      data-open={open}
      className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-border bg-sidebar p-4 transition-all duration-200 data-[open=false]:w-0 data-[open=false]:overflow-hidden data-[open=false]:border-r-0 data-[open=false]:p-0 lg:flex"
    >
      <div className="mb-8 px-2 pt-2">
        <div className="font-heading text-lg font-black tracking-tight text-primary">
          Open Brain
        </div>
        <div className="label-caps mt-1 text-on-surface-variant">
          AI Portfolio Shell
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === 0;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.action)}
              className={cn(
                "label-caps flex items-center gap-3 rounded-full px-4 py-3 text-left transition-all",
                isActive
                  ? "bg-secondary text-secondary-foreground"
                  : "text-on-surface-variant hover:bg-surface-highest/60",
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
        <button
          type="button"
          onClick={focusChat}
          className="label-caps flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-primary-foreground shadow-sm transition-all hover:brightness-110 active:scale-[0.98]"
        >
          <Plus className="size-4" />
          New Chat
        </button>
        <div className="flex items-center gap-3 rounded-full px-2 py-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-[13px] font-bold text-primary-foreground">
            BE
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="label-caps truncate font-bold text-foreground">
              Ben Tzion
            </span>
            <span className="text-[10px] text-on-surface-variant">
              Detroit-based AI Builder
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
