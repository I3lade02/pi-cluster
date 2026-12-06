import { connection } from "next/server";
import { Badge, Dot, ErrorBox } from "@/components/ui";
import { listWorkloads, type Workload } from "@/lib/kube";
import type { Level } from "@/lib/status";

const KIND: Record<Workload["kind"], string> = {
  Deployment: "deploy",
  StatefulSet: "sts",
  DaemonSet: "ds",
};

function levelOfWorkload(w: Workload): Level {
  if (w.desired === 0) return "none";
  if (w.ready >= w.desired) return "ok";
  return w.ready === 0 ? "crit" : "warn";
}

/** Deploymenty, StatefulSety a DaemonSety: kolik replik má běžet a kolik je připraveno. */
export async function Workloads() {
  await connection();
  let workloads: Workload[];
  try {
    workloads = await listWorkloads();
  } catch (e) {
    return <ErrorBox source="Kubernetes API" error={e} />;
  }

  const groups = new Map<string, Workload[]>();
  for (const w of workloads) groups.set(w.namespace, [...(groups.get(w.namespace) ?? []), w]);

  return (
    <div className="space-y-3">
      {[...groups].map(([ns, list]) => (
        <div key={ns}>
          <div className="mb-1 text-[11px] text-muted">{ns}</div>
          <ul className="space-y-0.5">
            {list.map((w) => {
              const level = levelOfWorkload(w);
              return (
                <li key={`${w.kind}/${w.name}`} className="flex items-center gap-2">
                  <Dot level={level} />
                  <span className="w-14 shrink-0">
                    <Badge>{KIND[w.kind]}</Badge>
                  </span>
                  <span className="flex-1 truncate" title={w.name}>
                    {w.name}
                  </span>
                  <span
                    className={`text-xs ${level === "crit" ? "text-crit" : level === "warn" ? "text-warn" : "text-muted"}`}
                    title="připraveno / požadováno"
                  >
                    {w.ready}/{w.desired}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
