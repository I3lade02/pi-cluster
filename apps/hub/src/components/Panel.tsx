import type { ReactNode } from "react";

type PanelProps = {
  title: string;
  // Volitelný obsah do pravého rohu hlavičky.
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Panel({ title, aside, className = "", children }: PanelProps) {
  return (
    <section className={`rounded border border-line bg-panel ${className}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
        <h2 className="text-xs uppercase tracking-widest text-muted">{title}</h2>
        {aside && <div className="text-xs text-muted">{aside}</div>}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}
