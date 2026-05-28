import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ReactNode } from "react";

import { AdminShell } from "@/components/admin/admin-shell";

type AdminSessionClaims = {
  publicMetadata?: {
    role?: string;
  };
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { sessionClaims } = await auth();
  const claims = sessionClaims as AdminSessionClaims | null;

  if (claims?.publicMetadata?.role !== "admin") {
    redirect("/");
  }

  const user = await currentUser();
  const adminName =
    user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? "Admin";

  return <AdminShell adminName={adminName}>{children}</AdminShell>;
}
