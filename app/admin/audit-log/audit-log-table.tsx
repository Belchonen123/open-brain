"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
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
  StatusBadge,
  formatDate,
  truncate,
} from "@/app/admin/admin-list-utils";

export function AuditLogTable() {
  const logs = useQuery(api.adminData.listAuditLog, { limit: 100 });

  return (
    <AdminListShell
      title="Audit log"
      description="Record-level changes from model proposals, confirmations, and manual admin edits."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Created</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Record</TableHead>
            <TableHead>Actor</TableHead>
            <TableHead>Model</TableHead>
            <TableHead>After</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs === undefined ? (
            <LoadingRows columns={6} />
          ) : logs.length > 0 ? (
            logs.map((log) => (
              <TableRow key={log._id}>
                <TableCell>{formatDate(log.createdAt)}</TableCell>
                <TableCell>
                  <StatusBadge value={log.action} />
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {log.tableName}:{log.recordId}
                </TableCell>
                <TableCell className="max-w-40 truncate">
                  {log.actorUserId ?? "-"}
                </TableCell>
                <TableCell>{log.proposedByModel ? "yes" : "no"}</TableCell>
                <TableCell className="max-w-md truncate">
                  {truncate(log.after)}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <EmptyRow
              columns={6}
              title="No audit entries yet."
              description="Audited changes will appear here."
            />
          )}
        </TableBody>
      </Table>
    </AdminListShell>
  );
}
