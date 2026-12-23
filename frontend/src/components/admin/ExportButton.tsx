"use client";

import { Download } from "lucide-react";
import { ActionButton } from "@/components/admin/ActionButton";

export function ExportButton({ onClick, label = "Export CSV" }: { onClick: () => void; label?: string }) {
  return (
    <ActionButton onClick={onClick} tone="outline" className="h-10">
      <Download size={14} />
      {label}
    </ActionButton>
  );
}
