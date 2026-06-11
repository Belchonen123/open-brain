"use client";

import { useMutation, useQuery } from "convex/react";
import { Check, Clock, MessageSquare, Snail } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { statusBadgeClass, statusLabel } from "@/convex/leadStatus";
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

export function TodayView() {
  const data = useQuery(api.notifications.todayData);
  const markDone = useMutation(api.notifications.markFollowUpDone);
  const snooze = useMutation(api.notifications.snoozeFollowUp);

  if (data === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const handleDone = async (leadId: Id<"leads">) => {
    try {
      await markDone({ leadId });
      toast.success("Follow-up marked done.");
    } catch {
      toast.error("Unable to mark follow-up done.");
    }
  };

  const handleSnooze = async (leadId: Id<"leads">) => {
    try {
      await snooze({ leadId, days: 3 });
      toast.success("Snoozed 3 days.");
    } catch {
      toast.error("Unable to snooze follow-up.");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle>Today</CardTitle>
          <CardDescription>
            What needs your attention right now. Follow-ups due or overdue, new
            leads from the last 24 hours, and conversations without a captured
            lead.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="size-4" />
            Follow-ups due ({data.dueFollowUps.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.dueFollowUps.length === 0 ? (
            <p className="text-sm text-muted-foreground">All caught up.</p>
          ) : (
            data.dueFollowUps.map((lead) => (
              <div
                key={lead._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/leads/${lead._id}`}
                    className="font-medium hover:underline"
                  >
                    {lead.name || lead.email || "Unnamed lead"}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    <Badge
                      variant="outline"
                      className={cn("mr-2", statusBadgeClass(lead.status))}
                    >
                      {statusLabel(lead.status)}
                    </Badge>
                    Due{" "}
                    {lead.nextFollowUpAt
                      ? new Date(lead.nextFollowUpAt).toLocaleDateString()
                      : "—"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => void handleDone(lead._id)}
                  >
                    <Check className="size-3.5" />
                    Done
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => void handleSnooze(lead._id)}
                  >
                    <Snail className="size-3.5" />
                    Snooze 3d
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle>New leads · last 24h ({data.newLeads.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.newLeads.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No new leads in the last 24 hours.
            </p>
          ) : (
            data.newLeads.map((lead) => (
              <div
                key={lead._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
              >
                <div>
                  <Link
                    href={`/admin/leads/${lead._id}`}
                    className="font-medium hover:underline"
                  >
                    {lead.name || lead.email || "Unnamed lead"}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Score {lead.score} · source {lead.source ?? "direct"}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={statusBadgeClass(lead.status)}
                >
                  {statusLabel(lead.status)}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="size-4" />
            Conversations without a lead ({data.orphanConversations.length})
          </CardTitle>
          <CardDescription>
            Visitors who chatted in the last 24 hours but didn&apos;t share
            identifying info. Worth a look — there may be a lead hiding in the
            transcript.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.orphanConversations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Every recent conversation has a lead.
            </p>
          ) : (
            data.orphanConversations.slice(0, 10).map((conv) => (
              <Link
                key={conv._id}
                href={`/admin/conversations`}
                className="block rounded-md border p-3 hover:bg-muted/40"
              >
                <p className="text-sm font-medium">{conv.sessionId}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Last message {new Date(conv.lastMessageAt).toLocaleString()} ·
                  source {conv.source ?? "direct"}
                </p>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
