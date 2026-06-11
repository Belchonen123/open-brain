"use client";

import { useQuery } from "convex/react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AdminListShell,
  EmptyRow,
  LoadingRows,
  formatDate,
  truncate,
} from "@/app/admin/admin-list-utils";

export function ConversationsTable() {
  const rows = useQuery(api.adminData.listConversations, { limit: 75 });

  return (
    <AdminListShell
      title="Conversations"
      description="Recent chat sessions, transcript activity, and attached CRM leads."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Last message</TableHead>
            <TableHead>Lead</TableHead>
            <TableHead>Messages</TableHead>
            <TableHead>Snippet</TableHead>
            <TableHead>Session</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows === undefined ? (
            <LoadingRows columns={6} />
          ) : rows.length > 0 ? (
            rows.map((row) => (
              <TableRow key={row.conversation._id}>
                <TableCell>{formatDate(row.conversation.lastMessageAt)}</TableCell>
                <TableCell>{row.lead?.name ?? row.lead?.email ?? "-"}</TableCell>
                <TableCell>{row.messageCount}</TableCell>
                <TableCell className="max-w-md truncate">
                  {truncate(row.latestMessage?.content)}
                </TableCell>
                <TableCell className="max-w-40 truncate font-mono text-xs">
                  {row.conversation.sessionId}
                </TableCell>
                <TableCell className="text-right">
                  {row.lead ? (
                    <Button asChild size="sm" variant="outline" className="gap-1">
                      <Link href={`/admin/leads/${row.lead._id}`}>
                        Open lead
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </Button>
                  ) : (
                    "-"
                  )}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <EmptyRow
              columns={6}
              title="No conversations yet."
              description="Visitor chats will appear here after someone sends a message."
            />
          )}
        </TableBody>
      </Table>
    </AdminListShell>
  );
}
