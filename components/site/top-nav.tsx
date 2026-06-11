"use client";

import { SignInButton, UserButton, useUser } from "@clerk/nextjs";
import { Link2, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

const navLinks = [
  { href: "/#about", label: "About" },
  { href: "/#approach", label: "Approach" },
  { href: "/#services", label: "Services" },
  { href: "/#case-studies", label: "Case Studies" },
];

export function TopNav() {
  const { isSignedIn } = useUser();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const copyPortfolioLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success("Portfolio link copied.");
    } catch {
      toast.error("Unable to copy link.");
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex min-h-16 w-full max-w-[1440px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <Link href="/" className="shrink-0">
            <span className="font-heading text-xl font-bold tracking-tight text-primary">
              Open Brain
            </span>
          </Link>
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="label-caps text-on-surface-variant transition-colors hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
            {isSignedIn ? (
              <Link
                href="/admin"
                className="label-caps text-on-surface-variant transition-colors hover:text-primary"
              >
                CRM
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Copy portfolio link"
            onClick={() => void copyPortfolioLink()}
          >
            <Link2 className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Toggle dark mode"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </Button>
          {isSignedIn ? (
            <UserButton />
          ) : (
            <SignInButton mode="modal">
              <Button type="button" className="label-caps">
                Get Started
              </Button>
            </SignInButton>
          )}
        </div>
      </div>
      <nav
        aria-label="Mobile navigation"
        className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 md:hidden"
      >
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {link.label}
          </Link>
        ))}
        {isSignedIn ? (
          <Link
            href="/admin"
            className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            CRM
          </Link>
        ) : null}
      </nav>
    </header>
  );
}
