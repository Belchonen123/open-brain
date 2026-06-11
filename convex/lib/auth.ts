import type { Auth } from "convex/server";
import { ConvexError } from "convex/values";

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

export async function requireAdmin(ctx: AuthCtx) {
  return await requireUser(ctx);
}
