"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Open popups, innermost last: Escape closes only the one on top (a decision
// dialog opened from a side panel closes first, the panel stays).
const openPopups: symbol[] = [];

/**
 * Renders popups straight into <body>, so they always cover the whole screen
 * (sidebar included) whatever page container they are declared in, and stops
 * the page behind them from scrolling.
 */
export default function PopupPortal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    setMounted(true);
    const id = Symbol("popup");
    openPopups.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openPopups[openPopups.length - 1] === id) closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      openPopups.splice(openPopups.indexOf(id), 1);
      if (openPopups.length === 0) document.body.style.overflow = "";
    };
  }, []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}
