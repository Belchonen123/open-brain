"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";

const contactEmail =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@actualizer.ai";
const linkedInUrl =
  process.env.NEXT_PUBLIC_LINKEDIN_URL || "https://www.linkedin.com/";
const calendarUrl =
  process.env.NEXT_PUBLIC_CALENDAR_URL || "https://calendly.com/";

export function Footer() {
  const { user } = useUser();
  const isAdmin = user?.publicMetadata?.role === "admin";

  return (
    <footer className="border-t bg-muted/25 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3">
        <div>
          <p className="font-semibold">Ben Tzion Elchonen</p>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            Practical AI systems for nonprofits and regulated operators.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Detroit, MI</p>
        </div>

        <nav aria-label="Footer links" className="space-y-2 text-sm">
          <p className="font-medium">Links</p>
          <FooterLink href="/#about">About</FooterLink>
          <FooterLink href="/#approach">Approach</FooterLink>
          <FooterLink href="/#services">Services</FooterLink>
          <FooterLink href="/#case-studies">Case Studies</FooterLink>
          {isAdmin ? <FooterLink href="/admin">Open admin</FooterLink> : null}
        </nav>

        <div className="space-y-2 text-sm">
          <p className="font-medium">Contact</p>
          <FooterLink href={`mailto:${contactEmail}`}>{contactEmail}</FooterLink>
          <FooterLink href={linkedInUrl}>LinkedIn</FooterLink>
          <FooterLink href={calendarUrl}>Book a call</FooterLink>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block w-fit text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      {children}
    </Link>
  );
}
