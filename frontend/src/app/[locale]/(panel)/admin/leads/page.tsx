import { Suspense } from "react";
import AdminLeadsView from "@/components/views/AdminLeadsView";

export default function AdminLeadsPage() {
  // Suspense: the view reads its starting filters from the URL (Overview cards).
  return (
    <Suspense>
      <AdminLeadsView />
    </Suspense>
  );
}
