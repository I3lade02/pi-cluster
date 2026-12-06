import { Fragment, type ReactNode } from "react";
import { Panel } from "@/components/Panel";
import { Sparkline } from "@/components/Sparkline";
import { EventList } from "@/components/sections/Events";
import { nodeState } from "@/components/sections/NodesTable";
import { PodRow, PodTableHead } from "@/components/sections/PodsByNamespace";
import { Badge, Dot, Empty, ErrorBox, Meter } from "@/components/ui";
import { HISTORY } from "@/lib/config";
import {
  fmtAge,
  fmtBytes,
  fmtDateTime,
  fmtDuration,
  fmtGHz,
  fmtPct,
  fmtRate,
  fmtTemp,
  fmtVolts,
  fmtWatts,
  plural,
} from "@/lib/format";
import { piFlags } from "@/lib/health";
import { listEvents, listNodes, listPods, PRESSURE_CONDITIONS } from "@/lib/kube";
import { getHistory, getSnapshot } from "@/lib/metrics";
import { errorOf, isNum, valueOf } from "@/lib/result";
import { levelOf, SPARK, TEXT, type Level } from "@/lib/status";
import { requestTime } from "@/lib/time";

/** Dvousloupcový seznam "klíč: hodnota". */
function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
      {rows.map(([key, value]) => (
        <Fragment key={key}>
          <dt className="text-muted">{key}</dt>
          <dd className="min-w-0 truncate">{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** Graf přes celou šířku s aktuální, minimální a maximální hodnotou. */
function Chart({
  label,
  values,
  format,
  level,
  min,
  max,
}: {
  label: string;
  values: number[];
  format: (v?: number) => string;
  level: Level;
  min?: number;
  max?: number;
}) {
  const finite = values.filter(Number.isFinite);
  const current = finite.at(-1);
  const lo = finite.length ? Math.min(...finite) : undefined;
  const hi = finite.length ? Math.max(...finite) : undefined;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted">{label}</span>
        <span className="whitespace-nowrap">
          <span className={TEXT[level]}>{format(current)}</span>
          <span className="text-muted">
            {" "}
            · min {format(lo)} · max {format(hi)}
          </span>
        </span>
      </div>
      <div className="rounded-sm border border-line bg-canvas/50 p-1">
        <Sparkline values={values} min={min} max={max} height={56} responsive className={SPARK[level]} title={label} />
      </div>
    </div>
  );
}

function Usage({ value, level, extra }: { value?: number; level: Level; extra?: string }) {
  return (
    <span className="flex items-center gap-2">
      <Meter value={value} level={level} className="w-20" />
      <span className={TEXT[level]}>{fmtPct(value)}</span>
      {extra && <span className="truncate text-muted">{extra}</span>}
    </span>
  );
}

/** Detail jednoho Pi. `params` je Promise: jméno nodu přijde z URL až za běhu. */
export async function NodeDetail({ params }: { params: Promise<{ name: string }> }) {
  const { name: rawName } = await params;
  const now = await requestTime();
  const name = decodeURIComponent(rawName);

  const { rangeSeconds, stepSeconds } = HISTORY.detail;
  const [nodesR, snapR, histR, podsR, eventsR] = await Promise.allSettled([
    listNodes(),
    getSnapshot(),
    getHistory(rangeSeconds, stepSeconds),
    listPods(),
    listEvents(),
  ]);
  const node = valueOf(nodesR)?.find((n) => n.name === name);
  const m = valueOf(snapR)?.nodes.get(name);
  const h = valueOf(histR)?.get(name);
  const kubeError = errorOf(nodesR);
  const promError = errorOf(snapR);

  if (!node && !m) {
    return (
      <div className="space-y-3">
        {promError !== undefined && <ErrorBox source="Prometheus" error={promError} />}
        {kubeError !== undefined && <ErrorBox source="Kubernetes API" error={kubeError} />}
        <Empty>Node „{name}“ v clusteru není.</Empty>
      </div>
    );
  }

  const state = nodeState(node);
  const flags = piFlags(m);
  const pods = (valueOf(podsR) ?? []).filter((p) => p.node === name);
  const activePods = pods.filter((p) => p.phase !== "Succeeded" && p.phase !== "Failed").length;
  const podKeys = new Set(pods.map((p) => `${p.namespace}/${p.name}`));
  const events = (valueOf(eventsR) ?? [])
    .filter(
      (e) =>
        (e.kind === "Node" && e.object === name) ||
        (e.kind === "Pod" && podKeys.has(`${e.namespace}/${e.object}`)),
    )
    .slice(0, 20);

  const memTotal = m?.memTotal;
  const memAvailable = m?.memAvailable;
  const memUsed = isNum(memTotal) && isNum(memAvailable) ? memTotal - memAvailable : undefined;
  const load1 = m?.load1;
  const undervoltage = m?.undervoltage;
  const tempLevel = levelOf("temp", m?.temp);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl">{name}</h1>
        <span className="flex items-center gap-2">
          <Dot level={state.level} />
          <span className={state.level === "ok" ? "text-muted" : TEXT[state.level]}>{state.text}</span>
        </span>
        <span className="flex flex-wrap gap-1">
          {node && <Badge>{node.isServer ? "server" : "worker"}</Badge>}
          {node?.roles.map((r) => (
            <Badge key={r}>{r}</Badge>
          ))}
          {flags.map((f) => (
            <Badge key={f.label} level={f.level} title={f.title}>
              {f.label}
            </Badge>
          ))}
        </span>
        <span className="text-xs text-muted">uptime {fmtDuration(m?.uptime)}</span>
      </header>

      {promError !== undefined && <ErrorBox source="Prometheus" error={promError} />}
      {kubeError !== undefined && <ErrorBox source="Kubernetes API" error={kubeError} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Systém">
          <KeyValues
            rows={[
              ["IP v clusteru", node?.internalIP ?? "—"],
              ["k3s", node?.kubeletVersion ?? "—"],
              ["kernel", node?.kernelVersion ?? "—"],
              ["OS", node?.osImage ?? "—"],
              ["architektura", node?.architecture ?? "—"],
              ["runtime", node?.containerRuntime ?? "—"],
              [
                "CPU",
                node?.cpuCapacity
                  ? `${node.cpuCapacity} ${plural(Number(node.cpuCapacity), "jádro", "jádra", "jader")}`
                  : "—",
              ],
              ["RAM", fmtBytes(m?.memTotal)],
              ["disk /", fmtBytes(m?.diskSize)],
              ["pody", `${activePods}${node?.podCapacity ? ` z max. ${node.podCapacity}` : ""}`],
              ["v clusteru", node?.createdAt ? `${fmtDateTime(node.createdAt)} (${fmtAge(node.createdAt, now)})` : "—"],
              ["plánování", node ? (node.unschedulable ? "vypnuté (cordon)" : "povolené") : "—"],
            ]}
          />
        </Panel>

        <Panel title="Zdraví Pi">
          <KeyValues
            rows={[
              ["teplota", <span key="t" className={TEXT[tempLevel]}>{fmtTemp(m?.temp)}</span>],
              ["CPU frekvence", `${fmtGHz(m?.freq)} (max ${fmtGHz(m?.freqMax)})`],
              ["větrák", fmtPct(m?.fan)],
              ["PoE příkon", `${fmtWatts(m?.poeWatts)} při ${fmtVolts(m?.poeVolts)}`],
              ["port switche", m?.poePort ? `${m.poePort} (gigabitEthernet 1/0/${m.poePort})` : "—"],
              [
                "podpětí",
                undervoltage === undefined ? (
                  "—"
                ) : undervoltage ? (
                  <span key="u" className="text-crit">zaznamenáno od bootu</span>
                ) : (
                  "ne"
                ),
              ],
              ["zátěž (1 min)", isNum(load1) ? load1.toFixed(2) : "—"],
              ["uptime", fmtDuration(m?.uptime)],
            ]}
          />
          {node && (
            <div className="mt-3 border-t border-line pt-2">
              <div className="mb-1 text-[11px] text-muted">podmínky (conditions)</div>
              <ul className="space-y-0.5 text-xs">
                {node.conditions.map((c) => {
                  const level: Level =
                    c.type === "Ready"
                      ? c.status === "True"
                        ? "ok"
                        : "crit"
                      : PRESSURE_CONDITIONS.has(c.type)
                        ? c.status === "False"
                          ? "ok"
                          : "crit"
                        : "none"; // informační podmínka (např. EtcdIsVoter z k3s)
                  return (
                    <li key={c.type} className="flex items-center gap-2" title={c.message}>
                      <Dot level={level} />
                      <span className="flex-1">{c.type}</span>
                      <span className="text-muted">{c.status}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>

        <Panel title="Právě teď">
          <KeyValues
            rows={[
              ["CPU", <Usage key="c" value={m?.cpu} level={levelOf("cpu", m?.cpu)} />],
              [
                "RAM",
                <Usage
                  key="r"
                  value={m?.ram}
                  level={levelOf("ram", m?.ram)}
                  extra={`${fmtBytes(memUsed)} / ${fmtBytes(m?.memTotal)}`}
                />,
              ],
              ["disk /", <Usage key="d" value={m?.disk} level={levelOf("disk", m?.disk)} />],
              ["síť ↓", fmtRate(m?.rx)],
              ["síť ↑", fmtRate(m?.tx)],
            ]}
          />
        </Panel>
      </div>

      <Panel title="Posledních 6 hodin" aside={`krok ${stepSeconds / 60} min`}>
        {h ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Chart label="teplota" values={h.temp} format={fmtTemp} level={tempLevel} min={30} max={85} />
            <Chart label="CPU" values={h.cpu} format={fmtPct} level={levelOf("cpu", m?.cpu)} min={0} max={100} />
            <Chart label="RAM" values={h.ram} format={fmtPct} level={levelOf("ram", m?.ram)} min={0} max={100} />
            <Chart label="síť ↓" values={h.rx} format={fmtRate} level="ok" min={0} />
            <Chart label="síť ↑" values={h.tx} format={fmtRate} level="ok" min={0} />
            <Chart label="PoE příkon" values={h.poe} format={fmtWatts} level="ok" min={0} />
          </div>
        ) : (
          <Empty>Historie z Promethea není k dispozici.</Empty>
        )}
      </Panel>

      <Panel title={`Pody na nodu (${pods.length})`}>
        {pods.length > 0 ? (
          <table className="w-full table-fixed text-xs">
            <colgroup>
              <col />
              <col className="w-12" />
              <col className="w-36" />
              <col className="w-10" />
              <col className="w-16" />
            </colgroup>
            <PodTableHead showNode={false} />
            <tbody>
              {pods.map((p) => (
                <PodRow key={`${p.namespace}/${p.name}`} pod={p} now={now} showNode={false} />
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>Na tomhle nodu teď nic neběží.</Empty>
        )}
      </Panel>

      <Panel title="Události nodu a jeho podů">
        <EventList events={events} now={now} />
      </Panel>
    </div>
  );
}
