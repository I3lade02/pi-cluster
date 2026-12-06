"use client";

// Klientská komponenta: běží v prohlížeči, takže smí používat useEffect a časovače.
// router.refresh() požádá server o nové vykreslení serverových komponent.
// Stránka se nepřenačte, jen se vymění data.

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  // useTransition nám řekne, kdy obnovení ještě běží (isPending).
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (paused) return;

    const refresh = () => {
      // Záložka na pozadí: nic neobnovujeme, ať Pi nedělá zbytečnou práci.
      if (document.visibilityState !== "visible") return;
      startTransition(() => router.refresh());
    };

    const id = window.setInterval(refresh, seconds * 1000);
    // Po návratu na záložku hned obnovíme.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [paused, seconds, router]);

  const dot = isPending ? "animate-pulse bg-accent" : paused ? "bg-muted" : "bg-ok";

  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span className={`inline-block size-1.5 rounded-full ${dot}`} aria-hidden />
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        className="hover:text-fg"
      >
        {isPending ? "obnovuji…" : "obnovit"}
      </button>
      <span aria-hidden>·</span>
      <button type="button" onClick={() => setPaused((p) => !p)} className="hover:text-fg">
        {paused ? "auto: pauza" : `auto: ${seconds} s`}
      </button>
    </div>
  );
}
