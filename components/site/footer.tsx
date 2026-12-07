"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";

const contactEmail =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || "belchonen18@gmail.com";
// Shown only when a real profile address is configured.
const linkedInUrl = process.env.NEXT_PUBLIC_LINKEDIN_URL || "";
const phoneNumber = "6465044236";
const phoneLabel = "(646) 504-4236";
// With no booking calendar set, send people to the offer cards, whose buttons open the chat.
// A mail link here did nothing on a computer with no mail app.
const consultationHref = process.env.NEXT_PUBLIC_CALENDAR_URL || "/#offers";

export function Footer() {
  const { isSignedIn } = useUser();

  return (
    <footer className="border-t bg-muted/25 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3">
        <div>
          <p className="font-semibold">Built with AI by Ben Elchonen — Actualizer</p>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            We outfit your business for AI. Healthcare, legal, operations.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Detroit, MI</p>
          <Link
            href={consultationHref}
            className="mt-4 inline-flex w-fit items-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
          >
            Book a free consultation
          </Link>
        </div>

        <nav aria-label="Footer links" className="space-y-2 text-sm">
          <p className="font-medium">Links</p>
          <FooterLink href="/#about">About</FooterLink>
          <FooterLink href="/#approach">Approach</FooterLink>
          <FooterLink href="/#services">Services</FooterLink>
          <FooterLink href="/#case-studies">Case Studies</FooterLink>
          {isSignedIn ? <FooterLink href="/admin">Open CRM</FooterLink> : null}
        </nav>

        <div className="space-y-2 text-sm">
          <p className="font-medium">Contact</p>
          <FooterLink href={`mailto:${contactEmail}`}>{contactEmail}</FooterLink>
          {linkedInUrl ? (
            <FooterLink href={linkedInUrl}>LinkedIn</FooterLink>
          ) : null}
          <FooterLink href={`tel:${phoneNumber}`}>{phoneLabel}</FooterLink>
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
