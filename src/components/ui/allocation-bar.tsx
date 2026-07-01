import * as React from "react";

export interface AllocationSegment {
  label: string;
  pct: number; // 0..1
  hex: string;
}

/** A single stacked horizontal bar of allocation segments. */
export function AllocationBar({ segments }: { segments: AllocationSegment[] }) {
  const total = segments.reduce((s, x) => s + x.pct, 0) || 1;
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
      {segments.map((seg, i) => (
        <div
          key={i}
          style={{ width: `${(seg.pct / total) * 100}%`, backgroundColor: seg.hex }}
          title={`${seg.label} — ${(seg.pct * 100).toFixed(1)}%`}
        />
      ))}
    </div>
  );
}
