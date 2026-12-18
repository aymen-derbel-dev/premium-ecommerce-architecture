import type { ReactNode } from "react";
import { Compass } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "atelier-grid-bg flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface-muted/60 p-10 text-center shadow-[var(--shadow-soft)]",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface shadow-sm">
        <Compass className="h-5 w-5 text-accent" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold text-foreground">{title}</h2>
        {description ? (
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
