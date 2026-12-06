import { THRESHOLDS, type ThresholdMetric } from "./config";

/** Stav hodnoty: v pořádku, varování, kritické, nebo chybí data. */
export type Level = "ok" | "warn" | "crit" | "none";

const ORDER: Record<Level, number> = { none: 0, ok: 1, warn: 2, crit: 3 };

export function levelOf(metric: ThresholdMetric, value: number | undefined): Level {
  if (value === undefined || !Number.isFinite(value)) return "none";
  const t = THRESHOLDS[metric];
  if (value >= t.crit) return "crit";
  if (value >= t.warn) return "warn";
  return "ok";
}

/** Nejhorší z několika stavů (např. pro celý řádek). */
export function worst(...levels: Level[]): Level {
  return levels.reduce<Level>((a, b) => (ORDER[b] > ORDER[a] ? b : a), "none");
}

// Celé názvy tříd musí být v kódu vypsané doslova.
// Tailwind čte zdrojáky jako text a třídu poskládanou za běhu by nenašel.

/** Barva textu hodnoty. V pořádku = normální barva, barví se jen problémy. */
export const TEXT: Record<Level, string> = {
  ok: "text-fg",
  warn: "text-warn",
  crit: "text-crit",
  none: "text-muted",
};

/** Barva malých grafů. */
export const SPARK: Record<Level, string> = {
  ok: "text-accent/70",
  warn: "text-warn",
  crit: "text-crit",
  none: "text-muted",
};

/** Barva výplně (ukazatele, tečky). */
export const FILL: Record<Level, string> = {
  ok: "bg-accent/70",
  warn: "bg-warn",
  crit: "bg-crit",
  none: "bg-muted",
};

/** Barva stavové tečky (zelená = v pořádku). */
export const DOT: Record<Level, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  crit: "bg-crit",
  none: "bg-muted",
};

/** Barva štítku (odznaku). */
export const BADGE: Record<Level, string> = {
  ok: "border-ok/40 text-ok",
  warn: "border-warn/50 text-warn",
  crit: "border-crit/50 text-crit",
  none: "border-line text-muted",
};
