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
  { href: "/#contact", label: "Contact" },
];

export function TopNav() {
  const { isSignedIn, user } = useUser();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const isAdmin = user?.publicMetadata?.role === "admin";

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
    <header className="sticky top-0 z-40 border-b bg-background/88 backdrop-blur">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-card font-mono text-sm font-semibold">
            OB
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-none">
              Open Brain
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              RAG chatbot CRM
            </p>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {navLinks.map((link) => (
            <Button key={link.href} asChild variant="ghost" size="sm">
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
          {isAdmin ? (
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin">Admin</Link>
            </Button>
          ) : null}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Copy portfolio link"
            onClick={() => void copyPortfolioLink()}
          >
            <Link2 className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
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
              <Button type="button" variant="outline" size="sm">
                Sign in
              </Button>
            </SignInButton>
          )}
        </div>
      </div>
      <nav
        aria-label="Mobile navigation"
        className="flex gap-1 overflow-x-auto border-t px-4 py-2 lg:hidden"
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
        {isAdmin ? (
          <Link
            href="/admin"
            className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Admin
          </Link>
        ) : null}
      </nav>
    </header>
  );
}
