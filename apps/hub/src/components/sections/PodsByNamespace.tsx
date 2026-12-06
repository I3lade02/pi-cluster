import { Badge, ErrorBox } from "@/components/ui";
import { fmtAge, plural } from "@/lib/format";
import { listPods, type PodInfo } from "@/lib/kube";
import { requestTime } from "@/lib/time";

/** Řádek s podem (sdílí ho i detail nodu). */
export function PodRow({ pod, now, showNode = true }: { pod: PodInfo; now: number; showNode?: boolean }) {
  return (
    <tr className="border-t border-line/60">
      <td className="max-w-0 truncate py-1 pr-3" title={pod.name}>
        {pod.name}
      </td>
      {showNode && <td className="py-1 pr-3 text-muted">{pod.node ?? "—"}</td>}
      <td
        className={`py-1 pr-3 text-right ${pod.phase === "Running" && pod.ready < pod.total ? "text-warn" : "text-muted"}`}
      >
        {pod.ready}/{pod.total}
      </td>
      <td className={`py-1 pr-3 ${pod.problem ? "text-crit" : pod.phase === "Succeeded" ? "text-muted" : ""}`}>
        {pod.status}
      </td>
      <td className={`py-1 pr-3 text-right ${pod.restarts > 0 ? "text-warn" : "text-muted"}`}>
        {pod.restarts}
      </td>
      <td className="py-1 text-right text-muted">{fmtAge(pod.startedAt, now)}</td>
    </tr>
  );
}

export function PodTableHead({ showNode = true }: { showNode?: boolean }) {
  return (
    <thead>
      <tr className="text-left text-[11px] text-muted">
        <th className="py-1 pr-3 font-normal">pod</th>
        {showNode && <th className="py-1 pr-3 font-normal">node</th>}
        <th className="py-1 pr-3 text-right font-normal">ready</th>
        <th className="py-1 pr-3 font-normal">stav</th>
        <th className="py-1 pr-3 text-right font-normal">↻</th>
        <th className="py-1 text-right font-normal">věk</th>
      </tr>
    </thead>
  );
}

/** Pody seskupené podle namespace. Namespace s problémem je rovnou rozbalený. */
export async function PodsByNamespace() {
  const now = await requestTime();
  let pods: PodInfo[];
  try {
    pods = await listPods();
  } catch (e) {
    return <ErrorBox source="Kubernetes API" error={e} />;
  }

  const groups = new Map<string, PodInfo[]>();
  for (const p of pods) groups.set(p.namespace, [...(groups.get(p.namespace) ?? []), p]);
  const problems = pods.filter((p) => p.problem).length;

  return (
    <div>
      <p className="mb-2 text-xs text-muted">
        {pods.length} {plural(pods.length, "pod", "pody", "podů")} · {groups.size}{" "}
        {plural(groups.size, "namespace", "namespacy", "namespaců")}
        {problems > 0 && <span className="text-crit"> · {problems} v potížích</span>}
      </p>
      <div className="divide-y divide-line border-y border-line">
        {[...groups].map(([ns, list]) => {
          const running = list.filter((p) => p.phase === "Running").length;
          const finished = list.filter((p) => p.phase === "Succeeded").length;
          const bad = list.filter((p) => p.problem).length;
          const restarts = list.reduce((sum, p) => sum + p.restarts, 0);

          return (
            // <details> je nativní HTML rozbalovátko, nepotřebuje žádný JavaScript.
            <details key={ns} open={bad > 0} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 py-1.5 hover:text-accent">
                <span className="text-muted transition-transform group-open:rotate-90" aria-hidden>
                  ›
                </span>
                <span className="flex-1 truncate">{ns}</span>
                {bad > 0 && <Badge level="crit">{bad} v potížích</Badge>}
                <span className="w-24 text-right text-xs text-muted">
                  {running}/{list.length - finished} běží
                </span>
                <span
                  className={`w-12 text-right text-xs ${restarts > 0 ? "text-warn" : "text-muted"}`}
                  title="součet restartů kontejnerů"
                >
                  ↻ {restarts}
                </span>
              </summary>
              <table className="mb-2 w-full table-fixed text-xs">
                <colgroup>
                  <col />
                  <col className="w-16" />
                  <col className="w-12" />
                  <col className="w-36" />
                  <col className="w-10" />
                  <col className="w-16" />
                </colgroup>
                <PodTableHead />
                <tbody>
                  {list.map((p) => (
                    <PodRow key={p.name} pod={p} now={now} />
                  ))}
                </tbody>
              </table>
            </details>
          );
        })}
      </div>
    </div>
  );
}
