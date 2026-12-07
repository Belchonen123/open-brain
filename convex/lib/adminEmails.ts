/**
 * Who counts as an operator. Pure functions so the same rule runs in Convex
 * functions and in the Next.js server, and can be unit-tested.
 *
 * ADMIN_EMAILS is a comma-separated list. It must be set in BOTH places:
 * the Convex deployment and the web host. When it is missing, only the
 * site owner's address is an operator, so a missing setting fails closed.
 */
export const DEFAULT_ADMIN_EMAILS = ["belchonen18@gmail.com"];

export function parseAdminEmails(raw: string | undefined | null): string[] {
  const parsed = (raw ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.includes("@"));

  return parsed.length > 0 ? parsed : DEFAULT_ADMIN_EMAILS;
}

export function isAdminEmail(
  email: string | undefined | null,
  raw: string | undefined | null,
  emailVerified: boolean | undefined = true,
): boolean {
  if (!email || emailVerified === false) return false;
  return parseAdminEmails(raw).includes(email.trim().toLowerCase());
}
