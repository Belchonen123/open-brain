import { Card, CardContent } from "@/components/ui/card";

export default function AdminPage() {
  return (
    <Card className="min-h-[320px] border-border/80 shadow-none">
      <CardContent className="flex h-full min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Select an admin section from the sidebar.
      </CardContent>
    </Card>
  );
}
