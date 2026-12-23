import type React from "react";

/** Opens a clickable table row from the keyboard (Enter or Space). */
export function onRowKey(e: React.KeyboardEvent, open: () => void) {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  open();
}
