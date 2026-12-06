// Stav hardwaru Pi odvozený z metrik.

import { THRESHOLDS } from "./config";
import type { NodeMetrics } from "./metrics";
import type { Level } from "./status";

export type Flag = { label: string; level: Level; title: string };

export function piFlags(m: NodeMetrics | undefined): Flag[] {
  if (!m) return [];
  const flags: Flag[] = [];
  if (m.undervoltage) {
    flags.push({
      label: "podpětí",
      level: "crit",
      title: "Firmware od posledního bootu zaznamenal podpětí. Zkontroluj PoE napájení.",
    });
  }
  if (m.temp !== undefined && m.temp >= THRESHOLDS.temp.crit) {
    flags.push({
      label: "throttling",
      level: "crit",
      title: "Při téhle teplotě Pi 4 snižuje frekvenci CPU, aby se nepřehřálo.",
    });
  }
  return flags;
}
