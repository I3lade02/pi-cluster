import { connection } from "next/server";
import { Badge, Empty, ErrorBox } from "@/components/ui";
import { ingressBaseUrl } from "@/lib/config";
import { APP_ANNOTATIONS, listApps, type AppLink } from "@/lib/kube";

/** Odkazy na aplikace v clusteru, poskládané z Ingressů. */
export async function Apps() {
  await connection();
  let apps: AppLink[];
  try {
    apps = await listApps(ingressBaseUrl());
  } catch (e) {
    return <ErrorBox source="Kubernetes API" error={e} />;
  }

  return (
    <div className="space-y-3">
      {apps.length === 0 ? (
        <Empty>V clusteru zatím není žádný Ingress.</Empty>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {apps.map((app) => (
            <a
              key={app.href}
              href={app.href}
              target="_blank"
              rel="noreferrer"
              className="group block rounded-sm border border-line px-3 py-2 transition-colors hover:border-accent/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate group-hover:text-accent">{app.name}</span>
                  {app.isPublic && (
                    <Badge level="warn" title="Dostupné z internetu přes Tailscale Funnel">
                      veřejné
                    </Badge>
                  )}
                </span>
                <span className="text-muted group-hover:text-accent" aria-hidden>
                  ↗
                </span>
              </div>
              <div className="truncate text-xs text-muted">
                {app.description ?? `${app.namespace} · ${app.service ?? app.ingress}`}
              </div>
              <div className="truncate text-[11px] text-muted/70">{app.href}</div>
            </a>
          ))}
        </div>
      )}
      <p className="text-[11px] leading-4 text-muted">
        Jméno a popis nastavíš anotacemi <code className="text-fg/80">{APP_ANNOTATIONS.name}</code> a{" "}
        <code className="text-fg/80">{APP_ANNOTATIONS.description}</code> na Ingressu, skryješ ho přes{" "}
        <code className="text-fg/80">{APP_ANNOTATIONS.hide}: &quot;true&quot;</code>. Štítek „veřejné“ mají Ingressy
        s <code className="text-fg/80">tailscale.com/funnel: &quot;true&quot;</code>.
      </p>
    </div>
  );
}
