import { FeedControls } from "@/components/admin/feed-controls";
import { ReseedCorpusButton } from "@/components/admin/reseed-corpus-button";
import { SeedKnowledgeButton } from "@/components/admin/seed-knowledge-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function AdminSeedPage() {
  return (
    <div className="flex flex-1 items-start justify-center px-6 py-16">
      <Card className="w-full max-w-2xl border-border/80 shadow-none">
        <CardHeader>
          <CardTitle>Seed Knowledge Base</CardTitle>
          <CardDescription>
            Queue the default Actualizer knowledge corpus for ingestion and
            embedding.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <SeedKnowledgeButton />
            <ReseedCorpusButton />
          </div>
          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              News feeds
            </p>
            <FeedControls />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
