import { Suspense } from "react";
import { Spinner } from "@/components/admin/Spinner";
import AdminAuditLogView from "@/components/views/AdminAuditLogView";

export default function AdminAuditLogPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AdminAuditLogView />
    </Suspense>
  );
}
