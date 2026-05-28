"use client";

import { SignOutButton, UserButton } from "@clerk/nextjs";
import {
  BarChart3,
  BookOpenText,
  Database,
  FileText,
  Menu,
  MessagesSquare,
  Sprout,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const adminNavItems = [
  {
    href: "/admin/leads",
    label: "Leads",
    icon: UsersRound,
  },
  {
    href: "/admin/conversations",
    label: "Conversations",
    icon: MessagesSquare,
  },
  {
    href: "/admin/documents",
    label: "Documents",
    icon: FileText,
  },
  {
    href: "/admin/knowledge-base",
    label: "Knowledge Base",
    icon: BookOpenText,
  },
  {
    href: "/admin/metrics",
    label: "Metrics",
    icon: BarChart3,
  },
  {
    href: "/admin/seed",
    label: "Seed",
    icon: Sprout,
  },
];

export function AdminShell({
  adminName,
  children,
}: {
  adminName: string;
  children: ReactNode;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-muted/20">
      <aside className="hidden w-64 shrink-0 border-r bg-background lg:block">
        <AdminSidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex items-center gap-3">
              <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Open admin navigation"
                  >
                    <Menu className="size-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0">
                  <SheetHeader className="border-b">
                    <SheetTitle>Admin</SheetTitle>
                  </SheetHeader>
                  <AdminSidebar onNavigate={() => setMobileNavOpen(false)} />
                </SheetContent>
              </Sheet>

              <div>
                <p className="text-sm font-semibold leading-none">
                  Admin dashboard
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Signed in as {adminName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <UserButton />
              <SignOutButton>
                <Button type="button" variant="outline" size="sm">
                  Sign out
                </Button>
              </SignOutButton>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col p-4">
      <Link
        href="/admin"
        className="mb-6 flex items-center gap-3 rounded-md px-2 py-1.5"
        onClick={onNavigate}
      >
        <div className="flex size-9 items-center justify-center rounded-md border bg-card">
          <Database className="size-4" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Open Brain</p>
          <p className="mt-1 text-xs text-muted-foreground">CRM admin</p>
        </div>
      </Link>
      <nav className="space-y-1">
        {adminNavItems.map((item) => (
          <AdminNavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
      </nav>
    </div>
  );
}

function AdminNavLink({
  item,
  onNavigate,
}: {
  item: (typeof adminNavItems)[number];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const Icon = item.icon;
  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        isActive && "bg-muted text-foreground",
      )}
    >
      <Icon className="size-4" />
      {item.label}
    </Link>
  );
}
