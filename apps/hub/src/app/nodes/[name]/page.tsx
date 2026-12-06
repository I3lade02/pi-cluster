import Link from "next/link";
import { Suspense } from "react";
import { NodeDetail } from "@/components/sections/NodeDetail";
import { Skeleton } from "@/components/ui";

// [name] ve jméně složky = dynamický segment URL: /nodes/node1, /nodes/node2…
// params je Promise. Neawaitujeme ho tady, ale až uvnitř <Suspense>,
// aby Next mohl kostru stránky (odkaz zpět) připravit předem.
export default function NodePage({ params }: { params: Promise<{ name: string }> }) {
  return (
    <div className="space-y-4">
      <Link href="/" className="text-xs text-muted hover:text-accent">
        ← zpět na přehled
      </Link>
      <Suspense fallback={<Skeleton rows={10} />}>
        <NodeDetail params={params} />
      </Suspense>
    </div>
  );
}
