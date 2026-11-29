"use client";

import { useParams } from "next/navigation";
import AdminCompany360View from "@/components/views/AdminCompany360View";

export default function Company360Page() {
  const { id } = useParams<{ id: string }>();
  return <AdminCompany360View id={id} />;
}
