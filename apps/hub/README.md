# hub

Centrální přehled domácího Pi clusteru: stav nodů, teploty, vytížení, pody, workloady,
události a odkazy na aplikace. Jen čtení.

- **Next.js 16** (App Router, Cache Components, `output: "standalone"`), Tailwind CSS 4
- **Prometheus** přes HTTP API (`src/lib/prometheus.ts`, dotazy v `src/lib/metrics.ts`)
- **Kubernetes API** přes `@kubernetes/client-node` (`src/lib/kube.ts`)
- **PoE ze switche** přes `snmp_exporter` (`k8s/snmp-exporter/`), mapování port → Pi podle MAC adres

Prohlížeč nikdy nemluví s Prometheem ani s Kubernetes API, všechno se načítá na serveru.

## Vývoj na Macu

```bash
# 1. Prometheus z clusteru na localhost:9090 (nech běžet v jiném terminálu)
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090

# 2. Jednorázově: nastavení prostředí
cp .env.example .env.local

# 3. Dev server
npm run dev   # http://localhost:3000
```

Při vývoji hub používá tvůj kubeconfig, tedy práva admina. V clusteru poběží pod
vlastním ServiceAccountem jen s právy pro čtení.

## Proměnné prostředí

| proměnná | výchozí | k čemu |
| --- | --- | --- |
| `PROMETHEUS_URL` | `http://monitoring-kube-prometheus-prometheus.monitoring.svc:9090` | adresa Promethea |
| `KUBECONFIG` | (nic, v podu ServiceAccount) | kubeconfig při vývoji |
| `HUB_INGRESS_BASE_URL` | (prázdné = relativní odkazy) | prefix odkazů na Ingressy bez hostu |

## Aplikace v hubu

Sekce Aplikace se skládá z Ingressů. Vzhled jde ovlivnit anotacemi na Ingressu:

```yaml
metadata:
  annotations:
    hub.pi-cluster/name: Grafana
    hub.pi-cluster/description: Dashboardy z Promethea
    hub.pi-cluster/hide: "true"   # neukazovat v hubu
```

## Struktura

```
src/
├── app/
│   ├── layout.tsx            hlavička, auto-refresh
│   ├── page.tsx              přehled
│   ├── nodes/[name]/page.tsx detail nodu
│   └── api/healthz/route.ts  pro liveness/readiness probe
├── components/
│   ├── sections/             sekce s daty (async serverové komponenty)
│   ├── AutoRefresh.tsx       jediná klientská komponenta
│   ├── Sparkline.tsx         malé SVG grafy
│   └── Panel.tsx, ui.tsx     stavební kostky UI
└── lib/
    ├── config.ts             prahy, intervaly, env
    ├── prometheus.ts         klient Prometheus API
    ├── metrics.ts            PromQL dotazy
    ├── kube.ts               čtení z Kubernetes API
    ├── time.ts               čas požadavku (místo Date.now() v komponentách)
    └── format.ts, status.ts  formátování a barvy podle stavu
```
