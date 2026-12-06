// Metriky z Promethea přeložené do tvaru, se kterým se dobře pracuje v komponentách.

import { cache } from "react";
import { byNode, query, queryRange, scalar, seriesByNode } from "./prometheus";

// node-exporter má v labelu `instance` jen IP:9100. Jméno nodu (`nodename`)
// přilepíme joinem s node_uname_info.
const JOIN = " * on(instance) group_left(nodename) node_uname_info";

/** PromQL pro hodnoty po nodech. */
const NODE_QUERIES = {
  temp: `node_thermal_zone_temp{type="cpu-thermal"}${JOIN}`,
  cpu: `(100 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[2m])) * 100)${JOIN}`,
  ram: `(100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes))${JOIN}`,
  memTotal: `node_memory_MemTotal_bytes${JOIN}`,
  memAvailable: `node_memory_MemAvailable_bytes${JOIN}`,
  disk: `(100 * (1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}))${JOIN}`,
  diskSize: `node_filesystem_size_bytes{mountpoint="/"}${JOIN}`,
  rx: `rate(node_network_receive_bytes_total{device="eth0"}[2m])${JOIN}`,
  tx: `rate(node_network_transmit_bytes_total{device="eth0"}[2m])${JOIN}`,
  load1: `node_load1${JOIN}`,
  uptime: `(node_time_seconds - node_boot_time_seconds)${JOIN}`,
  freq: `avg by (instance) (node_cpu_scaling_frequency_hertz)${JOIN}`,
  freqMax: `max by (instance) (node_cpu_scaling_frequency_max_hertz)${JOIN}`,
  // Podpětí z firmware Pi (hwmon rpi_volt). Je to "sticky" bit:
  // 1 = podpětí nastalo od posledního bootu, ne nutně právě teď.
  undervoltage: `max by (instance) (node_hwmon_in_lcrit_alarm_volts{chip="soc:firmware_raspberrypi_hwmon"})${JOIN}`,
  // Ventilátor PoE HATu: PWM 0–255 přepočtené na procenta.
  fan: `(100 * node_hwmon_pwm{chip="platform_pwm_fan"} / 255)${JOIN}`,
} as const;

/** PromQL pro hodnoty za celý cluster (z kube-state-metrics). */
const CLUSTER_QUERIES = {
  podsTrouble: `sum(kube_pod_status_phase{phase=~"Pending|Failed|Unknown"}) or vector(0)`,
  restarts1h: `sum(increase(kube_pod_container_status_restarts_total[1h])) or vector(0)`,
} as const;

type NodeKey = keyof typeof NODE_QUERIES;

export type NodeMetrics = Partial<Record<Exclude<NodeKey, "undervoltage">, number>> & {
  undervoltage?: boolean;
};

export type Snapshot = {
  nodes: Map<string, NodeMetrics>;
  podsTrouble?: number;
  restarts1h?: number;
};

/**
 * Aktuální hodnoty všech metrik.
 * `cache` z Reactu zajistí, že se během jednoho vykreslení stránky dotazy pošlou jen jednou,
 * i když data potřebuje víc komponent (souhrn nahoře i tabulka nodů).
 */
export const getSnapshot = cache(async (): Promise<Snapshot> => {
  const keys = Object.keys(NODE_QUERIES) as NodeKey[];
  const [perNode, podsTrouble, restarts1h] = await Promise.all([
    Promise.all(keys.map(async (key) => [key, byNode(await query(NODE_QUERIES[key]))] as const)),
    query(CLUSTER_QUERIES.podsTrouble),
    query(CLUSTER_QUERIES.restarts1h),
  ]);

  const nodes = new Map<string, NodeMetrics>();
  for (const [key, values] of perNode) {
    for (const [node, value] of values) {
      const m = nodes.get(node) ?? {};
      if (key === "undervoltage") m.undervoltage = value > 0;
      else m[key] = value;
      nodes.set(node, m);
    }
  }

  return { nodes, podsTrouble: scalar(podsTrouble), restarts1h: scalar(restarts1h) };
});

export type NodeHistory = {
  temp: number[];
  cpu: number[];
  ram: number[];
  rx: number[];
  tx: number[];
};

const HISTORY_QUERIES = {
  temp: NODE_QUERIES.temp,
  cpu: NODE_QUERIES.cpu,
  ram: NODE_QUERIES.ram,
  rx: NODE_QUERIES.rx,
  tx: NODE_QUERIES.tx,
} as const;

/** Historie pro grafy: mapa node → řady hodnot. */
export const getHistory = cache(
  async (rangeSeconds: number, stepSeconds: number): Promise<Map<string, NodeHistory>> => {
    const keys = Object.keys(HISTORY_QUERIES) as (keyof NodeHistory)[];
    const results = await Promise.all(
      keys.map(
        async (key) =>
          [key, seriesByNode(await queryRange(HISTORY_QUERIES[key], rangeSeconds, stepSeconds))] as const,
      ),
    );

    const out = new Map<string, NodeHistory>();
    for (const [key, perNode] of results) {
      for (const [node, values] of perNode) {
        const h = out.get(node) ?? { temp: [], cpu: [], ram: [], rx: [], tx: [] };
        h[key] = values;
        out.set(node, h);
      }
    }
    return out;
  },
);
