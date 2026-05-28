"use client";

import { useMutation, useQuery } from "convex/react";
import { Activity, FilePlus2, PencilLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type PendingWrite = Doc<"pendingWrites">;

type ConfirmResult = {
  ok: boolean;
  resultId: string;
  duplicate?: boolean;
  leadId?: Id<"leads">;
  tool: string;
};

export function PendingWriteCard({
  pendingWrite,
  conversationId,
}: {
  pendingWrite: PendingWrite;
  conversationId: Id<"conversations">;
}) {
  const router = useRouter();
  const confirmPendingWrite = useMutation(api.pendingWrites.confirmPendingWrite);
  const rejectPendingWrite = useMutation(api.pendingWrites.rejectPendingWrite);
  const proposeWrite = useMutation(api.pendingWrites.proposeWriteFromChat);
  const leadId = readString(pendingWrite.args, "leadId");
  const existingLead = useQuery(
    api.leads.getLead,
    leadId ? { leadId: leadId as Id<"leads"> } : "skip",
  );
  const [now, setNow] = useState(Date.now());
  const [rejectReason, setRejectReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [duplicateLeadId, setDuplicateLeadId] = useState<Id<"leads"> | null>(
    null,
  );

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(interval);
  }, []);

  const expiresIn = Math.max(pendingWrite.expiresAt - now, 0);
  const icon = iconForTool(pendingWrite.tool);

  const handleConfirm = async () => {
    setIsBusy(true);

    try {
      const result = (await confirmPendingWrite({
        pendingWriteId: pendingWrite._id,
      })) as ConfirmResult;

      if (result.duplicate && result.leadId) {
        setDuplicateLeadId(result.leadId);
        return;
      }

      if (pendingWrite.tool === "create_lead") {
        toast.success("Lead created", {
          description: "The staged lead was created.",
          action: {
            label: "View",
            onClick: () => router.push(`/admin/leads/${result.resultId}`),
          },
        });
        return;
      }

      if (pendingWrite.tool === "add_activity") {
        toast.success("Activity added");
        return;
      }

      toast.success("Lead updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to confirm write.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleReject = async () => {
    setIsBusy(true);

    try {
      await rejectPendingWrite({
        pendingWriteId: pendingWrite._id,
        reason: rejectReason.trim() || undefined,
      });
      toast.success("Pending write rejected.");
      setRejectOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to reject write.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyAsUpdate = async () => {
    if (!duplicateLeadId) {
      return;
    }

    setIsBusy(true);

    try {
      await proposeWrite({
        tool: "update_lead",
        args: {
          leadId: duplicateLeadId,
          patch: createPatchFromCreateArgs(pendingWrite.args),
        },
        humanSummary: `Update existing lead ${duplicateLeadId} with the staged create-lead details.`,
        conversationId,
      });
      toast.success("Update proposal created.");
      setDuplicateLeadId(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to stage update proposal.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <article className="rounded-md border bg-background p-3 shadow-sm">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border bg-muted/40">
              {icon}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">
                {pendingWrite.humanSummary}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {toolLabel(pendingWrite.tool)}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="shrink-0 font-mono">
            expires in {formatCountdown(expiresIn)}
          </Badge>
        </div>

        <div className="mb-3 rounded-md border bg-muted/20 p-2">
          <PendingWritePreview
            pendingWrite={pendingWrite}
            existingLead={existingLead}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Popover open={rejectOpen} onOpenChange={setRejectOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
              >
                Reject
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-2">
              <p className="text-sm font-medium">Reject proposal</p>
              <Input
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                placeholder="Optional reason"
              />
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => void handleReject()}
                disabled={isBusy}
              >
                Reject write
              </Button>
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={isBusy || expiresIn <= 0}
          >
            Confirm
          </Button>
        </div>
      </article>

      <Dialog
        open={duplicateLeadId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDuplicateLeadId(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>A lead with this email already exists.</DialogTitle>
            <DialogDescription>
              Apply the staged create request as an update to the existing lead
              instead?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDuplicateLeadId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (duplicateLeadId) {
                  router.push(`/admin/leads/${duplicateLeadId}`);
                }
              }}
            >
              View existing
            </Button>
            <Button type="button" onClick={() => void handleApplyAsUpdate()}>
              Apply as update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function PendingWritePreview({
  pendingWrite,
  existingLead,
}: {
  pendingWrite: PendingWrite;
  existingLead: Doc<"leads"> | null | undefined;
}) {
  if (pendingWrite.tool === "update_lead") {
    const patch = objectInput(objectInput(pendingWrite.args).patch);
    const rows = Object.entries(patch);

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Field</th>
              <th className="py-1 pr-3 font-medium">Before</th>
              <th className="py-1 font-medium">After</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, value]) => (
              <tr key={key} className="border-t">
                <td className="py-1 pr-3 font-medium">{key}</td>
                <td className="py-1 pr-3 text-muted-foreground">
                  {formatValue(existingLead?.[key as keyof Doc<"leads">])}
                </td>
                <td className="py-1">{formatValue(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (pendingWrite.tool === "create_lead") {
    return <KeyValueList values={objectInput(pendingWrite.args)} />;
  }

  const args = objectInput(pendingWrite.args);

  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{String(args.kind ?? "note")}</Badge>
        <span className="text-muted-foreground">
          Lead {String(args.leadId ?? "-")}
        </span>
      </div>
      <p className="whitespace-pre-wrap leading-5">
        {String(args.content ?? "")}
      </p>
    </div>
  );
}

function KeyValueList({ values }: { values: Record<string, unknown> }) {
  const entries = Object.entries(values).filter(
    ([key, value]) => key !== "humanSummary" && value !== undefined,
  );

  return (
    <dl className="grid gap-2 text-xs sm:grid-cols-2">
      {entries.map(([key, value]) => (
        <div key={key}>
          <dt className="font-medium text-muted-foreground">{key}</dt>
          <dd className="mt-0.5 break-words">{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function createPatchFromCreateArgs(input: unknown) {
  const source = objectInput(input);
  const patch: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(source)) {
    if (key !== "humanSummary" && key !== "email" && value !== undefined) {
      patch[key] = value;
    }
  }

  return patch;
}

function iconForTool(tool: string) {
  const className = "size-4 text-muted-foreground";

  if (tool === "create_lead") {
    return <FilePlus2 className={className} />;
  }

  if (tool === "add_activity") {
    return <Activity className={className} />;
  }

  return <PencilLine className={className} />;
}

function toolLabel(tool: string) {
  if (tool === "create_lead") return "Create lead";
  if (tool === "add_activity") return "Add activity";
  return "Update lead";
}

function formatCountdown(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function objectInput(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  return input as Record<string, unknown>;
}

function readString(input: unknown, key: string) {
  const value = objectInput(input)[key];

  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function formatValue(value: unknown) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}
