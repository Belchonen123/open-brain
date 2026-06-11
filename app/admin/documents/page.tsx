import { DocumentsTable } from "@/app/admin/documents/documents-table";
import { DocumentUploader } from "@/components/upload/document-uploader";

export default function AdminDocumentsPage() {
  return (
    <div className="space-y-6">
      <DocumentUploader />
      <DocumentsTable />
    </div>
  );
}
