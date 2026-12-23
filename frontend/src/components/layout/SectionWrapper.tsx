import type { CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";

type SectionWrapperProps = {
  children: React.ReactNode;
  bg?: CSSProperties["backgroundColor"];
  borderTop?: boolean;
};

export default function SectionWrapper({ children, bg = "", borderTop = false }: SectionWrapperProps) {
  return (
    <section className={cn(bg, borderTop ? "border-t-2 border-t-gray-300" : "")}>
      <div className="page-container">{children}</div>
    </section>
  );
}
