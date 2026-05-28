import { DocumentDetail } from "@/app/admin/documents/[id]/document-detail";

export default async function AdminDocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <DocumentDetail documentId={id} />;
}
