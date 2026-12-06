import Link from "next/link";
import { connection } from "next/server";
import { Sparkline } from "@/components/Sparkline";
import { Badge, Dot, ErrorBox, Meter } from "@/components/ui";
import { HISTORY } from "@/lib/config";
import { fmtGHz, fmtPct, fmtRate, fmtTemp, fmtWatts } from "@/lib/format";
import { piFlags } from "@/lib/health";
import { listNodes, listPods, type NodeInfo } from "@/lib/kube";
import { getHistory, getSnapshot } from "@/lib/metrics";
import { errorOf, valueOf } from "@/lib/result";
import { levelOf, SPARK, TEXT, type Level } from "@/lib/status";

/** Stav nodu z pohledu Kubernetes. */
export function nodeState(node: NodeInfo | undefined): { level: Level; text: string } {
  if (!node) return { level: "none", text: "?" };
  if (!node.ready) return { level: "crit", text: "NotReady" };
  if (node.unschedulable) return { level: "warn", text: "cordon" };
  if (node.pressure.length > 0) return { level: "warn", text: node.pressure.join(", ") };
  return { level: "ok", text: "Ready" };
}

function MetricCell({
  text,
  level,
  history,
  min,
  max,
  title,
}: {
  text: string;
  level: Level;
  history?: number[];
  min?: number;
  max?: number;
  title: string;
}) {
  return (
    <td className="py-1.5 pr-4">
      <div className="flex items-center justify-end gap-2">
        <span className={`whitespace-nowrap text-right ${TEXT[level]}`}>{text}</span>
        <Sparkline values={history ?? []} min={min} max={max} className={SPARK[level]} title={title} />
      </div>
    </td>
  );
}

const TH = "py-1 pr-4 font-normal";

/** Tabulka všech Pi: stav z Kubernetes + metriky a grafy z Promethea. */
export async function NodesTable() {
  await connection();
  const { rangeSeconds, stepSeconds } = HISTORY.overview;
  const [snapR, histR, nodesR, podsR] = await Promise.allSettled([
    getSnapshot(),
    getHistory(rangeSeconds, stepSeconds),
    listNodes(),
    listPods(),
  ]);
  const snap = valueOf(snapR);
  const history = valueOf(histR);
  const nodes = valueOf(nodesR);
  const pods = valueOf(podsR);

  // Jména nodů bereme z obou zdrojů, ať tabulka funguje, i když jeden z nich spadne.
  const names = [
    ...new Set([...(nodes?.map((n) => n.name) ?? []), ...(snap ? [...snap.nodes.keys()] : [])]),
  ].sort();
  const nodeByName = new Map(nodes?.map((n) => [n.name, n]));

  const podsPerNode = new Map<string, number>();
  for (const p of pods ?? []) {
    if (p.node && p.phase !== "Succeeded" && p.phase !== "Failed") {
      podsPerNode.set(p.node, (podsPerNode.get(p.node) ?? 0) + 1);
    }
  }

  const promError = errorOf(snapR);
  const kubeError = errorOf(nodesR);

  return (
    <div className="space-y-3">
      {promError !== undefined && <ErrorBox source="Prometheus" error={promError} />}
      {kubeError !== undefined && <ErrorBox source="Kubernetes API" error={kubeError} />}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className={TH}>node</th>
              <th className={TH}>stav</th>
              <th className={`${TH} text-right`}>teplota</th>
              <th className={`${TH} text-right`}>CPU</th>
              <th className={`${TH} text-right`}>RAM</th>
              <th className={`${TH} text-right`}>disk</th>
              <th className={`${TH} text-right`}>síť ↓ / ↑</th>
              <th className={`${TH} text-right`}>pody</th>
              <th className={`${TH} text-right`}>větrák</th>
              <th className={`${TH} text-right`}>PoE</th>
              <th className="py-1 font-normal">Pi</th>
            </tr>
          </thead>
          <tbody>
            {names.map((name) => {
              const node = nodeByName.get(name);
              const m = snap?.nodes.get(name);
              const h = history?.get(name);
              const state = nodeState(node);
              const flags = piFlags(m);
              const diskLevel = levelOf("disk", m?.disk);

              return (
                <tr key={name} className="border-t border-line">
                  <td className="py-1.5 pr-4">
                    <div className="flex items-center gap-2">
                      <Link href={`/nodes/${name}`} className="hover:text-accent">
                        {name}
                      </Link>
                      {node && <Badge>{node.isServer ? "server" : "worker"}</Badge>}
                    </div>
                  </td>
                  <td className="py-1.5 pr-4">
                    <div className="flex items-center gap-2">
                      <Dot level={state.level} />
                      <span className={state.level === "ok" ? "text-muted" : TEXT[state.level]}>
                        {state.text}
                      </span>
                    </div>
                  </td>
                  <MetricCell
                    text={fmtTemp(m?.temp)}
                    level={levelOf("temp", m?.temp)}
                    history={h?.temp}
                    min={30}
                    max={85}
                    title={`${name}: teplota za poslední hodinu`}
                  />
                  <MetricCell
                    text={fmtPct(m?.cpu)}
                    level={levelOf("cpu", m?.cpu)}
                    history={h?.cpu}
                    min={0}
                    max={100}
                    title={`${name}: CPU za poslední hodinu`}
                  />
                  <MetricCell
                    text={fmtPct(m?.ram)}
                    level={levelOf("ram", m?.ram)}
                    history={h?.ram}
                    min={0}
                    max={100}
                    title={`${name}: RAM za poslední hodinu`}
                  />
                  <td className="py-1.5 pr-4">
                    <div className="flex items-center justify-end gap-2">
                      <span className={`whitespace-nowrap ${TEXT[diskLevel]}`}>{fmtPct(m?.disk)}</span>
                      <Meter value={m?.disk} level={diskLevel} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap py-1.5 pr-4 text-right text-xs">
                    <span className="text-muted">↓</span> {fmtRate(m?.rx)}{" "}
                    <span className="text-muted">↑</span> {fmtRate(m?.tx)}
                  </td>
                  <td className="py-1.5 pr-4 text-right">{podsPerNode.get(name) ?? "—"}</td>
                  <td className="py-1.5 pr-4 text-right text-muted">{fmtPct(m?.fan)}</td>
                  <td
                    className="whitespace-nowrap py-1.5 pr-4 text-right"
                    title={m?.poePort ? `port ${m.poePort} na switchi` : "port na switchi neznámý"}
                  >
                    {fmtWatts(m?.poeWatts)}
                  </td>
                  <td className="py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="whitespace-nowrap text-xs text-muted"
                        title={`aktuální frekvence CPU, max ${fmtGHz(m?.freqMax)}`}
                      >
                        {fmtGHz(m?.freq)}
                      </span>
                      {flags.map((f) => (
                        <Badge key={f.label} level={f.level} title={f.title}>
                          {f.label}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
