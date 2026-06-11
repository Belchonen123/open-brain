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
  formatDate,
} from "@/app/admin/admin-list-utils";

export function ContactSubmissionsTable() {
  const submissions = useQuery(api.adminData.listContactSubmissions, {
    limit: 100,
  });

  return (
    <AdminListShell
      title="Contact submissions"
      description="Messages submitted through the public contact form."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Created</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Message</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions === undefined ? (
            <LoadingRows columns={4} />
          ) : submissions.length > 0 ? (
            submissions.map((submission) => (
              <TableRow key={submission._id}>
                <TableCell>{formatDate(submission.createdAt)}</TableCell>
                <TableCell className="font-medium">{submission.name}</TableCell>
                <TableCell>{submission.email}</TableCell>
                <TableCell className="max-w-xl whitespace-pre-wrap">
                  {submission.message}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <EmptyRow
              columns={4}
              title="No contact submissions yet."
              description="Contact form submissions will appear here."
            />
          )}
        </TableBody>
      </Table>
    </AdminListShell>
  );
}
