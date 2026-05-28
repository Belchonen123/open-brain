import { currentUser } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { SeedKnowledgeButton } from "@/components/admin/seed-knowledge-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function AdminSeedPage() {
  const user = await currentUser();

  if (user?.publicMetadata?.role !== "admin") {
    notFound();
  }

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
        <CardContent>
          <SeedKnowledgeButton />
        </CardContent>
      </Card>
    </div>
  );
}
