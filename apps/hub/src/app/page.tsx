import { Suspense } from "react";
import { Panel } from "@/components/Panel";
import { Apps } from "@/components/sections/Apps";
import { ClusterSummary, SummarySkeleton } from "@/components/sections/ClusterSummary";
import { RecentEvents } from "@/components/sections/Events";
import { NodesTable } from "@/components/sections/NodesTable";
import { PodsByNamespace } from "@/components/sections/PodsByNamespace";
import { Workloads } from "@/components/sections/Workloads";
import { Skeleton } from "@/components/ui";

// Stránka samotná je statická kostra (Next ji předrenderuje při buildu).
// Každá sekce s daty je async komponenta v <Suspense>: vykreslí se až za běhu
// a dorazí streamem, jakmile má data. Do té doby je vidět fallback.
export default function OverviewPage() {
  return (
    <div className="space-y-4">
      <Suspense fallback={<SummarySkeleton />}>
        <ClusterSummary />
      </Suspense>

      <Panel title="Nody" aside="grafy: posledních 60 min">
        <Suspense fallback={<Skeleton rows={5} />}>
          <NodesTable />
        </Suspense>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel title="Pody podle namespace">
            <Suspense fallback={<Skeleton rows={6} />}>
              <PodsByNamespace />
            </Suspense>
          </Panel>
          <Panel title="Workloady">
            <Suspense fallback={<Skeleton rows={6} />}>
              <Workloads />
            </Suspense>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Aplikace">
            <Suspense fallback={<Skeleton rows={2} />}>
              <Apps />
            </Suspense>
          </Panel>
          <Panel title="Poslední události">
            <Suspense fallback={<Skeleton rows={6} />}>
              <RecentEvents />
            </Suspense>
          </Panel>
        </div>
      </div>
    </div>
  );
}
