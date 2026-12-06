// Centrální nastavení hubu.
// Hodnoty z env se čtou až za běhu (v Kubernetes je nastaví Deployment, na Macu .env.local).

/** Jak často se stránka sama obnoví (sekundy). */
export const REFRESH_SECONDS = 20;

/** Časová zóna pro zobrazení časů (v kontejneru je jinak UTC). */
export const TIME_ZONE = "Europe/Prague";

/** Prahy pro barvy: od `warn` žlutá, od `crit` červená. */
export const THRESHOLDS = {
  temp: { warn: 70, crit: 80 }, // °C – Pi 4 začíná kolem 80 °C throttlovat
  cpu: { warn: 70, crit: 90 }, // %
  ram: { warn: 75, crit: 90 }, // %
  disk: { warn: 75, crit: 90 }, // %
} as const;

export type ThresholdMetric = keyof typeof THRESHOLDS;

/** Okno a krok pro malé grafy v přehledu a pro grafy v detailu nodu. */
export const HISTORY = {
  overview: { rangeSeconds: 60 * 60, stepSeconds: 60 }, // 1 h po minutě
  detail: { rangeSeconds: 6 * 60 * 60, stepSeconds: 180 }, // 6 h po 3 minutách
} as const;

/** Adresa Promethea. Výchozí je služba uvnitř clusteru. */
export function prometheusUrl(): string {
  return (
    process.env.PROMETHEUS_URL ??
    "http://monitoring-kube-prometheus-prometheus.monitoring.svc:9090"
  );
}

/**
 * Prefix pro odkazy na Ingressy bez hostu.
 * V clusteru prázdný (odkazy jsou relativní, např. /grafana/).
 * Při vývoji na Macu běží hub na localhostu, proto tam dáme http://node1.
 */
export function ingressBaseUrl(): string {
  return (process.env.HUB_INGRESS_BASE_URL ?? "").replace(/\/+$/, "");
}
