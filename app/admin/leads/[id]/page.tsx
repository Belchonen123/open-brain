import { LeadDetail } from "@/app/admin/leads/[id]/lead-detail";

export default async function AdminLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <LeadDetail leadId={id} />;
}
