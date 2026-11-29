"use client";

import { useParams } from "next/navigation";
import AdminUserProfileView from "@/components/views/AdminUserProfileView";

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>();
  return <AdminUserProfileView id={id} />;
}
