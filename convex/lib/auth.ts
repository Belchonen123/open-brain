import type { Auth } from "convex/server";
import { ConvexError } from "convex/values";

import { isAdminEmail } from "./adminEmails";

type AuthCtx = {
  auth: Auth;
};

export async function requireUser(ctx: AuthCtx) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    throw new ConvexError("Unauthorized");
  }

  return identity;
}

/**
 * Operators only. A signed-in account is not enough: its verified email must
 * be on the ADMIN_EMAILS list (see ./adminEmails).
 */
export async function requireAdmin(ctx: AuthCtx) {
  const identity = await requireUser(ctx);

  if (
    !isAdminEmail(
      identity.email,
      process.env.ADMIN_EMAILS,
      identity.emailVerified,
    )
  ) {
    throw new ConvexError("Forbidden");
  }

  return identity;
}
