"use client";

import { externalLinkProps } from "@/lib/site/offers";
import { SignInButton, UserButton, useUser } from "@clerk/nextjs";
import { CalendarCheck, Link2, Mail, Menu, Moon, Phone, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const navLinks = [
  { href: "/#about", label: "About" },
  { href: "/#approach", label: "Approach" },
  { href: "/#services", label: "Services" },
  { href: "/#offers", label: "Offers" },
  { href: "/#case-studies", label: "Case Studies" },
  { href: "/#other-apps", label: "Other apps" },
];

const contactEmail =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ||
  process.env.NEXT_PUBLIC_OPERATOR_EMAIL ||
  "belchonen18@gmail.com";
// With no booking calendar set, send people to the offer cards, whose buttons open the chat.
// A mail link here did nothing on a computer with no mail app.
const consultationHref = process.env.NEXT_PUBLIC_CALENDAR_URL || "/#offers";
const phoneNumber = process.env.NEXT_PUBLIC_PHONE_NUMBER || "6465044236";
const phoneLabel = "(646) 504-4236";

export function TopNav() {
  const { isSignedIn } = useUser();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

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
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-12 w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
        <Link href="/" className="shrink-0">
          <span className="font-heading text-lg font-bold tracking-tight text-primary">
            Open Brain
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            className="hidden gap-1.5 sm:inline-flex"
            asChild
          >
            <a href={consultationHref} {...externalLinkProps(consultationHref)}>
              <CalendarCheck className="size-4" />
              Book consultation
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 sm:hidden"
            asChild
            aria-label="Book a free consultation"
          >
            <a href={consultationHref} {...externalLinkProps(consultationHref)}>
              <CalendarCheck className="size-4" />
            </a>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9"
                aria-label="Open menu"
              >
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-0">
              <SheetHeader className="border-b">
                <SheetTitle className="text-left">Menu</SheetTitle>
              </SheetHeader>

              <nav
                aria-label="Primary navigation"
                className="flex flex-col gap-0 p-2"
              >
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                ))}
                {isSignedIn ? (
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    Admin CRM
                  </Link>
                ) : null}
              </nav>

              <div className="border-t p-2">
                <a
                  href={consultationHref}
                  {...externalLinkProps(consultationHref)}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
                >
                  <CalendarCheck className="size-4" />
                  Book a free consultation
                </a>
                <a
                  href={`tel:${phoneNumber}`}
                  onClick={() => setOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted"
                >
                  <Phone className="size-4" />
                  {phoneLabel}
                </a>
                <a
                  href={`mailto:${contactEmail}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted"
                >
                  <Mail className="size-4" />
                  {contactEmail}
                </a>
              </div>

              <div className="border-t p-2">
                <button
                  type="button"
                  onClick={() => {
                    setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {mounted && resolvedTheme === "dark" ? (
                    <>
                      <Sun className="size-4" />
                      Light mode
                    </>
                  ) : (
                    <>
                      <Moon className="size-4" />
                      Dark mode
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void copyPortfolioLink();
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Link2 className="size-4" />
                  Copy portfolio link
                </button>
              </div>

              <div className="border-t p-2">
                {isSignedIn ? (
                  <div className="flex items-center gap-2 px-1">
                    <UserButton />
                    <span className="text-xs text-muted-foreground">
                      Signed in
                    </span>
                  </div>
                ) : (
                  <SignInButton mode="modal">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => setOpen(false)}
                    >
                      Get Started
                    </Button>
                  </SignInButton>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
