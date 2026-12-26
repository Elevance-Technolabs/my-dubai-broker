import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { InlineSpinner } from "@/components/admin/Spinner";
import { cn } from "@/lib/utils/cn";

/**
 * The dropdown behind every select on the site: the browser's own list, with
 * our arrow set in from the edge and room for it beside the text.
 */
export function SelectBox({
  className,
  wrapperClassName,
  saving = false,
  disabled,
  ...props
}: ComponentProps<"select"> & {
  wrapperClassName?: string;
  /** Shows a spinner and locks the choice while it is being saved. */
  saving?: boolean;
}) {
  const iconClass = "absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none";
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select
        {...props}
        disabled={disabled || saving}
        aria-busy={saving || undefined}
        className={cn(
          "w-full cursor-pointer disabled:cursor-not-allowed",
          className,
          "appearance-none truncate pl-4 pr-10",
        )}
      />
      {saving ? (
        <InlineSpinner className={cn(iconClass, "text-luxury-gold")} />
      ) : (
        <ChevronDown size={14} className={cn(iconClass, "text-gray-500")} aria-hidden="true" />
      )}
    </div>
  );
}
