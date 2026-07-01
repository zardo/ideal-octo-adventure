import type { AssetClass } from "@/lib/supabase/types";

export interface AssetClassMeta {
  value: AssetClass;
  label: string;
  /** Tailwind classes for a small color chip / dot. */
  dot: string;
  /** Hex used for inline bar/segment fills. */
  hex: string;
}

// Ordered roughly from most defensive to most volatile — the order is reused
// for allocation bars and tables.
export const ASSET_CLASSES: AssetClassMeta[] = [
  { value: "caixa", label: "Caixa / Liquidez", dot: "bg-slate-400", hex: "#94a3b8" },
  { value: "renda_fixa_pos", label: "Renda Fixa Pós", dot: "bg-teal-500", hex: "#14b8a6" },
  { value: "renda_fixa_pre", label: "Renda Fixa Pré", dot: "bg-cyan-600", hex: "#0891b2" },
  { value: "renda_fixa_inflacao", label: "Renda Fixa Inflação", dot: "bg-sky-600", hex: "#0284c7" },
  { value: "multimercado", label: "Multimercado", dot: "bg-indigo-500", hex: "#6366f1" },
  { value: "fii", label: "Fundos Imobiliários", dot: "bg-violet-500", hex: "#8b5cf6" },
  { value: "acoes_br", label: "Ações Brasil", dot: "bg-fuchsia-500", hex: "#d946ef" },
  { value: "acoes_global", label: "Ações Global", dot: "bg-rose-500", hex: "#f43f5e" },
  { value: "internacional", label: "Internacional", dot: "bg-orange-500", hex: "#f97316" },
  { value: "previdencia", label: "Previdência", dot: "bg-amber-500", hex: "#f59e0b" },
  { value: "cripto", label: "Cripto", dot: "bg-yellow-500", hex: "#eab308" },
  { value: "outro", label: "Outro", dot: "bg-slate-300", hex: "#cbd5e1" },
];

const BY_VALUE = new Map(ASSET_CLASSES.map((a) => [a.value, a]));

export function assetClassMeta(value: AssetClass): AssetClassMeta {
  return BY_VALUE.get(value) ?? ASSET_CLASSES[ASSET_CLASSES.length - 1];
}

export const TAX_TREATMENTS = [
  { value: "isento", label: "Isento (LCI/LCA/FII/Poupança)" },
  { value: "regressivo_rf", label: "Regressivo RF (22,5%→15%)" },
  { value: "come_cotas", label: "Come-cotas (fundos)" },
  { value: "acoes_15", label: "Ações 15% (venda)" },
  { value: "previdencia", label: "Previdência (PGBL/VGBL)" },
  { value: "exterior", label: "Exterior / Carnê-leão" },
  { value: "outro", label: "Outro" },
];
