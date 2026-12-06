import { Badge, Empty, ErrorBox } from "@/components/ui";
import { fmtAge, plural } from "@/lib/format";
import { listEvents, type EventInfo } from "@/lib/kube";
import { requestTime } from "@/lib/time";

/** Seznam událostí (sdílí ho přehled i detail nodu). */
export function EventList({ events, now }: { events: EventInfo[]; now: number }) {
  if (events.length === 0) return <Empty>Žádné události.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {events.map((e, i) => (
        <li key={`${e.namespace}/${e.object}/${e.reason}/${i}`} className="py-1.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-muted" title={e.lastSeen?.toISOString()}>
              {fmtAge(e.lastSeen, now)}
            </span>
            <Badge level={e.type === "Warning" ? "warn" : "none"}>{e.reason ?? e.type}</Badge>
            <span className="truncate text-muted">
              {e.kind?.toLowerCase()}/{e.object}
              {e.namespace && <span className="text-muted/70"> · {e.namespace}</span>}
            </span>
            {e.count > 1 && <span className="ml-auto shrink-0 text-muted">×{e.count}</span>}
          </div>
          {e.message && <p className="mt-0.5 line-clamp-2 pl-16 text-fg/90">{e.message}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Posledních N událostí v celém clusteru. Varování jsou zvýrazněná. */
export async function RecentEvents({ limit = 15 }: { limit?: number }) {
  const now = await requestTime();
  let events: EventInfo[];
  try {
    events = await listEvents();
  } catch (e) {
    return <ErrorBox source="Kubernetes API" error={e} />;
  }
  const warnings = events.filter((e) => e.type === "Warning").length;

  return (
    <div>
      <p className="mb-1 text-xs text-muted">
        {events.length} {plural(events.length, "událost", "události", "událostí")} v paměti clusteru
        {warnings > 0 && <span className="text-warn"> · {warnings} varování</span>}
      </p>
      <EventList events={events.slice(0, limit)} now={now} />
    </div>
  );
}
