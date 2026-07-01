const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
});

const BRL_COMPACT = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** cents → "R$ 1.234,56" */
export function formatMoney(cents: number): string {
  return BRL.format(cents / 100);
}

/** cents → "R$ 12,5 mi" for headline figures */
export function formatMoneyCompact(cents: number): string {
  return BRL_COMPACT.format(cents / 100);
}

/** cents → "+R$ 1.234,56" / "−R$ 1.234,56" with explicit sign */
export function formatMoneySigned(cents: number): string {
  if (cents > 0) return `+${formatMoney(cents)}`;
  if (cents < 0) return `−${formatMoney(-cents)}`;
  return formatMoney(0);
}

/** basis points → "4,00%" */
export function formatBps(bps: number, digits = 2): string {
  return `${(bps / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

/** fraction (0.25) → "25,0%" */
export function formatPct(fraction: number, digits = 1): string {
  return `${(fraction * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

/** "R$ 1.234,56" / "1234,56" / "1,234.56" → cents */
export function parseMoneyInput(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const cleaned = trimmed
    .replace(/[^\d,.-]/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const num = Number.parseFloat(cleaned);
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function formatDate(value: string | Date): string {
  if (typeof value === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("pt-BR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-04-01" → "abril de 2026" */
export function formatMonth(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(value);
  if (!m) return value;
  const month = MONTHS_PT[Number(m[2]) - 1] ?? "";
  return `${month} de ${m[1]}`;
}

/** "2026-04-01" → "abr/26" */
export function formatMonthShort(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(value);
  if (!m) return value;
  const month = (MONTHS_PT[Number(m[2]) - 1] ?? "").slice(0, 3);
  return `${month}/${m[1].slice(2)}`;
}

export function todayISO(): string {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
}

/** First day of the current month, "YYYY-MM-01". */
export function currentMonthISO(): string {
  return `${todayISO().slice(0, 7)}-01`;
}
