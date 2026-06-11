"use client";

import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";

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
  StatusBadge,
  formatDate,
  truncate,
} from "@/app/admin/admin-list-utils";

export function PendingWritesTable() {
  const rows = useQuery(api.adminData.listPendingWrites, { limit: 100 });
  const confirmPendingWrite = useMutation(api.pendingWrites.confirmPendingWrite);
  const rejectPendingWrite = useMutation(api.pendingWrites.rejectPendingWrite);

  const confirm = async (pendingWriteId: string) => {
    try {
      await confirmPendingWrite({ pendingWriteId: pendingWriteId as never });
      toast.success("Pending write confirmed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Confirm failed.");
    }
  };

  const reject = async (pendingWriteId: string) => {
    try {
      await rejectPendingWrite({
        pendingWriteId: pendingWriteId as never,
        reason: "Rejected from admin queue.",
      });
      toast.success("Pending write rejected.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Reject failed.");
    }
  };

  return (
    <AdminListShell
      title="Pending writes"
      description="Staged CRM writes awaiting confirmation, plus recent resolved proposals."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Created</TableHead>
            <TableHead>Tool</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Summary</TableHead>
            <TableHead>Expires</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows === undefined ? (
            <LoadingRows columns={6} />
          ) : rows.length > 0 ? (
            rows.map((row) => (
              <TableRow key={row._id}>
                <TableCell>{formatDate(row.createdAt)}</TableCell>
                <TableCell>{row.tool}</TableCell>
                <TableCell>
                  <StatusBadge value={row.status} />
                </TableCell>
                <TableCell className="max-w-md truncate">
                  {truncate(row.humanSummary)}
                </TableCell>
                <TableCell>{formatDate(row.expiresAt)}</TableCell>
                <TableCell className="text-right">
                  {row.status === "pending" ? (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" onClick={() => void confirm(row._id)}>
                        Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void reject(row._id)}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : (
                    row.resultId ?? "-"
                  )}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <EmptyRow
              columns={6}
              title="No pending writes."
              description="Model-proposed CRM writes will appear here."
            />
          )}
        </TableBody>
      </Table>
    </AdminListShell>
  );
}
