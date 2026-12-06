import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Při buildu poskládá do .next/standalone jen to, co server opravdu potřebuje.
  // Z toho pak uděláme malý Docker image.
  output: "standalone",

  // Výchozí nastavení z create-next-app: data jsou dynamická,
  // dokud je výslovně necacheuješ přes "use cache".
  cacheComponents: true,
  partialPrefetching: true,

  // Kubernetes klienta nebalíme do bundlu, Node ho načte normálně z node_modules.
  // Má spoustu závislostí (websockety, auth pluginy), které bundler nepotřebuje řešit.
  serverExternalPackages: ["@kubernetes/client-node"],

  // Neposílat hlavičku "X-Powered-By: Next.js".
  poweredByHeader: false,

  // Tailwind 4 přes Turbopack: každé CSS projde Tailwind loaderem.
  // (Tohle vygeneroval create-next-app. Bez toho Tailwind nevygeneruje žádné třídy.)
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
