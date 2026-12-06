import { TIME_ZONE } from "./config";

// Pevná mezera mezi číslem a jednotkou, aby se "42 %" nerozdělilo na dva řádky.
const NBSP = " ";

function ok(v: number | undefined): v is number {
  return v !== undefined && Number.isFinite(v);
}

export function fmtPct(v?: number): string {
  return ok(v) ? `${Math.round(v)}${NBSP}%` : "—";
}

export function fmtTemp(v?: number): string {
  return ok(v) ? `${v.toFixed(1)}${NBSP}°C` : "—";
}

export function fmtWatts(v?: number): string {
  return ok(v) ? `${v.toFixed(1)}${NBSP}W` : "—";
}

export function fmtVolts(v?: number): string {
  return ok(v) ? `${v.toFixed(1)}${NBSP}V` : "—";
}

export function fmtGHz(hz?: number): string {
  return ok(hz) ? `${(hz / 1e9).toFixed(1)}${NBSP}GHz` : "—";
}

/** Velikost v binárních jednotkách (GiB), jak je zvykem u RAM a disků. */
export function fmtBytes(v?: number): string {
  if (!ok(v)) return "—";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let n = v;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)}${NBSP}${units[i]}`;
}

/** Přenosová rychlost v dekadických jednotkách (kB/s, MB/s). */
export function fmtRate(v?: number): string {
  if (!ok(v)) return "—";
  const units = ["B/s", "kB/s", "MB/s", "GB/s"];
  let n = v;
  let i = 0;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)}${NBSP}${units[i]}`;
}

/** Délka trvání: "12d 4h", "5h 12m", "42m", "30s". */
export function fmtDuration(seconds?: number): string {
  if (!ok(seconds) || seconds < 0) return "—";
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d${NBSP}${h}h`;
  if (h > 0) return `${h}h${NBSP}${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/** Stáří od daného okamžiku. */
export function fmtAge(from: Date | undefined, now: number): string {
  if (!from) return "—";
  return fmtDuration((now - from.getTime()) / 1000);
}

export function fmtTime(d: Date): string {
  return d.toLocaleTimeString("cs-CZ", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function fmtDateTime(d?: Date): string {
  if (!d) return "—";
  return d.toLocaleString("cs-CZ", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** České skloňování podle počtu: 1 pod, 2 pody, 5 podů. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

/** Čitelná zpráva z jakékoli chyby, zkrácená na rozumnou délku. */
export function errorMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.length > 300 ? `${msg.slice(0, 300)}…` : msg;
}
