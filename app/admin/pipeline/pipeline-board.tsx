"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  LEAD_STATUSES,
  statusBadgeClass,
  statusLabel,
  type LeadStatus,
} from "@/convex/leadStatus";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Lead = Doc<"leads">;

const ACTIVE_STATUSES = LEAD_STATUSES.filter((status) => status !== "closed_lost");

export function PipelineBoard() {
  const [showLost, setShowLost] = useState(false);
  const leads = useQuery(api.leads.listLeads, { limit: 200 });

  const columns = useMemo(() => {
    const statuses: LeadStatus[] = showLost
      ? [...LEAD_STATUSES]
      : [...ACTIVE_STATUSES];
    const buckets = new Map<LeadStatus, Lead[]>();
    for (const status of statuses) buckets.set(status, []);

    if (leads) {
      for (const lead of leads as Lead[]) {
        const bucket = buckets.get(lead.status as LeadStatus);
        if (bucket) bucket.push(lead);
      }
      for (const bucket of buckets.values()) {
        bucket.sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0));
      }
    }

    return statuses.map((status) => ({
      status,
      leads: buckets.get(status) ?? [],
    }));
  }, [leads, showLost]);

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Pipeline</CardTitle>
            <CardDescription>
              Lead flow from first contact to engaged partner. Move cards to
              change status — every change writes to the audit log.
            </CardDescription>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showLost}
              onChange={(event) => setShowLost(event.target.checked)}
              className="size-4 rounded border-input"
            />
            Show closed · lost
          </label>
        </div>
      </CardHeader>
      <CardContent>
        {leads === undefined ? (
          <PipelineSkeleton />
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {columns.map((column) => (
              <PipelineColumn
                key={column.status}
                status={column.status}
                leads={column.leads}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PipelineColumn({
  status,
  leads,
}: {
  status: LeadStatus;
  leads: Lead[];
}) {
  return (
    <div className="flex min-h-[200px] w-[280px] shrink-0 flex-col rounded-md border bg-muted/20 p-3">
      <div className="mb-3 flex items-center justify-between">
        <Badge variant="outline" className={cn("font-medium", statusBadgeClass(status))}>
          {statusLabel(status)}
        </Badge>
        <span className="text-xs text-muted-foreground">{leads.length}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        {leads.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
            No leads
          </p>
        ) : (
          leads.map((lead) => <PipelineCard key={lead._id} lead={lead} />)
        )}
      </div>
    </div>
  );
}

function PipelineCard({ lead }: { lead: Lead }) {
  const updateLead = useMutation(api.leads.updateLead);

  const moveTo = async (nextStatus: LeadStatus) => {
    try {
      await updateLead({ leadId: lead._id, patch: { status: nextStatus } });
      toast.success(`Moved to ${statusLabel(nextStatus)}.`);
    } catch {
      toast.error("Unable to move lead.");
    }
  };

  const headline = lead.name || lead.company || lead.email || "Unnamed lead";
  const secondary =
    lead.name && lead.company
      ? lead.company
      : lead.email && lead.email !== headline
      ? lead.email
      : "";

  return (
    <article className="rounded-md border bg-card p-3 text-sm shadow-sm">
      <div className="mb-1 flex items-start justify-between gap-2">
        <Link
          href={`/admin/leads/${lead._id}`}
          className="font-medium leading-tight hover:underline"
        >
          {headline}
        </Link>
        <Badge variant="outline" className="tabular-nums">
          {lead.score}
        </Badge>
      </div>
      {secondary ? (
        <p className="truncate text-xs text-muted-foreground">{secondary}</p>
      ) : null}
      {lead.lastActivityAt ? (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Last activity {formatDate(lead.lastActivityAt)}
        </p>
      ) : null}
      <div className="mt-3 flex items-center justify-between">
        <MoveDropdown currentStatus={lead.status as LeadStatus} onMove={moveTo} />
        <Link
          href={`/admin/leads/${lead._id}`}
          className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          Open
        </Link>
      </div>
    </article>
  );
}

function MoveDropdown({
  currentStatus,
  onMove,
}: {
  currentStatus: LeadStatus;
  onMove: (next: LeadStatus) => Promise<void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs">
          Move
          <ChevronDown className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {LEAD_STATUSES.filter((status) => status !== currentStatus).map((status) => (
          <DropdownMenuItem key={status} onSelect={() => void onMove(status)}>
            {statusLabel(status)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PipelineSkeleton() {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {Array.from({ length: 6 }).map((_, columnIndex) => (
        <div
          key={columnIndex}
          className="flex w-[280px] shrink-0 flex-col gap-2 rounded-md border bg-muted/20 p-3"
        >
          <Skeleton className="h-5 w-32" />
          {Array.from({ length: 2 }).map((__, cardIndex) => (
            <Skeleton key={cardIndex} className="h-20 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

export type { Lead };
