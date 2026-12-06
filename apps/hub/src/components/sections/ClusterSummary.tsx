import { connection } from "next/server";
import { fmtBytes, fmtPct, fmtTemp, fmtWatts, plural } from "@/lib/format";
import { listNodes, listPods } from "@/lib/kube";
import { getSnapshot } from "@/lib/metrics";
import { isNum, valueOf } from "@/lib/result";
import { levelOf, TEXT, type Level } from "@/lib/status";

function Tile({
  label,
  value,
  sub,
  level = "ok",
}: {
  label: string;
  value: string;
  sub?: string;
  level?: Level;
}) {
  return (
    <div className="rounded border border-line bg-panel px-3 py-2">
      <div className="text-[11px] uppercase tracking-widest text-muted">{label}</div>
      <div className={`mt-1 text-lg leading-6 ${TEXT[level]}`}>{value}</div>
      <div className="h-4 truncate text-xs text-muted">{sub}</div>
    </div>
  );
}

const LABELS = ["Nody", "Pody", "V potížích", "Restarty", "CPU", "RAM", "Teplota", "PoE"];

export function SummarySkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
      {LABELS.map((label) => (
        <Tile key={label} label={label} value="…" level="none" />
      ))}
    </div>
  );
}

/** Dlaždice s nejdůležitějšími čísly celého clusteru. */
export async function ClusterSummary() {
  await connection();
  const [snapR, nodesR, podsR] = await Promise.allSettled([getSnapshot(), listNodes(), listPods()]);
  const snap = valueOf(snapR);
  const nodes = valueOf(nodesR);
  const pods = valueOf(podsR);

  // CPU: všechny Pi mají 4 jádra, takže prostý průměr odpovídá vytížení celého clusteru.
  const metrics = snap ? [...snap.nodes.entries()] : [];
  const cpus = metrics.map(([, m]) => m.cpu).filter(isNum);
  const cpu = cpus.length ? cpus.reduce((a, b) => a + b, 0) / cpus.length : undefined;

  // RAM: sečteme bajty, ne procenta.
  let memTotal = 0;
  let memUsed = 0;
  for (const [, m] of metrics) {
    if (isNum(m.memTotal) && isNum(m.memAvailable)) {
      memTotal += m.memTotal;
      memUsed += m.memTotal - m.memAvailable;
    }
  }
  const ram = memTotal > 0 ? (100 * memUsed) / memTotal : undefined;

  let hottest: { node: string; temp: number } | undefined;
  for (const [node, m] of metrics) {
    if (isNum(m.temp) && (!hottest || m.temp > hottest.temp)) hottest = { node, temp: m.temp };
  }

  // PoE: kolik procent rozpočtu switche se právě spotřebuje.
  const poe = snap?.poe;
  const poeUsage =
    poe && poe.consumption !== undefined && poe.limit > 0 ? (100 * poe.consumption) / poe.limit : undefined;
  const poeLevel: Level = poeUsage === undefined ? "none" : poeUsage >= 90 ? "crit" : poeUsage >= 75 ? "warn" : "ok";

  const ready = nodes?.filter((n) => n.ready).length ?? 0;
  const running = pods?.filter((p) => p.phase === "Running").length ?? 0;
  const problems = pods?.filter((p) => p.problem).length ?? 0;
  const restarts1h = snap?.restarts1h;
  const restarts = isNum(restarts1h) ? Math.round(restarts1h) : undefined;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
      <Tile
        label="Nody"
        value={nodes ? `${ready}/${nodes.length}` : "—"}
        sub="Ready"
        level={!nodes ? "none" : ready === nodes.length ? "ok" : "crit"}
      />
      <Tile
        label="Pody"
        value={pods ? String(running) : "—"}
        sub={pods ? `běží z ${pods.length}` : undefined}
        level={pods ? "ok" : "none"}
      />
      <Tile
        label="V potížích"
        value={pods ? String(problems) : "—"}
        sub={plural(problems, "pod", "pody", "podů")}
        level={!pods ? "none" : problems > 0 ? "crit" : "ok"}
      />
      <Tile
        label="Restarty"
        value={restarts !== undefined ? String(restarts) : "—"}
        sub="za 1 h"
        level={restarts === undefined ? "none" : restarts > 0 ? "warn" : "ok"}
      />
      <Tile label="CPU" value={fmtPct(cpu)} sub="průměr" level={levelOf("cpu", cpu)} />
      <Tile
        label="RAM"
        value={fmtPct(ram)}
        sub={memTotal > 0 ? `${fmtBytes(memUsed)} z ${fmtBytes(memTotal)}` : undefined}
        level={levelOf("ram", ram)}
      />
      <Tile
        label="Teplota"
        value={fmtTemp(hottest?.temp)}
        sub={hottest ? `max: ${hottest.node}` : undefined}
        level={levelOf("temp", hottest?.temp)}
      />
      <Tile
        label="PoE"
        value={fmtWatts(poe?.consumption)}
        sub={
          poe
            ? `z ${Math.round(poe.limit)} W · ${poe.poweredPorts} ${plural(poe.poweredPorts, "port", "porty", "portů")}`
            : "switch bez dat"
        }
        level={poeLevel}
      />
    </div>
  );
}
