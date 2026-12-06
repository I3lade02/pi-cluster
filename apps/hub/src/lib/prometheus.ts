// Tenký klient pro Prometheus HTTP API.
// Dokumentace: https://prometheus.io/docs/prometheus/latest/querying/api/

import { prometheusUrl } from "./config";

/** Jedna hodnota jedné časové řady (výsledek okamžitého dotazu). */
export type Sample = { metric: Record<string, string>; value: number };

/** Celá časová řada (výsledek dotazu na rozsah). */
export type Series = { metric: Record<string, string>; values: [number, number][] };

type ApiResponse<T> =
  | { status: "success"; data: { resultType: string; result: T } }
  | { status: "error"; errorType: string; error: string };

const TIMEOUT_MS = 5000;

async function call<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, prometheusUrl());
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    throw new Error(`Prometheus na ${url.origin} neodpovídá (${(e as Error).message})`);
  }

  // Prometheus vrací JSON i u chyb dotazu. Když JSON nepřijde, je problém jinde (proxy, port-forward…).
  if (!res.headers.get("content-type")?.includes("json")) {
    throw new Error(`Prometheus vrátil HTTP ${res.status}`);
  }
  const body = (await res.json()) as ApiResponse<T>;
  if (body.status !== "success") throw new Error(`Prometheus: ${body.error}`);
  return body.data.result;
}

/** Okamžitý dotaz: aktuální hodnota pro každou časovou řadu. */
export async function query(expr: string): Promise<Sample[]> {
  const raw = await call<{ metric: Record<string, string>; value: [number, string] }[]>(
    "/api/v1/query",
    { query: expr },
  );
  return raw.map((r) => ({ metric: r.metric, value: Number(r.value[1]) }));
}

/** Dotaz na rozsah: hodnoty za posledních `rangeSeconds` s krokem `stepSeconds`. */
export async function queryRange(
  expr: string,
  rangeSeconds: number,
  stepSeconds: number,
): Promise<Series[]> {
  // Zarovnáme konec na celý krok, ať body grafu nepřeskakují při každém obnovení.
  const end = Math.floor(Date.now() / 1000 / stepSeconds) * stepSeconds;
  const start = end - rangeSeconds;
  const raw = await call<{ metric: Record<string, string>; values: [number, string][] }[]>(
    "/api/v1/query_range",
    { query: expr, start: String(start), end: String(end), step: String(stepSeconds) },
  );
  return raw.map((r) => ({
    metric: r.metric,
    values: r.values.map(([t, v]) => [t, Number(v)] as [number, number]),
  }));
}

/** Jméno nodu z labelů (node-exporter má `nodename`, kube-state-metrics `node`). */
function nodeOf(metric: Record<string, string>): string | undefined {
  return metric.nodename ?? metric.node;
}

/** Výsledek okamžitého dotazu jako mapa node → hodnota. */
export function byNode(samples: Sample[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of samples) {
    const node = nodeOf(s.metric);
    if (node) map.set(node, s.value);
  }
  return map;
}

/** Výsledek dotazu na rozsah jako mapa node → pole hodnot. */
export function seriesByNode(series: Series[]): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const s of series) {
    const node = nodeOf(s.metric);
    if (node) map.set(node, s.values.map(([, v]) => v));
  }
  return map;
}

/** První hodnota (pro dotazy typu sum(...), které vrací jedno číslo). */
export function scalar(samples: Sample[]): number | undefined {
  return samples[0]?.value;
}
