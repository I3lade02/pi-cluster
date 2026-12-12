// Čtení z Kubernetes API přes oficiálního klienta @kubernetes/client-node.
// Jen čtení: hub nic nemění a v clusteru na to bude mít i jen práva pro čtení (RBAC).

import * as k8s from "@kubernetes/client-node";
import { cache } from "react";

type Clients = {
  core: k8s.CoreV1Api;
  apps: k8s.AppsV1Api;
  net: k8s.NetworkingV1Api;
};

let clients: Clients | undefined;

function api(): Clients {
  if (!clients) {
    const kc = new k8s.KubeConfig();
    // loadFromDefault zkusí postupně:
    //  1. proměnnou KUBECONFIG (na Macu ~/.kube/pi-cluster.yaml),
    //  2. ~/.kube/config,
    //  3. token ServiceAccountu v /var/run/secrets/kubernetes.io/serviceaccount (v podu).
    kc.loadFromDefault();
    clients = {
      core: kc.makeApiClient(k8s.CoreV1Api),
      apps: kc.makeApiClient(k8s.AppsV1Api),
      net: kc.makeApiClient(k8s.NetworkingV1Api),
    };
  }
  return clients;
}

/** Když API neodpoví včas, radši ukážeme chybu, než aby stránka visela. */
async function withTimeout<T>(promise: Promise<T>, ms = 8000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Kubernetes API neodpověděla do ${ms / 1000} s`)),
      ms,
    );
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Časové údaje z API převedeme vždy na Date.
 * Klient většinou vrací Date, ale např. `eventTime` (MicroTime) u událostí přijde jako text.
 */
function toDate(value: unknown): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

// ---------------------------------------------------------------- Nody

export type NodeCondition = {
  type: string;
  status: string;
  reason?: string;
  message?: string;
  since?: Date;
};

export type NodeInfo = {
  name: string;
  roles: string[];
  isServer: boolean;
  ready: boolean;
  unschedulable: boolean;
  /** Podmínky typu MemoryPressure/DiskPressure, které jsou právě aktivní. */
  pressure: string[];
  conditions: NodeCondition[];
  internalIP?: string;
  kubeletVersion?: string;
  kernelVersion?: string;
  osImage?: string;
  architecture?: string;
  containerRuntime?: string;
  cpuCapacity?: string;
  podCapacity?: number;
  createdAt?: Date;
};

const ROLE_PREFIX = "node-role.kubernetes.io/";

/**
 * Podmínky nodu, které znamenají problém, když mají status True.
 * Ostatní (např. EtcdIsVoter, kterou přidává k3s serverům s etcd) jsou jen informační.
 */
export const PRESSURE_CONDITIONS = new Set([
  "MemoryPressure",
  "DiskPressure",
  "PIDPressure",
  "NetworkUnavailable",
]);

function toNode(n: k8s.V1Node): NodeInfo {
  const labels = n.metadata?.labels ?? {};
  const roles = Object.keys(labels)
    .filter((key) => key.startsWith(ROLE_PREFIX))
    .map((key) => key.slice(ROLE_PREFIX.length))
    .filter(Boolean)
    .sort();
  const conditions = (n.status?.conditions ?? []).map((c) => ({
    type: c.type,
    status: c.status,
    reason: c.reason,
    message: c.message,
    since: toDate(c.lastTransitionTime),
  }));
  const info = n.status?.nodeInfo;

  return {
    name: n.metadata?.name ?? "?",
    roles,
    isServer: roles.includes("control-plane") || roles.includes("master"),
    ready: conditions.find((c) => c.type === "Ready")?.status === "True",
    unschedulable: n.spec?.unschedulable === true,
    pressure: conditions
      .filter((c) => PRESSURE_CONDITIONS.has(c.type) && c.status === "True")
      .map((c) => c.type),
    conditions,
    internalIP: n.status?.addresses?.find((a) => a.type === "InternalIP")?.address,
    kubeletVersion: info?.kubeletVersion,
    kernelVersion: info?.kernelVersion,
    osImage: info?.osImage,
    architecture: info?.architecture,
    containerRuntime: info?.containerRuntimeVersion,
    cpuCapacity: n.status?.capacity?.cpu,
    podCapacity: Number(n.status?.capacity?.pods) || undefined,
    createdAt: toDate(n.metadata?.creationTimestamp),
  };
}

export const listNodes = cache(async (): Promise<NodeInfo[]> => {
  const res = await withTimeout(api().core.listNode());
  return res.items.map(toNode).sort((a, b) => a.name.localeCompare(b.name));
});

// ---------------------------------------------------------------- Pody

export type PodInfo = {
  namespace: string;
  name: string;
  phase: string;
  /** Čitelný stav: důvod z kontejneru (CrashLoopBackOff…) nebo fáze podu. */
  status: string;
  node?: string;
  ready: number;
  total: number;
  restarts: number;
  problem: boolean;
  startedAt?: Date;
  owner?: string;
};

/** Důvody čekání kontejneru, které znamenají skutečný problém. */
const BAD_WAITING = new Set([
  "CrashLoopBackOff",
  "ImagePullBackOff",
  "ErrImagePull",
  "CreateContainerConfigError",
  "CreateContainerError",
  "InvalidImageName",
  "RunContainerError",
]);

function toPod(p: k8s.V1Pod): PodInfo {
  const statuses = p.status?.containerStatuses ?? [];
  const total = p.spec?.containers.length ?? statuses.length;
  const ready = statuses.filter((s) => s.ready).length;
  const restarts = statuses.reduce((sum, s) => sum + (s.restartCount ?? 0), 0);
  const waiting = statuses.map((s) => s.state?.waiting?.reason).find(Boolean);
  const terminated = statuses
    .map((s) => s.state?.terminated?.reason)
    .find((r) => r && r !== "Completed");
  const phase = p.status?.phase ?? "Unknown";
  const deleting = Boolean(p.metadata?.deletionTimestamp);

  const status = deleting ? "Terminating" : (waiting ?? terminated ?? p.status?.reason ?? phase);
  const problem =
    phase === "Pending" ||
    phase === "Failed" ||
    phase === "Unknown" ||
    (phase === "Running" && ready < total) ||
    (waiting !== undefined && BAD_WAITING.has(waiting));

  return {
    namespace: p.metadata?.namespace ?? "?",
    name: p.metadata?.name ?? "?",
    phase,
    status,
    node: p.spec?.nodeName,
    ready,
    total,
    restarts,
    problem: problem && phase !== "Succeeded",
    startedAt: toDate(p.status?.startTime ?? p.metadata?.creationTimestamp),
    owner: p.metadata?.ownerReferences?.[0]?.kind,
  };
}

export const listPods = cache(async (): Promise<PodInfo[]> => {
  const res = await withTimeout(api().core.listPodForAllNamespaces());
  return res.items
    .map(toPod)
    .sort((a, b) => a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
});

// ---------------------------------------------------------------- Workloady

export type Workload = {
  kind: "Deployment" | "StatefulSet" | "DaemonSet";
  namespace: string;
  name: string;
  desired: number;
  ready: number;
};

export const listWorkloads = cache(async (): Promise<Workload[]> => {
  const apps = api().apps;
  const [deployments, statefulSets, daemonSets] = await withTimeout(
    Promise.all([
      apps.listDeploymentForAllNamespaces(),
      apps.listStatefulSetForAllNamespaces(),
      apps.listDaemonSetForAllNamespaces(),
    ]),
  );

  const meta = (m?: k8s.V1ObjectMeta) => ({
    namespace: m?.namespace ?? "?",
    name: m?.name ?? "?",
  });

  const all: Workload[] = [
    ...deployments.items.map((d) => ({
      kind: "Deployment" as const,
      ...meta(d.metadata),
      desired: d.spec?.replicas ?? 1,
      ready: d.status?.readyReplicas ?? 0,
    })),
    ...statefulSets.items.map((s) => ({
      kind: "StatefulSet" as const,
      ...meta(s.metadata),
      desired: s.spec?.replicas ?? 1,
      ready: s.status?.readyReplicas ?? 0,
    })),
    ...daemonSets.items.map((d) => ({
      kind: "DaemonSet" as const,
      ...meta(d.metadata),
      desired: d.status?.desiredNumberScheduled ?? 0,
      ready: d.status?.numberReady ?? 0,
    })),
  ];
  return all.sort((a, b) => a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
});

// ---------------------------------------------------------------- Události

export type EventInfo = {
  type: string;
  reason?: string;
  message?: string;
  namespace?: string;
  kind?: string;
  object?: string;
  count: number;
  lastSeen?: Date;
};

export const listEvents = cache(async (): Promise<EventInfo[]> => {
  const res = await withTimeout(api().core.listEventForAllNamespaces());
  return res.items
    .map((e) => ({
      type: e.type ?? "Normal",
      reason: e.reason,
      message: e.message,
      namespace: e.involvedObject.namespace ?? e.metadata.namespace,
      kind: e.involvedObject.kind,
      object: e.involvedObject.name,
      count: e.series?.count ?? e.count ?? 1,
      lastSeen: toDate(
        e.series?.lastObservedTime ??
          e.lastTimestamp ??
          e.eventTime ??
          e.metadata.creationTimestamp,
      ),
    }))
    .sort((a, b) => (b.lastSeen?.getTime() ?? 0) - (a.lastSeen?.getTime() ?? 0));
});

// ---------------------------------------------------------------- Aplikace (Ingressy)

export type AppLink = {
  name: string;
  description?: string;
  href: string;
  namespace: string;
  ingress: string;
  service?: string;
  /** Dostupné z internetu (Tailscale Funnel), ne jen doma a v tailnetu. */
  isPublic: boolean;
};

/** Vlastní anotace, kterými jde u Ingressu nastavit, jak se ukáže v hubu. */
export const APP_ANNOTATIONS = {
  name: "hub.pi-cluster/name",
  description: "hub.pi-cluster/description",
  hide: "hub.pi-cluster/hide",
} as const;

/** Anotace operátoru Tailscale, která Ingress zveřejní do internetu (Funnel). */
const TAILSCALE_FUNNEL = "tailscale.com/funnel";

/**
 * Adresa Ingressu pro Tailscale, např. simbooking.tail410035.ts.net.
 * Takový Ingress obvykle nemá pravidla, jen defaultBackend, a jméno
 * doplní operátor až do stavu Ingressu (status.loadBalancer).
 */
function tailscaleHost(ing: k8s.V1Ingress): string | undefined {
  if (ing.spec?.ingressClassName !== "tailscale") return undefined;
  return ing.status?.loadBalancer?.ingress?.find((i) => i.hostname)?.hostname;
}

function toApps(ing: k8s.V1Ingress, baseUrl: string): AppLink[] {
  const annotations = ing.metadata?.annotations ?? {};
  if (annotations[APP_ANNOTATIONS.hide] === "true") return [];

  const tlsHosts = new Set((ing.spec?.tls ?? []).flatMap((t) => t.hosts ?? []));
  const ingressName = ing.metadata?.name ?? "?";
  const links: AppLink[] = [];

  // Společné pro všechny odkazy z tohohle Ingressu.
  const common = {
    name: annotations[APP_ANNOTATIONS.name] ?? ingressName,
    description: annotations[APP_ANNOTATIONS.description],
    namespace: ing.metadata?.namespace ?? "?",
    ingress: ingressName,
    isPublic: annotations[TAILSCALE_FUNNEL] === "true",
  };

  const tsHost = tailscaleHost(ing);
  if (tsHost) {
    // Tailscale: vždy HTTPS na jménu z tailnetu; případná pravidla určují jen cesty.
    const paths = (ing.spec?.rules ?? []).flatMap((r) => r.http?.paths ?? []);
    if (paths.length === 0) {
      links.push({ ...common, href: `https://${tsHost}/`, service: ing.spec?.defaultBackend?.service?.name });
    }
    for (const p of paths) {
      links.push({ ...common, href: `https://${tsHost}${p.path ?? "/"}`, service: p.backend.service?.name });
    }
  } else {
    for (const rule of ing.spec?.rules ?? []) {
      for (const p of rule.http?.paths ?? []) {
        const path = p.path ?? "/";
        // Ingress bez hostu odpovídá na každém nodu, takže stačí relativní cesta.
        const href = rule.host
          ? `${tlsHosts.has(rule.host) ? "https" : "http"}://${rule.host}${path}`
          : `${baseUrl}${path}`;
        links.push({ ...common, href, service: p.backend.service?.name });
      }
    }
  }

  // Když má Ingress víc cest, odlišíme je v názvu.
  if (links.length > 1) {
    for (const l of links) l.name = `${l.name} ${new URL(l.href, "http://x").pathname}`;
  }
  return links;
}

export const listApps = cache(async (baseUrl: string): Promise<AppLink[]> => {
  const res = await withTimeout(api().net.listIngressForAllNamespaces());
  const seen = new Set<string>();
  return res.items
    .flatMap((ing) => toApps(ing, baseUrl))
    .filter((app) => (seen.has(app.href) ? false : (seen.add(app.href), true)))
    .sort((a, b) => a.name.localeCompare(b.name));
});
