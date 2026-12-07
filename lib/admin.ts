import { currentUser } from "@clerk/nextjs/server";

import { isAdminEmail } from "@/convex/lib/adminEmails";

/** True when the signed-in Clerk user is on the operator list. Server only. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;

  const primary = user.emailAddresses.find(
    (address) => address.id === user.primaryEmailAddressId,
  );

  return isAdminEmail(
    primary?.emailAddress,
    process.env.ADMIN_EMAILS,
    primary?.verification?.status === "verified",
  );
}
