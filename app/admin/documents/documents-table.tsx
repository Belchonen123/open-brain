"use client";

import { useQuery } from "convex/react";
import { ArrowUpRight, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type DocumentRow = Doc<"documents">;

export function DocumentsTable() {
  const router = useRouter();
  const documents = useQuery(api.documents.listAll);

  const openDocument = (documentId: string) => {
    router.push(`/admin/documents/${documentId}`);
  };

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex size-9 items-center justify-center rounded-md border bg-card">
            <FileText className="size-4" />
          </div>
          <div>
            <CardTitle>Documents</CardTitle>
            <CardDescription>
              Seed and uploaded knowledge sources feeding retrieval.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Uploader</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Chunks</TableHead>
              <TableHead>Tokens</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents === undefined ? (
              <DocumentTableSkeleton />
            ) : documents.length > 0 ? (
              documents.map((document: DocumentRow) => (
                <DocumentTableRow
                  key={document._id}
                  document={document}
                  onOpen={() => openDocument(document._id)}
                />
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="h-36">
                  <div className="flex flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
                    <p className="font-medium">Seed the knowledge base to get started.</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                      Add the default corpus or upload documents so retrieval has
                      sources to cite.
                    </p>
                    <Button asChild className="mt-4" size="sm">
                      <Link href="/admin/seed">Open seed tools</Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function DocumentTableSkeleton() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-56" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-10" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-14" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell className="text-right">
            <Skeleton className="ml-auto h-8 w-16" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function DocumentTableRow({
  document,
  onOpen,
}: {
  document: DocumentRow;
  onOpen: () => void;
}) {
  return (
    <TableRow
      className="cursor-pointer"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <TableCell className="max-w-[320px] truncate font-medium">
        {document.title}
      </TableCell>
      <TableCell>
        <Badge variant="outline">{document.sourceType}</Badge>
      </TableCell>
      <TableCell className="max-w-[180px] truncate">
        {document.uploadedBy ?? "-"}
      </TableCell>
      <TableCell>
        <DocumentStatusBadge status={document.status} />
      </TableCell>
      <TableCell className="tabular-nums">{document.chunkCount}</TableCell>
      <TableCell className="tabular-nums">{document.tokenCount}</TableCell>
      <TableCell>{formatDate(document._creationTime)}</TableCell>
      <TableCell className="text-right">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          Open
          <ArrowUpRight className="size-3.5" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function DocumentStatusBadge({
  status,
}: {
  status: DocumentRow["status"];
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "ready" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
        (status === "pending" || status === "processing") &&
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
        status === "error" &&
          "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
      )}
    >
      {status}
    </Badge>
  );
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
