"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, ChevronDown, Link2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  LEAD_STATUSES,
  statusBadgeClass,
  statusLabel as leadStatusLabel,
} from "@/convex/leadStatus";

type Lead = Doc<"leads"> & { activityCount?: number };
type LeadStatus = Lead["status"];
type LeadFilter = LeadStatus | "all";

const leadStatuses = LEAD_STATUSES;
const leadFilters: Array<{ label: string; value: LeadFilter }> = [
  { label: "All", value: "all" },
  ...LEAD_STATUSES.map((status) => ({ label: leadStatusLabel(status), value: status })),
];

const editableFields = [
  { key: "name", label: "Name", multiline: false },
  { key: "email", label: "Email", multiline: false },
  { key: "company", label: "Company", multiline: false },
  { key: "projectType", label: "Project type", multiline: false },
  { key: "budgetSignal", label: "Budget signal", multiline: false },
  { key: "interest", label: "Interest", multiline: true },
  { key: "notes", label: "Notes", multiline: true },
] as const;

type LeadDraft = Record<(typeof editableFields)[number]["key"], string>;

export function LeadsTable() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<LeadFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState<Id<"leads"> | null>(
    null,
  );
  const leads = useQuery(
    api.leads.listLeads,
    statusFilter === "all"
      ? { limit: 100 }
      : { status: statusFilter, limit: 100 },
  );

  const sourceOptions = useMemo(() => {
    if (!leads) return ["all"] as string[];
    const set = new Set<string>(["all"]);
    for (const lead of leads as Lead[]) {
      set.add(lead.source ?? "direct");
    }
    return Array.from(set);
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!leads) {
      return [];
    }

    return (leads as Lead[]).filter((lead) => {
      if (
        sourceFilter !== "all" &&
        (lead.source ?? "direct") !== sourceFilter
      ) {
        return false;
      }
      if (!normalizedSearch) return true;
      return [lead.name, lead.email, lead.company]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(normalizedSearch));
    });
  }, [leads, search, sourceFilter]);

  const selectedLead =
    leads?.find((lead: Lead) => lead._id === selectedLeadId) ?? null;
  const copyPortfolioLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success("Portfolio link copied.");
    } catch {
      toast.error("Unable to copy link.");
    }
  };

  return (
    <>
      <Card className="border-border/80 shadow-none">
        <CardHeader className="gap-4">
          <div>
            <CardTitle>Leads</CardTitle>
            <CardDescription>
              Captured visitor intent, contact details, and qualification state.
            </CardDescription>
          </div>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {leadFilters.map((filter) => (
                  <Button
                    key={filter.value}
                    type="button"
                    variant={
                      statusFilter === filter.value ? "secondary" : "outline"
                    }
                    size="sm"
                    onClick={() => setStatusFilter(filter.value)}
                  >
                    {filter.label}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase text-muted-foreground">
                  Source
                </span>
                {sourceOptions.map((source) => (
                  <Button
                    key={source}
                    type="button"
                    variant={sourceFilter === source ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => setSourceFilter(source)}
                  >
                    {source === "all" ? "All" : source}
                  </Button>
                ))}
              </div>
            </div>
            <div className="relative w-full xl:w-80">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, company"
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Interest</TableHead>
                <TableHead>Project type</TableHead>
                <TableHead>Budget</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last activity</TableHead>
                <TableHead>Next follow-up</TableHead>
                <TableHead>Activities</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
            {leads === undefined ? (
                <LeadTableSkeleton />
              ) : filteredLeads.length > 0 ? (
                filteredLeads.map((lead: Lead) => (
                  <LeadRow
                    key={lead._id}
                    lead={lead}
                    onOpen={() => router.push(`/admin/leads/${lead._id}`)}
                    onPreview={() => setSelectedLeadId(lead._id)}
                  />
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={14} className="h-40">
                    <div className="flex flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
                      <p className="font-medium">
                        {search || statusFilter !== "all"
                          ? "No leads match this view."
                          : "No leads yet. Share your portfolio link and let the bot capture them."}
                      </p>
                      <p className="mt-1 max-w-md text-sm text-muted-foreground">
                        Visitor conversations can become CRM leads when people
                        share contact details or project interest.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-4 gap-2"
                        onClick={() => void copyPortfolioLink()}
                      >
                        <Link2 className="size-4" />
                        Copy portfolio link
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <LeadDetailSheet
        lead={selectedLead}
        open={selectedLeadId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLeadId(null);
          }
        }}
      />
    </>
  );
}

function LeadTableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <TableRow key={index}>
          {Array.from({ length: 13 }).map((__, cellIndex) => (
            <TableCell key={cellIndex}>
              <Skeleton
                className={cn(
                  "h-4",
                  cellIndex === 3 ? "w-48" : cellIndex === 7 ? "h-8 w-24" : "w-24",
                )}
              />
            </TableCell>
          ))}
          <TableCell className="text-right">
            <Skeleton className="ml-auto h-8 w-28" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function LeadRow({
  lead,
  onOpen,
  onPreview,
}: {
  lead: Lead;
  onOpen: () => void;
  onPreview: () => void;
}) {
  return (
    <TableRow
      className="cursor-pointer"
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <TableCell className="font-medium">{empty(lead.name)}</TableCell>
      <TableCell>{empty(lead.email)}</TableCell>
      <TableCell>{empty(lead.company)}</TableCell>
      <TableCell className="max-w-64 truncate">{empty(lead.interest)}</TableCell>
      <TableCell>{empty(lead.projectType)}</TableCell>
      <TableCell>{empty(lead.budgetSignal)}</TableCell>
      <TableCell>
        <ScoreBadge score={lead.score} />
      </TableCell>
      <TableCell>
        <Badge variant="outline">{lead.source ?? "direct"}</Badge>
      </TableCell>
      <TableCell onClick={(event) => event.stopPropagation()}>
        <StatusDropdown leadId={lead._id} status={lead.status} />
      </TableCell>
      <TableCell>{lead.lastActivityAt ? formatDate(lead.lastActivityAt) : "-"}</TableCell>
      <TableCell>
        <FollowUpBadge timestamp={lead.nextFollowUpAt} status={lead.status} />
      </TableCell>
      <TableCell>{lead.activityCount ?? 0}</TableCell>
      <TableCell>{formatDate(lead._creationTime)}</TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onPreview();
            }}
          >
            Preview
          </Button>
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
        </div>
      </TableCell>
    </TableRow>
  );
}

function StatusDropdown({
  leadId,
  status,
}: {
  leadId: Id<"leads">;
  status: LeadStatus;
}) {
  const updateLead = useMutation(api.leads.updateLead);

  const handleStatusChange = async (nextStatus: LeadStatus) => {
    try {
      await updateLead({
        leadId,
        patch: {
          status: nextStatus,
        },
      });
      toast.success("Lead status updated.");
    } catch {
      toast.error("Unable to update lead status.");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("gap-1", statusBadgeClass(status))}
        >
          {statusLabel(status)}
          <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {leadStatuses.map((leadStatus) => (
          <DropdownMenuItem
            key={leadStatus}
            onSelect={() => void handleStatusChange(leadStatus)}
          >
            {statusLabel(leadStatus)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LeadDetailSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const updateLead = useMutation(api.leads.updateLead);
  const conversationId =
    lead && !lead.conversationId.startsWith("manual:")
      ? (lead.conversationId as Id<"conversations">)
      : null;
  const messages = useQuery(
    api.chat.listMessages,
    conversationId ? { conversationId } : "skip",
  );
  const [draft, setDraft] = useState<LeadDraft>(createLeadDraft(null));
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(createLeadDraft(lead));
  }, [lead]);

  const saveLead = async () => {
    if (!lead) {
      return;
    }

    setIsSaving(true);

    try {
      await updateLead({
        leadId: lead._id,
        patch: {
          name: nullableString(draft.name),
          email: nullableString(draft.email),
          company: nullableString(draft.company),
          interest: nullableString(draft.interest),
          projectType: nullableString(draft.projectType),
          budgetSignal: nullableString(draft.budgetSignal),
          notes: nullableString(draft.notes),
        },
      });
      toast.success("Lead updated.");
    } catch {
      toast.error("Unable to update lead.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-hidden sm:max-w-6xl">
        <SheetHeader>
          <SheetTitle>{lead?.name || "Lead details"}</SheetTitle>
          <SheetDescription>
            Parsed lead fields and the conversation that created the record.
          </SheetDescription>
        </SheetHeader>

        {lead ? (
          <div className="grid min-h-0 flex-1 gap-4 px-4 pb-4 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)]">
            <ScrollArea className="min-h-0 rounded-md border bg-background">
              <div className="space-y-4 p-4">
                <div className="flex items-center justify-between gap-3">
                  <ScoreBadge score={lead.score} />
                  <StatusDropdown leadId={lead._id} status={lead.status} />
                </div>

                {editableFields.map((field) => (
                  <label key={field.key} className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      {field.label}
                    </span>
                    {field.multiline ? (
                      <Textarea
                        value={draft[field.key]}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            [field.key]: event.target.value,
                          }))
                        }
                        className="min-h-24 resize-none"
                      />
                    ) : (
                      <Input
                        value={draft[field.key]}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            [field.key]: event.target.value,
                          }))
                        }
                      />
                    )}
                  </label>
                ))}

                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void saveLead()}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save lead"}
                </Button>
              </div>
            </ScrollArea>

            <section className="flex min-h-0 flex-col rounded-md border bg-background">
              <div className="border-b p-4">
                <h3 className="font-medium">Conversation transcript</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Conversation ID {lead.conversationId}
                </p>
              </div>
              <ScrollArea className="min-h-0 flex-1">
                <div className="space-y-3 p-4">
                  {messages === undefined ? (
                    <div className="space-y-3">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <div key={index} className="rounded-md border p-3">
                          <div className="mb-3 flex justify-between gap-3">
                            <Skeleton className="h-5 w-20" />
                            <Skeleton className="h-4 w-24" />
                          </div>
                          <Skeleton className="mb-2 h-4 w-full" />
                          <Skeleton className="h-4 w-4/5" />
                        </div>
                      ))}
                    </div>
                  ) : messages.length > 0 ? (
                    messages.map((message: Doc<"messages">) => (
                      <article
                        key={message._id}
                        className={cn(
                          "rounded-md border p-3 text-sm",
                          message.role === "assistant"
                            ? "bg-muted/30"
                            : "bg-background",
                        )}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <Badge variant="secondary">
                            {message.role === "assistant"
                              ? "Assistant"
                              : "Visitor"}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(message._creationTime)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap leading-6">
                          {message.content}
                        </p>
                      </article>
                    ))
                  ) : (
                    <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                      <p className="font-medium text-foreground">
                        No messages were captured for this conversation.
                      </p>
                      <p className="mt-1">
                        Future visitor messages will appear here after the chat
                        is used.
                      </p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </section>
          </div>
        ) : (
          <div className="px-4 text-sm text-muted-foreground">
            Select a lead to inspect.
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "tabular-nums",
        score < 30 &&
          "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
        score >= 30 &&
          score <= 60 &&
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
        score > 60 &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
      )}
    >
      {score}
    </Badge>
  );
}

function FollowUpBadge({
  timestamp,
  status,
}: {
  timestamp?: number;
  status: LeadStatus;
}) {
  if (!timestamp) {
    return <span className="text-muted-foreground">-</span>;
  }

  const overdue =
    timestamp < Date.now() &&
    status !== "closed_won" &&
    status !== "closed_lost" &&
    status !== "closed";

  return (
    <Badge
      variant="outline"
      className={cn(
        "tabular-nums",
        overdue &&
          "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300",
      )}
    >
      {overdue ? "Overdue " : ""}
      {formatDate(timestamp)}
    </Badge>
  );
}

function createLeadDraft(lead: Lead | null): LeadDraft {
  return {
    name: lead?.name ?? "",
    email: lead?.email ?? "",
    company: lead?.company ?? "",
    interest: lead?.interest ?? "",
    projectType: lead?.projectType ?? "",
    budgetSignal: lead?.budgetSignal ?? "",
    notes: lead?.notes ?? "",
  };
}

function nullableString(value: string) {
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
}

function empty(value?: string) {
  return value && value.trim().length > 0 ? value : "-";
}

function statusLabel(status: LeadStatus) {
  return leadStatusLabel(status);
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
