"use client";

import { useQuery } from "convex/react";
import { Activity, BarChart3, Clock, DollarSign, MessageSquare } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { api } from "@/convex/_generated/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function MetricsDashboard() {
  const metrics = useQuery(api.retrieval.metrics30Days);
  const leadsBySource = useQuery(api.retrieval.leadsBySource30Days);
  const totals = metrics?.totals;

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 items-center justify-center rounded-md border bg-card">
              <BarChart3 className="size-4" />
            </div>
            <div>
              <CardTitle>Metrics</CardTitle>
              <CardDescription>
                Chat, retrieval, latency, and estimated model spend over the
                last 30 days.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Conversations"
          value={totals?.conversations}
          icon={MessageSquare}
        />
        <MetricTile
          label="Messages"
          value={totals?.messages}
          icon={Activity}
        />
        <MetricTile
          label="Retrievals"
          value={totals?.retrievals}
          icon={BarChart3}
        />
        <MetricTile
          label="Token spend"
          value={
            totals ? `$${totals.tokenSpendEstimateUsd.toFixed(4)}` : undefined
          }
          icon={DollarSign}
        />
        <MetricTile
          label="Avg retrieval latency"
          value={
            totals ? `${totals.avgRetrievalLatencyMs.toLocaleString()} ms` : undefined
          }
          icon={Clock}
        />
        <MetricTile
          label="Avg generation latency"
          value={
            totals ? `${totals.avgGenerationLatencyMs.toLocaleString()} ms` : undefined
          }
          icon={Clock}
        />
        <MetricTile
          label="Input tokens"
          value={totals?.inputTokens}
          icon={Activity}
        />
        <MetricTile
          label="Output tokens"
          value={totals?.outputTokens}
          icon={Activity}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="Messages by day"
          description="User and assistant messages captured in the last 30 days."
          data={metrics?.daily}
          dataKey="messages"
          fill="var(--chart-1)"
        />
        <ChartCard
          title="Retrievals by day"
          description="Hybrid search events, including live partial retrieval."
          data={metrics?.daily}
          dataKey="retrievals"
          fill="var(--chart-2)"
        />
      </div>

      <Card className="border-border/80 shadow-none">
        <CardHeader>
          <CardTitle>Leads by source</CardTitle>
          <CardDescription>
            New leads in the last 30 days, attributed via the ?ref= param.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leadsBySource ? (
            leadsBySource.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No leads captured in the last 30 days yet.
              </p>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leadsBySource}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="source" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )
          ) : (
            <Skeleton className="h-72 w-full" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number | string | undefined;
  icon: typeof Activity;
}) {
  return (
    <Card className="border-border/80 shadow-none">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          {value === undefined ? (
            <Skeleton className="mt-3 h-6 w-24" />
          ) : (
            <p className="mt-2 font-mono text-2xl font-semibold">
              {typeof value === "number" ? value.toLocaleString() : value}
            </p>
          )}
        </div>
        <Icon className="size-4 text-muted-foreground" />
      </CardContent>
    </Card>
  );
}

function ChartCard({
  title,
  description,
  data,
  dataKey,
  fill,
}: {
  title: string;
  description: string;
  data: Array<{ date: string; messages: number; retrievals: number }> | undefined;
  dataKey: "messages" | "retrievals";
  fill: string;
}) {
  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {data ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey={dataKey} fill={fill} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Skeleton className="h-72 w-full" />
        )}
      </CardContent>
    </Card>
  );
}
