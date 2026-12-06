import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/AutoRefresh";
import { UpdatedAt } from "@/components/UpdatedAt";
import { REFRESH_SECONDS } from "@/lib/config";
import "./globals.css";

// Font se stáhne při buildu a pak ho servíruje náš server.
// Prohlížeč nevolá Google a cluster nepotřebuje internet.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"], // latin-ext kvůli české diakritice
});

export const metadata: Metadata = {
  title: "pi-cluster hub",
  description: "Přehled domácího Kubernetes clusteru",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="cs" className={geistMono.variable}>
      <body className="min-h-screen bg-canvas font-mono text-sm text-fg antialiased">
        <header className="sticky top-0 z-10 border-b border-line bg-canvas/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2">
            <Link href="/" className="text-base">
              <span className="text-accent">pi-cluster</span>
              <span className="text-muted"> / hub</span>
            </Link>
            <div className="flex items-center gap-4 text-xs text-muted">
              {/* Statická část stránky je hotová hned, čas dorazí s daty. */}
              <Suspense fallback={<span>načítám…</span>}>
                <UpdatedAt />
              </Suspense>
              <AutoRefresh seconds={REFRESH_SECONDS} />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4">{children}</main>

        <footer className="mx-auto max-w-7xl px-4 pb-6 text-[11px] text-muted">
          jen čtení · data z Promethea a Kubernetes API
        </footer>
      </body>
    </html>
  );
}
