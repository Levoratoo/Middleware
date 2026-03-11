import { type ReactNode } from "react";
import { cn } from "../lib/utils";

type DataCardProps = {
  children: ReactNode;
  className?: string;
};

export function DataCard({ children, className }: DataCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft transition hover:-translate-y-px hover:scale-[1.01] hover:border-white/20 hover:bg-white/10",
        className
      )}
    >
      {children}
    </div>
  );
}
