// Drobné stavební kostky UI, které se opakují napříč stránkami.

import type { ReactNode } from "react";
import { errorMessage } from "@/lib/format";
import { BADGE, DOT, FILL, type Level } from "@/lib/status";

/** Barevná tečka stavu. */
export function Dot({ level, title }: { level: Level; title?: string }) {
  return (
    <span
      title={title}
      className={`inline-block size-2 shrink-0 rounded-full ${DOT[level]}`}
      aria-hidden={title ? undefined : true}
    />
  );
}

/** Malý štítek, např. "podpětí" nebo "server". */
export function Badge({
  level = "none",
  title,
  children,
}: {
  level?: Level;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-block rounded-sm border px-1 text-[11px] leading-4 ${BADGE[level]}`}
    >
      {children}
    </span>
  );
}

/** Vodorovný ukazatel zaplnění (0–100 %). */
export function Meter({ value, level, className = "w-12" }: { value?: number; level: Level; className?: string }) {
  const width = Math.max(0, Math.min(100, value ?? 0));
  return (
    <span className={`relative inline-block h-1.5 overflow-hidden rounded-sm bg-line align-middle ${className}`}>
      <span className={`absolute inset-y-0 left-0 ${FILL[level]}`} style={{ width: `${width}%` }} />
    </span>
  );
}

/** Zástupný obsah, než dorazí data. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-4 animate-pulse rounded-sm bg-line/60" />
      ))}
    </div>
  );
}

/** Chybová hláška, když některý zdroj dat neodpovídá. Zbytek stránky běží dál. */
export function ErrorBox({ source, error }: { source: string; error: unknown }) {
  return (
    <div className="rounded-sm border border-crit/40 bg-crit/10 px-3 py-2 text-xs text-crit">
      <div>{source}: nedostupné</div>
      <div className="mt-1 break-words text-crit/80">{errorMessage(error)}</div>
    </div>
  );
}

/** Prázdný stav. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted">{children}</p>;
}
