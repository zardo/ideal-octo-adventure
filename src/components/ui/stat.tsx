import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "./card";

interface StatProps {
  label: string;
  value: string;
  sub?: React.ReactNode;
  tone?: "default" | "positive" | "negative" | "accent";
  icon?: React.ReactNode;
  className?: string;
}

const toneClass: Record<NonNullable<StatProps["tone"]>, string> = {
  default: "text-ink",
  positive: "text-[color:var(--color-positive)]",
  negative: "text-[color:var(--color-negative)]",
  accent: "text-accent-ink",
};

export function Stat({ label, value, sub, tone = "default", icon, className }: StatProps) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">{label}</p>
        {icon && <span className="text-ink-faint">{icon}</span>}
      </div>
      <p className={cn("tnum mt-2 text-2xl font-semibold tracking-tight", toneClass[tone])}>
        {value}
      </p>
      {sub && <div className="mt-1 text-xs text-ink-faint">{sub}</div>}
    </Card>
  );
}
