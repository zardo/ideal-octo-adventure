import * as React from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface-muted/40 px-6 py-14 text-center",
        className
      )}
    >
      {icon && <div className="text-ink-faint">{icon}</div>}
      <div className="space-y-1">
        <p className="text-sm font-medium text-ink">{title}</p>
        {description && <p className="mx-auto max-w-sm text-sm text-ink-faint">{description}</p>}
      </div>
      {action}
    </div>
  );
}
