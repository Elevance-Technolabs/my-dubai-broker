import { Suspense } from "react";
import AdminDealsView from "@/components/views/AdminDealsView";

export default function AdminDealsPage() {
  // Suspense: the view reads ?deal= (notification links) from the URL.
  return (
    <Suspense>
      <AdminDealsView />
    </Suspense>
  );
}
