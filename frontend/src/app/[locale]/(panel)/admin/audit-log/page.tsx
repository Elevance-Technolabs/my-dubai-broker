import { Suspense } from "react";
import AdminAuditLogView from "@/components/views/AdminAuditLogView";
import { Spinner } from "@/components/admin/AdminUI";

export default function AdminAuditLogPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AdminAuditLogView />
    </Suspense>
  );
}
