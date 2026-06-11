"use client";

import { useUser } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { FileUp, Trash2, UploadCloud } from "lucide-react";
import { DragEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];
const ACCEPTED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;

type LocalStatus = "uploading" | "processing" | "ready" | "error";

type LocalUpload = {
  id: string;
  fileName: string;
  status: LocalStatus;
  errorMessage?: string;
  documentId?: Id<"documents">;
  uploadedBy?: string;
};

function getExtension(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : "";
}

function isAcceptedFile(file: File) {
  const extension = getExtension(file.name);
  return (
    ACCEPTED_EXTENSIONS.includes(extension) ||
    ACCEPTED_MIME_TYPES.includes(file.type)
  );
}

function getStatusVariant(status: string) {
  if (status === "ready") {
    return "secondary" as const;
  }

  if (status === "error") {
    return "destructive" as const;
  }

  return "outline" as const;
}

export function DocumentUploader({
  className,
  showGlobalNotice = true,
}: {
  className?: string;
  showGlobalNotice?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localUploads, setLocalUploads] = useState<LocalUpload[]>([]);
  const { isSignedIn, user } = useUser();
  const generateUploadUrl = useMutation(api.documents.generateUploadUrl);
  const createFromUpload = useMutation(api.documents.createFromUpload);
  const deleteOwnUpload = useMutation(api.documents.deleteOwnUpload);
  const trackedDocumentIds = localUploads
    .map((upload) => upload.documentId)
    .filter((documentId): documentId is Id<"documents"> => Boolean(documentId));
  const documents = useQuery(
    api.documents.listByIds,
    trackedDocumentIds.length > 0
      ? { documentIds: trackedDocumentIds }
      : "skip",
  );

  const setLocalUpload = (id: string, patch: Partial<LocalUpload>) => {
    setLocalUploads((uploads) =>
      uploads.map((upload) =>
        upload.id === id ? { ...upload, ...patch } : upload,
      ),
    );
  };

  const uploadFile = async (file: File) => {
    const localId = `${file.name}-${file.size}-${file.lastModified}`;
    setLocalUploads((uploads) => [
      {
        id: localId,
        fileName: file.name,
        status: "uploading",
      },
      ...uploads.filter((upload) => upload.id !== localId),
    ]);

    try {
      const uploadUrl = await generateUploadUrl();
      const result = await fetch(uploadUrl, {
        method: "POST",
        body: file,
      });

      if (!result.ok) {
        throw new Error(`Upload failed with status ${result.status}.`);
      }

      const { storageId } = (await result.json()) as {
        storageId: Id<"_storage">;
      };
      const documentId = await createFromUpload({
        storageId,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
      });

      setLocalUpload(localId, {
        status: "processing",
        documentId,
        uploadedBy: user?.id,
      });
      toast.success(`${file.name} uploaded`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to upload file.";
      setLocalUpload(localId, {
        status: "error",
        errorMessage: message,
      });
      toast.error(message);
    }
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);

    if (files.length > MAX_FILES) {
      toast.error(`Upload up to ${MAX_FILES} files at once.`);
      return;
    }

    const acceptedFiles = files.filter((file) => {
      if (!isAcceptedFile(file)) {
        toast.error(`${file.name} is not a supported document type.`);
        return false;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`${file.name} is larger than 10MB.`);
        return false;
      }

      return true;
    });

    await Promise.all(acceptedFiles.map(uploadFile));
  };

  const removeDocument = async (documentId: Id<"documents">, fileName: string) => {
    try {
      await deleteOwnUpload({ documentId });
      setLocalUploads((uploads) =>
        uploads.filter((upload) => upload.documentId !== documentId),
      );
      toast.success(`${fileName} removed from RAG`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to remove document from RAG.";
      toast.error(message);
    }
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    await handleFiles(event.dataTransfer.files);
  };

  const mergedRows = [
    ...localUploads.filter(
      (upload) =>
        !upload.documentId ||
        !documents?.some(
          (document: Doc<"documents">) => document._id === upload.documentId,
        ),
    ),
    ...(documents ?? []).map((document: Doc<"documents">) => ({
      id: document._id,
      fileName: document.title,
      status: document.status,
      errorMessage: document.errorMessage,
      documentId: document._id,
      uploadedBy: document.uploadedBy,
    })),
  ];

  return (
    <Card className={cn("border-border/80 shadow-none", className)}>
      <CardHeader>
        <CardTitle>Add documents to RAG</CardTitle>
        <CardDescription>
          Upload PDFs, Word docs, text files, or Markdown for retrieval.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {showGlobalNotice ? (
          <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-muted-foreground">
            Uploaded documents become part of the shared knowledge base.
          </div>
        ) : null}

        <div
          className={cn(
            "flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 px-6 py-8 text-center transition-colors hover:bg-muted/50",
            isDragging && "border-primary bg-primary/5",
          )}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              inputRef.current?.click();
            }
          }}
        >
          <UploadCloud className="mb-3 size-8 text-muted-foreground" />
          <p className="font-medium">Drop documents here</p>
          <p className="mt-1 text-sm text-muted-foreground">
            PDF, DOCX, TXT, or MD. Max 10MB each, 5 files at once.
          </p>
          <Button className="mt-4" variant="outline" type="button">
            Browse files
          </Button>
          <input
            ref={inputRef}
            className="hidden"
            type="file"
            multiple
            accept={ACCEPTED_EXTENSIONS.join(",")}
            onChange={async (event) => {
              if (event.target.files) {
                await handleFiles(event.target.files);
              }
              event.target.value = "";
            }}
          />
        </div>

        <div className="space-y-2">
          {trackedDocumentIds.length > 0 && documents === undefined ? (
            <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-muted-foreground">
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Skeleton className="size-4 shrink-0 rounded-sm" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-20" />
                  </div>
                ))}
              </div>
            </div>
          ) : mergedRows.length > 0 ? (
            mergedRows.map((row) => {
              const removableDocumentId = row.documentId;
              const canRemove =
                Boolean(removableDocumentId) &&
                Boolean(isSignedIn) &&
                row.uploadedBy === user?.id;

              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileUp className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {row.fileName}
                      </p>
                      {row.errorMessage ? (
                        <p className="text-xs text-destructive">
                          {row.errorMessage}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant={getStatusVariant(row.status)}>
                      {row.status}
                    </Badge>
                    {canRemove && removableDocumentId ? (
                      <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-8 gap-1 px-2 text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${row.fileName} from RAG`}
                      onClick={() =>
                        removeDocument(removableDocumentId, row.fileName)
                      }
                    >
                      <Trash2 className="size-4" />
                      Remove
                    </Button>
                    ) : null}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-md border border-dashed px-4 py-5 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                No documents uploaded yet.
              </p>
              <p className="mt-1">
                Drop a PDF, DOCX, TXT, or MD file here to add it to retrieval.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
