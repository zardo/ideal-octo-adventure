import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A text input for BRL amounts. The raw string is submitted as-is; the server
 * parses it with parseMoneyInput. Accepts "1.234,56", "1234.56", "12500000".
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <div className="relative">
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">
      R$
    </span>
    <input
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      className={cn(
        "tnum h-9 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-right text-sm text-ink shadow-sm transition-colors",
        "placeholder:text-ink-faint focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
        className
      )}
      {...props}
    />
  </div>
));
MoneyInput.displayName = "MoneyInput";
