"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Bot,
  CalendarClock,
  Check,
  Clock,
  FileClock,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Tag,
  User,
  UserCog,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  LEAD_STATUSES,
  statusLabel as leadStatusLabel,
} from "@/convex/leadStatus";

type Lead = Doc<"leads">;
type LeadStatus = Lead["status"];
type ActivityKind = Doc<"leadActivities">["kind"];
type LeadPatch = {
  status?: LeadStatus;
  name?: string;
  email?: string;
  company?: string;
  interest?: string;
  projectType?: string;
  budgetSignal?: string;
  notes?: string;
  tags?: string[];
  nextFollowUpAt?: number;
  assignedTo?: string;
};

const leadStatuses: LeadStatus[] = [...LEAD_STATUSES] as LeadStatus[];
const activityKinds: ActivityKind[] = [
  "note",
  "email",
  "call",
  "status_change",
  "follow_up",
  "assignment",
  "model_update",
];

const editableFields = [
  { key: "name", label: "Name", multiline: false },
  { key: "email", label: "Email", multiline: false },
  { key: "company", label: "Company", multiline: false },
  { key: "projectType", label: "Project type", multiline: false },
  { key: "budgetSignal", label: "Budget signal", multiline: false },
  { key: "assignedTo", label: "Assigned to", multiline: false },
  { key: "interest", label: "Interest", multiline: true },
  { key: "notes", label: "Notes", multiline: true },
] as const;

type Draft = Record<(typeof editableFields)[number]["key"], string> & {
  status: LeadStatus;
  nextFollowUpAt: string;
  tags: string[];
};

