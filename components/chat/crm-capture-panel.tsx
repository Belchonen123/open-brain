"use client";

import { useMutation, useQuery } from "convex/react";
import { Building2, Mail, UsersRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useSessionId } from "@/lib/use-session-id";
import { trackEvent } from "@/lib/analytics";

export function CrmCapturePanel({ className }: { className?: string }) {
  const sessionId = useSessionId();
  const [conversationId, setConversationId] = useState<Id<"conversations">>();
  const getOrCreateConversation = useMutation(api.chat.getOrCreateConversation);
  const lead = useQuery(
    api.leads.getPublicLeadByConversation,
    conversationId ? { conversationId } : "skip",
  );

  useEffect(() => {
    setConversationId(undefined);
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || conversationId) {
      return;
    }

    void getOrCreateConversation({ sessionId }).then(setConversationId);
  }, [conversationId, getOrCreateConversation, sessionId]);

  const [trackedLeadId, setTrackedLeadId] = useState<string | null>(null);
  useEffect(() => {
    if (!lead || trackedLeadId === lead._id) return;
    trackEvent("lead_captured", { source: "chat", score: lead.score });
    setTrackedLeadId(lead._id);
  }, [lead, trackedLeadId]);

  return (
    <Card className={cn("border-border/80 shadow-none", className)}>
      <CardHeader className="border-b">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Live CRM capture</CardTitle>
            <CardDescription>
              Lead fields saved from the current conversation.
            </CardDescription>
          </div>
          {lead ? (
            <Badge variant="secondary" className="font-mono">
              {lead.score}/100
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {lead === undefined ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-14 rounded-md border bg-muted/30" />
            ))}
          </div>
        ) : lead ? (
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <CrmField
              icon={<UsersRound className="size-3.5" />}
              label="Name"
              value={lead.name}
            />
            <CrmField
              icon={<Mail className="size-3.5" />}
              label="Email"
              value={lead.email}
            />
            <CrmField
              icon={<Building2 className="size-3.5" />}
              label="Company"
              value={lead.company}
            />
            <CrmField label="Budget" value={lead.budgetSignal} />
            <CrmField label="Project" value={lead.projectType} wide />
            <CrmField label="Interest" value={lead.interest} wide />
            <div className="flex items-center gap-2 sm:col-span-2">
              <Badge variant="outline">{lead.status}</Badge>
              <span className="font-mono text-[11px] text-muted-foreground">
                lead {lead._id}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-dashed px-4 py-5 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">No lead saved yet.</p>
            <p className="mt-1">
              When a visitor shares their name, email, organization, or project
              interest, the saved CRM record appears here.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CrmField({
  label,
  value,
  icon,
  wide = false,
}: {
  label: string;
  value?: string;
  icon?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-md border bg-background px-2 py-1.5",
        wide && "sm:col-span-2",
      )}
    >
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 truncate font-medium">{value || "-"}</p>
    </div>
  );
}
