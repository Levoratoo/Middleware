import { type ReactNode } from "react";

type PageShellProps = {
  children: ReactNode;
};

export function PageShell({ children }: PageShellProps) {
  return (
    <div className="relative min-h-screen bg-app text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-radial" />
      <div className="pointer-events-none absolute inset-0 bg-noise" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
