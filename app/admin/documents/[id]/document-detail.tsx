"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { ArrowLeft, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { DocumentStatusBadge } from "@/app/admin/documents/documents-table";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

const INITIAL_CHUNK_COUNT = 10;

export function DocumentDetail({ documentId }: { documentId: string }) {
  const router = useRouter();
  const typedDocumentId = documentId as Id<"documents">;
  const document = useQuery(api.documents.getDocument, {
    documentId: typedDocumentId,
  });
  const {
    results: chunks,
    status: chunkStatus,
    loadMore,
  } = usePaginatedQuery(
    api.documents.listChunks,
    { documentId: typedDocumentId },
    { initialNumItems: INITIAL_CHUNK_COUNT },
  );
  const reprocessDocument = useMutation(api.documents.reprocessDocument);
  const deleteDocument = useMutation(api.documents.deleteDocument);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleReprocess = async () => {
    if (!document) {
      return;
    }

    setIsReprocessing(true);

    try {
      await reprocessDocument({ documentId: typedDocumentId });
      toast.success("Document re-processing queued.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to re-process document.",
      );
    } finally {
      setIsReprocessing(false);
    }
  };

  const handleDelete = async () => {
    if (!document) {
      return;
    }

    const confirmed = window.confirm(
      `Delete "${document.title}" and all of its chunks?`,
    );

    if (!confirmed) {
      return;
    }

    setIsDeleting(true);

    try {
      await deleteDocument({ documentId: typedDocumentId });
      toast.success("Document deleted.");
      router.push("/admin/documents");
    } catch {
      toast.error("Unable to delete document.");
      setIsDeleting(false);
    }
  };

  if (document === undefined) {
    return <DocumentDetailSkeleton />;
  }

  if (document === null) {
    return (
      <Card className="border-border/80 shadow-none">
        <CardContent className="flex min-h-80 items-center justify-center text-sm text-muted-foreground">
          Document not found.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Button asChild variant="outline" size="sm" className="w-fit gap-1.5">
          <Link href="/admin/documents">
            <ArrowLeft className="size-4" />
            Documents
          </Link>
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-1.5"
            onClick={() => void handleReprocess()}
            disabled={isReprocessing || isDeleting}
          >
            <RefreshCw className="size-4" />
            {isReprocessing ? "Queueing..." : "Re-process"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="gap-1.5"
            onClick={() => void handleDelete()}
            disabled={isDeleting || isReprocessing}
          >
            <Trash2 className="size-4" />
            {isDeleting ? "Deleting..." : "Delete document"}
          </Button>
        </div>
      </div>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <CardTitle>{document.title}</CardTitle>
              <CardDescription>
                Metadata, ingestion status, and stored retrieval chunks.
              </CardDescription>
            </div>
            <DocumentStatusBadge status={document.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetadataItem label="Source" value={document.sourceType} />
            <MetadataItem label="Uploader" value={document.uploadedBy ?? "-"} />
            <MetadataItem label="Chunks" value={document.chunkCount} />
            <MetadataItem label="Tokens" value={document.tokenCount} />
            <MetadataItem
              label="Created"
              value={formatDate(document._creationTime)}
            />
            <MetadataItem label="Storage ID" value={document.storageId ?? "-"} />
            <MetadataItem
              label="Tags"
              value={document.tags.length > 0 ? document.tags.join(", ") : "-"}
            />
            <MetadataItem
              label="Error"
              value={document.errorMessage ?? "-"}
              danger={Boolean(document.errorMessage)}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>Chunks</CardTitle>
              <CardDescription>
                Paginated retrieval chunks for this document.
              </CardDescription>
            </div>
            <Badge variant="secondary">{chunks.length} loaded</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {chunks.length > 0 ? (
            chunks.map((chunk) => (
              <article key={chunk._id} className="rounded-md border p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">Chunk {chunk.ordinal}</Badge>
                  <Badge variant="secondary">
                    {chunk.tokenCount} tokens
                  </Badge>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {chunk.text}
                </p>
              </article>
            ))
          ) : chunkStatus === "LoadingFirstPage" ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-28 w-full" />
              ))}
            </div>
          ) : (
            <div className="flex min-h-40 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              No chunks found for this document.
            </div>
          )}

          {chunkStatus === "CanLoadMore" ? (
            <>
              <Separator />
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => loadMore(10)}
              >
                Load more chunks
              </Button>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function MetadataItem({
  label,
  value,
  danger,
}: {
  label: string;
  value: string | number;
  danger?: boolean;
}) {
  return (
    <div className="rounded-md border bg-background p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={`mt-1 break-words text-sm ${
          danger ? "text-destructive" : "text-foreground"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function DocumentDetailSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-32" />
      <Skeleton className="h-52 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
