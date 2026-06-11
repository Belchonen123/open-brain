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

export function RetrievalEventsTable() {
  const rows = useQuery(api.adminData.listRetrievalEvents, { limit: 100 });

  return (
    <AdminListShell
      title="Retrieval events"
      description="Hybrid search requests, partial retrievals, top hits, and latency."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Created</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Query</TableHead>
            <TableHead>Top document</TableHead>
            <TableHead>Chunks</TableHead>
            <TableHead>Latency</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows === undefined ? (
            <LoadingRows columns={6} />
          ) : rows.length > 0 ? (
            rows.map((row) => (
              <TableRow key={row.event._id}>
                <TableCell>{formatDate(row.event.createdAt)}</TableCell>
                <TableCell>
                  <StatusBadge value={row.event.isPartial ? "partial" : "final"} />
                </TableCell>
                <TableCell className="max-w-md truncate">
                  {truncate(row.event.queryText)}
                </TableCell>
                <TableCell className="max-w-xs truncate">
                  {row.topDocumentTitle
                    ? `${row.topDocumentTitle} #${row.topChunkOrdinal}`
                    : "-"}
                </TableCell>
                <TableCell>{row.event.chunkScores.length}</TableCell>
                <TableCell>{row.event.latencyMs.toLocaleString()} ms</TableCell>
              </TableRow>
            ))
          ) : (
            <EmptyRow
              columns={6}
              title="No retrieval events yet."
              description="Live and final hybrid searches will appear here."
            />
          )}
        </TableBody>
      </Table>
    </AdminListShell>
  );
}
