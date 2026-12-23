"use client";

import { X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils/cn";

/**
 * Renders popups straight into <body>, so they always cover the whole screen
 * (sidebar included) whatever page container they are declared in, and stops
 * the page behind them from scrolling.
 */
// Open popups, innermost last: Escape closes only the one on top (a decision
// dialog opened from a side panel closes first, the panel stays).
const openPopups: symbol[] = [];

function PopupPortal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const closeRef = React.useRef(onClose);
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

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="p-2 -mr-2 -mt-1 text-gray-400 hover:text-luxury-black transition-colors cursor-pointer"
      aria-label="Close"
    >
      <X size={20} strokeWidth={1.5} />
    </button>
  );
}

/** Side panel for a record's full details (company, listing). */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = "max-w-4xl",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <PopupPortal onClose={onClose}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: Escape closes it too (PopupPortal) */}
      <div
        className="fixed inset-0 z-[200] flex justify-end bg-black/50 backdrop-blur-sm animate-overlay-in"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          className={cn("h-full w-full bg-white shadow-2xl flex flex-col animate-panel-in font-satoshi", width)}
        >
          <div className="px-8 pt-8 pb-6 border-b border-gray-100 flex items-start justify-between gap-6 shrink-0">
            <div className="min-w-0">
              <h2 className="text-3xl font-serif text-luxury-black truncate">{title}</h2>
              {subtitle && <div className="text-sm text-gray-500 mt-2">{subtitle}</div>}
            </div>
            <CloseButton onClose={onClose} />
          </div>
          <div className="flex-1 overflow-y-auto px-8 py-6">{children}</div>
          {footer && <div className="px-8 py-5 border-t border-gray-100 bg-white shrink-0">{footer}</div>}
        </div>
      </div>
    </PopupPortal>
  );
}

/** Centred dialog used for every confirmation and short form. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <PopupPortal onClose={onClose}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: Escape closes it too (PopupPortal) */}
      <div
        className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-overlay-in"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          className={cn(
            "bg-white w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 animate-dialog-in font-satoshi",
            width,
          )}
        >
          <div className="px-8 pt-8 pb-5 flex items-start justify-between gap-6 shrink-0">
            <div className="min-w-0">
              <h3 className="text-2xl font-serif text-luxury-black">{title}</h3>
              {description && <div className="text-sm text-gray-500 mt-2 leading-relaxed">{description}</div>}
            </div>
            <CloseButton onClose={onClose} />
          </div>
          {children && <div className="px-8 pb-2 overflow-y-auto">{children}</div>}
          {footer && (
            <div className="px-8 py-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3 shrink-0">{footer}</div>
          )}
        </div>
      </div>
    </PopupPortal>
  );
}
