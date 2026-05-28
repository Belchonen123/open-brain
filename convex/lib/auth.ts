import type { Auth, UserIdentity } from "convex/server";
import { ConvexError } from "convex/values";

type AuthCtx = {
  auth: Auth;
};

type PublicMetadata = {
  role?: string;
};

function getPublicMetadata(identity: UserIdentity): PublicMetadata {
  const publicMetadata = identity.publicMetadata;

  if (
    publicMetadata &&
    typeof publicMetadata === "object" &&
    !Array.isArray(publicMetadata)
  ) {
    return publicMetadata as PublicMetadata;
  }

  return {};
}

export async function requireUser(ctx: AuthCtx) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    throw new ConvexError("Unauthorized");
  }

  return identity;
}

export async function requireAdmin(ctx: AuthCtx) {
  const identity = await requireUser(ctx);
  const publicMetadata = getPublicMetadata(identity);

  if (publicMetadata.role !== "admin") {
    throw new ConvexError("Forbidden");
  }

  return identity;
}
