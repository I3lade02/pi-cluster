# syntax=docker/dockerfile:1

# Vícefázový build: každé FROM ... AS ... začíná od čistého image.
# Do výsledného image (runner) se zkopíruje jen to, co je potřeba k běhu,
# takže v něm nejsou zdrojáky, dev závislosti ani npm cache.

ARG NODE_VERSION=26-slim

# ---------- 1. deps: závislosti přesně podle package-lock.json
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Cache pro npm přežije mezi buildy, další build je tak rychlejší.
RUN --mount=type=cache,target=/root/.npm npm ci

# ---------- 2. builder: next build
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Složka public je prázdná a git prázdné složky neukládá. Runner ji ale kopíruje.
RUN mkdir -p public && npm run build

# ---------- 3. runner: jen Node a výstup buildu
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Next si do .next zapisuje cache, takže složka musí patřit uživateli node.
RUN mkdir .next && chown node:node .next

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# Uživatel "node" (UID 1000) už v oficiálním image je. Nespouštíme jako root.
USER node

EXPOSE 3000
CMD ["node", "server.js"]