export function LeadDetail({ leadId }: { leadId: string }) {
  const detail = useQuery(api.leadDetails.getLeadDetail, {
    leadId: leadId as Id<"leads">,
  });
  const proposeLeadUpdate = useMutation(api.leadDetails.proposeLeadUpdate);
  const confirmPendingWrite = useMutation(
    api.pendingWrites.confirmPendingWrite,
  );
  const rejectPendingWrite = useMutation(api.pendingWrites.rejectPendingWrite);
  const addActivityManual = useMutation(api.leadDetails.addActivityManual);
  const [draft, setDraft] = useState<Draft>(createDraft(null));
  const [tagInput, setTagInput] = useState("");
  const [pendingWriteId, setPendingWriteId] =
    useState<Id<"pendingWrites"> | null>(null);
  const [isStaging, setIsStaging] = useState(false);
  const [activityKind, setActivityKind] = useState<ActivityKind>("note");
  const [activityContent, setActivityContent] = useState("");
  const [isAddingActivity, setIsAddingActivity] = useState(false);

  useEffect(() => {
    setDraft(createDraft(detail?.lead ?? null));
    setPendingWriteId(null);
  }, [detail?.lead]);

  const groupedActivities = useMemo(
    () => groupActivitiesByDay(detail?.activities ?? []),
    [detail?.activities],
  );

  if (detail === undefined) {
    return <LeadDetailSkeleton />;
  }

  if (detail === null) {
    return (
      <Card className="border-border/80 shadow-none">
        <CardContent className="space-y-4 p-6">
          <p className="text-sm text-muted-foreground">Lead not found.</p>
          <Button asChild variant="outline">
            <Link href="/admin/leads">Back to leads</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { lead } = detail;
  const overdue =
    lead.nextFollowUpAt !== undefined &&
    lead.nextFollowUpAt < Date.now() &&
    lead.status !== "closed_won" &&
    lead.status !== "closed_lost" &&
    lead.status !== "closed";

  const stageUpdate = async () => {
    const patch = buildPatch(lead, draft);

    if (Object.keys(patch).length === 0) {
      toast.info("No lead changes to stage.");
      return;
    }

    setIsStaging(true);

    try {
      const pendingId = await proposeLeadUpdate({
        leadId: lead._id,
        patch,
        humanSummary: summarizePatch(patch),
      });
      setPendingWriteId(pendingId);
      toast.success("Lead update staged for confirmation.");
    } catch {
      toast.error("Unable to stage lead update.");
    } finally {
      setIsStaging(false);
    }
  };

  const confirmUpdate = async () => {
    if (!pendingWriteId) return;

    try {
      await confirmPendingWrite({ pendingWriteId });
      setPendingWriteId(null);
      toast.success("Lead updated.");
    } catch {
      toast.error("Unable to confirm the staged update.");
    }
  };

  const rejectUpdate = async () => {
    if (!pendingWriteId) return;

    try {
      await rejectPendingWrite({ pendingWriteId, reason: "Rejected on detail page" });
      setPendingWriteId(null);
      toast.success("Staged update rejected.");
    } catch {
      toast.error("Unable to reject the staged update.");
    }
  };

  const addTag = () => {
    const trimmed = tagInput.trim();

    if (!trimmed || draft.tags.includes(trimmed)) {
      setTagInput("");
      return;
    }

    setDraft((current) => ({
      ...current,
      tags: [...current.tags, trimmed],
    }));
    setTagInput("");
  };

  const saveActivity = async () => {
    const content = activityContent.trim();

    if (!content) {
      toast.error("Activity content is required.");
      return;
    }

    setIsAddingActivity(true);

    try {
      await addActivityManual({
        leadId: lead._id,
        kind: activityKind,
        content,
      });
      setActivityContent("");
      setActivityKind("note");
      toast.success("Activity added.");
    } catch {
      toast.error("Unable to add activity.");
    } finally {
      setIsAddingActivity(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="w-fit gap-2 px-0">
            <Link href="/admin/leads">
              <ArrowLeft className="size-4" />
              Leads
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {lead.name || lead.company || lead.email || "Untitled lead"}
            </h1>
            <ScoreBadge score={lead.score} />
            <Badge variant="secondary">{statusLabel(lead.status)}</Badge>
            {overdue ? (
              <Badge className="bg-red-600 text-white hover:bg-red-600">
                Overdue follow-up
              </Badge>
            ) : null}
          </div>
        </div>
        <AuditLogSheet auditLogs={detail.auditLogs} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        <Card className="border-border/80 shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Lead fields</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Status
              </span>
              <select
                value={draft.status}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    status: event.target.value as LeadStatus,
                  }))
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {leadStatuses.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(status)}
                  </option>
                ))}
              </select>
            </label>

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

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Next follow-up
              </span>
              <Input
                type="datetime-local"
                value={draft.nextFollowUpAt}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    nextFollowUpAt: event.target.value,
                  }))
                }
              />
            </label>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Tags
              </span>
              <div className="flex flex-wrap gap-2">
                {draft.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    <Tag className="size-3" />
                    {tag}
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          tags: current.tags.filter((item) => item !== tag),
                        }))
                      }
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Add tag"
                />
                <Button type="button" variant="outline" onClick={addTag}>
                  <Plus className="size-4" />
                </Button>
              </div>
            </div>

            {pendingWriteId ? (
              <div className="rounded-md border bg-muted/30 p-3">
                <p className="text-sm font-medium">Pending update staged</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Confirm to apply the audited write, or reject it.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1"
                    onClick={() => void confirmUpdate()}
                  >
                    <Check className="size-3.5" />
                    Confirm
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => void rejectUpdate()}
                  >
                    <X className="size-3.5" />
                    Reject
                  </Button>
                </div>
              </div>
            ) : null}

            <Button
              type="button"
              className="w-full"
              disabled={isStaging}
              onClick={() => void stageUpdate()}
            >
              {isStaging ? "Staging..." : "Stage changes"}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Activity timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-md border bg-muted/20 p-3">
              <div className="grid gap-3 md:grid-cols-[180px_minmax(0,1fr)_auto]">
                <select
                  value={activityKind}
                  onChange={(event) =>
                    setActivityKind(event.target.value as ActivityKind)
                  }
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {activityKinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {activityLabel(kind)}
                    </option>
                  ))}
                </select>
                <Textarea
                  value={activityContent}
                  onChange={(event) => setActivityContent(event.target.value)}
                  placeholder="Add note, call summary, follow-up, or assignment..."
                  className="min-h-20 resize-none bg-background"
                />
                <Button
                  type="button"
                  className="self-start"
                  disabled={isAddingActivity}
                  onClick={() => void saveActivity()}
                >
                  {isAddingActivity ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>

            <ScrollArea className="h-[760px] pr-3">
              <div className="space-y-6">
                {groupedActivities.length > 0 ? (
                  groupedActivities.map((group) => (
                    <section key={group.day} className="space-y-3">
                      <div className="sticky top-0 z-10 bg-card py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {group.day}
                      </div>
                      {group.activities.map((item) => (
                        <TimelineItem key={item._id} activity={item} />
                      ))}
                    </section>
                  ))
                ) : (
                  <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">
                      No activity has been recorded for this lead yet.
                    </p>
                    <p className="mt-1">
                      Add a note, call summary, or follow-up above to start the
                      timeline.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Conversation</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[820px] pr-3">
              <div className="space-y-3">
                {detail.messages.length > 0 ? (
                  detail.messages.map((message: Doc<"messages">) => (
                    <article
                      key={message._id}
                      className={cn(
                        "rounded-md border p-3 text-sm",
                        message.role === "assistant"
                          ? "bg-muted/30"
                          : "bg-background",
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <Badge variant="secondary">
                          {message.role === "assistant"
                            ? "Assistant"
                            : "Visitor"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(message._creationTime)}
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
                      No related conversation.
                    </p>
                    <p className="mt-1">
                      Manual leads and imported records may not have a chat
                      transcript attached.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function LeadDetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-72" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        <Card className="border-border/80 shadow-none">
          <CardContent className="space-y-4 p-5">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="border-border/80 shadow-none">
          <CardContent className="space-y-4 p-5">
            <Skeleton className="h-24 w-full" />
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-28 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card className="border-border/80 shadow-none">
          <CardContent className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TimelineItem({
  activity,
}: {
  activity: Doc<"leadActivities">;
}) {
  const Icon = iconForActivity(activity.kind);
  const isBot = activity.createdBy?.startsWith("bot:via:");

  return (
    <article className="grid grid-cols-[32px_minmax(0,1fr)] gap-3">
      <div className="flex size-8 items-center justify-center rounded-full border bg-background">
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="rounded-md border bg-background p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{activityLabel(activity.kind)}</Badge>
            <Badge variant={isBot ? "secondary" : "outline"} className="gap-1">
              {isBot ? <Bot className="size-3" /> : <UserCog className="size-3" />}
              {isBot ? "Bot mediated" : "Manual operator"}
            </Badge>
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDateTime(activity.occurredAt)}
          </span>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
          {activity.body ?? activity.summary}
        </p>
        {activity.createdBy ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Created by {activity.createdBy}
          </p>
        ) : null}
      </div>
    </article>
  );
}

function AuditLogSheet({
  auditLogs,
}: {
  auditLogs: Array<Doc<"auditLog">>;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <FileClock className="size-4" />
          View audit log
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-hidden sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Audit log</SheetTitle>
        </SheetHeader>
        <ScrollArea className="mt-4 h-[calc(100vh-96px)] pr-4">
          <div className="space-y-3">
            {auditLogs.length > 0 ? (
              auditLogs.map((entry) => (
                <article key={entry._id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{entry.action}</Badge>
                      <Badge variant={entry.proposedByModel ? "secondary" : "outline"}>
                        {entry.proposedByModel ? "Model proposed" : "Operator"}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  <DiffView before={entry.before} after={entry.after} />
                </article>
              ))
            ) : (
              <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                No audit rows have been recorded for this lead.
              </p>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function DiffView({ before, after }: { before: unknown; after: unknown }) {
  const rows = diffRows(before, after);

  if (rows.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        No field-level diff available.
      </p>
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-md border text-xs">
      <div className="grid grid-cols-[140px_1fr_1fr] bg-muted/50 font-medium">
        <div className="border-r p-2">Field</div>
        <div className="border-r p-2">Before</div>
        <div className="p-2">After</div>
      </div>
      {rows.map((row) => (
        <div key={row.key} className="grid grid-cols-[140px_1fr_1fr] border-t">
          <div className="border-r p-2 font-medium">{row.key}</div>
          <pre className="overflow-x-auto border-r p-2 whitespace-pre-wrap">
            {row.before}
          </pre>
          <pre className="overflow-x-auto p-2 whitespace-pre-wrap">
            {row.after}
          </pre>
        </div>
      ))}
    </div>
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
      Score {score}
    </Badge>
  );
}

function createDraft(lead: Lead | null): Draft {
  return {
    status: lead?.status ?? "new",
    name: lead?.name ?? "",
    email: lead?.email ?? "",
    company: lead?.company ?? "",
    projectType: lead?.projectType ?? "",
    budgetSignal: lead?.budgetSignal ?? "",
    assignedTo: lead?.assignedTo ?? "",
    interest: lead?.interest ?? "",
    notes: lead?.notes ?? "",
    nextFollowUpAt: lead?.nextFollowUpAt
      ? toDateTimeLocal(lead.nextFollowUpAt)
      : "",
    tags: lead?.tags ?? [],
  };
}

function buildPatch(lead: Lead, draft: Draft): LeadPatch {
  const patch: LeadPatch = {};
  const setString = (key: keyof Omit<LeadPatch, "tags" | "nextFollowUpAt" | "status">) => {
    const value = draft[key]?.trim() ?? "";
    const current = (lead[key] ?? "").trim();

    if (value !== current) {
      patch[key] = value;
    }
  };

  if (draft.status !== lead.status) patch.status = draft.status;

  for (const field of editableFields) {
    setString(field.key);
  }

  const nextFollowUpAt = draft.nextFollowUpAt
    ? new Date(draft.nextFollowUpAt).getTime()
    : undefined;

  if (nextFollowUpAt !== lead.nextFollowUpAt) {
    patch.nextFollowUpAt = nextFollowUpAt;
  }

  if (JSON.stringify(draft.tags) !== JSON.stringify(lead.tags ?? [])) {
    patch.tags = draft.tags;
  }

  return patch;
}

function summarizePatch(patch: LeadPatch) {
  const fields = Object.keys(patch).map((field) =>
    field === "nextFollowUpAt" ? "next follow-up" : field,
  );

  return `Update ${fields.join(", ")} on the lead.`;
}

function groupActivitiesByDay(activities: Array<Doc<"leadActivities">>) {
  const groups = new Map<string, Array<Doc<"leadActivities">>>();

  for (const activity of activities) {
    const day = new Intl.DateTimeFormat("en", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(activity.occurredAt));
    groups.set(day, [...(groups.get(day) ?? []), activity]);
  }

  return Array.from(groups, ([day, items]) => ({
    day,
    activities: items,
  }));
}

function diffRows(before: unknown, after: unknown) {
  const beforeObject = objectRecord(before);
  const afterObject = objectRecord(after);
  const keys = new Set([
    ...Object.keys(beforeObject),
    ...Object.keys(afterObject),
  ]);

  return Array.from(keys)
    .filter((key) => JSON.stringify(beforeObject[key]) !== JSON.stringify(afterObject[key]))
    .map((key) => ({
      key,
      before: stringifyValue(beforeObject[key]),
      after: stringifyValue(afterObject[key]),
    }));
}

function objectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringifyValue(value: unknown) {
  if (value === undefined) return "-";
  if (typeof value === "string") return value || "-";

  return JSON.stringify(value, null, 2) ?? "-";
}

function iconForActivity(kind: ActivityKind) {
  switch (kind) {
    case "email":
      return Mail;
    case "call":
      return Phone;
    case "follow_up":
      return CalendarClock;
    case "assignment":
      return User;
    case "status_change":
      return Clock;
    case "model_update":
      return Bot;
    default:
      return MessageSquare;
  }
}

function activityLabel(kind: ActivityKind) {
  return kind
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statusLabel(status: LeadStatus) {
  return leadStatusLabel(status);
}

function toDateTimeLocal(timestamp: number) {
  const date = new Date(timestamp);
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;

  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function formatDateTime(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
