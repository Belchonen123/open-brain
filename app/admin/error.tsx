"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-xl border-border/80 shadow-none">
        <CardContent className="space-y-5 p-6">
          <div className="flex size-10 items-center justify-center rounded-md bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Admin view failed to load.</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The admin shell is still running. Retry this view, then check the
              local logs if the error repeats.
            </p>
          </div>
          <Button type="button" onClick={reset}>
            Retry admin view
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
