import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ReactNode } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { isCurrentUserAdmin } from "@/lib/admin";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/");
  }

  if (!(await isCurrentUserAdmin())) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-6 py-24">
        <h1 className="text-3xl font-semibold tracking-tight">
          This area is for the site operator.
        </h1>
        <p className="leading-7 text-muted-foreground">
          You are signed in, but this account is not on the operator list, so
          the CRM and its lead records are not shown. The chat, the retrieval
          view and document upload on the home page are open to everyone.
        </p>
        <Link
          href="/"
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
        >
          Back to the demo
        </Link>
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
