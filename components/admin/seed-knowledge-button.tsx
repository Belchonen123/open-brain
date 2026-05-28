"use client";

import { useMutation } from "convex/react";
import { DatabaseZap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";

export function SeedKnowledgeButton() {
  const seedKnowledgeBase = useMutation(api.seed.seedKnowledgeBase);
  const [isSeeding, setIsSeeding] = useState(false);

  const handleSeed = async () => {
    setIsSeeding(true);

    try {
      const result = await seedKnowledgeBase();

      if (result.skipped) {
        toast.info("Seed knowledge base already exists.");
      } else {
        toast.success(`Knowledge base seed complete: queued ${result.inserted} documents.`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to seed documents.";
      toast.error(message);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <Button className="gap-2" disabled={isSeeding} onClick={handleSeed}>
      <DatabaseZap className="size-4" />
      {isSeeding ? "Queueing seed corpus..." : "Seed Knowledge Base"}
    </Button>
  );
}
