import type { ReactNode } from "react";

/** One line of a details list: its name and value. */
export function DetailRow({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-luxury-black text-right">{value || "—"}</dd>
    </div>
  );
}
