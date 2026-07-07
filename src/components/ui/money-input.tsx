"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A masked input for BRL amounts. As you type, the value is formatted with
 * pt-BR grouping and two decimals ("12.500.000,00") — digits fill in from the
 * right, cents-first. The formatted string is submitted as-is and the server
 * parses it with parseMoneyInput.
 */

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Read only the digits and interpret them as an integer number of cents. */
function digitsToCents(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

type MoneyInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> & {
  /** Initial amount in reais (number or numeric string), e.g. 12500000 or "1234.56". */
  defaultValue?: string | number;
};

export const MoneyInput = React.forwardRef<HTMLInputElement, MoneyInputProps>(
  ({ className, defaultValue, ...props }, ref) => {
    const initial = React.useMemo(() => {
      if (defaultValue === undefined || defaultValue === null || defaultValue === "") {
        return "";
      }
      const num =
        typeof defaultValue === "number"
          ? defaultValue
          : Number.parseFloat(String(defaultValue).replace(",", "."));
      if (Number.isNaN(num)) return "";
      return formatCents(Math.round(num * 100));
    }, [defaultValue]);

    const [display, setDisplay] = React.useState(initial);

    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">
          R$
        </span>
        <input
          ref={ref}
          value={display}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0,00"
          onChange={(e) => {
            const raw = e.target.value;
            if (raw.trim() === "") {
              setDisplay("");
              return;
            }
            setDisplay(formatCents(digitsToCents(raw)));
          }}
          className={cn(
            "tnum h-9 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-right text-sm text-ink shadow-sm transition-colors",
            "placeholder:text-ink-faint focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
            className
          )}
          {...props}
        />
      </div>
    );
  }
);
MoneyInput.displayName = "MoneyInput";
