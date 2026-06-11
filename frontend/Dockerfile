# ── Frontend Dockerfile ─────────────────────────────────────────────────────
# Stages:
#   deps    → install node_modules (shared by dev + builder)
#   dev     → dev server image  (docker-compose.yml uses target: dev)
#   builder → next build (standalone output)
#   runner  → minimal production image (~150 MB, docker-compose.prod.yml)

# ── Stage 1: install dependencies ───────────────────────────────────────────
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ── Stage 2: development image ───────────────────────────────────────────────
# docker-compose.yml targets this stage so the image carries Linux node_modules.
# The bind-mount (./frontend:/app) overlays source; the anonymous volume
# (/app/node_modules) keeps these Linux binaries intact on Windows/macOS hosts.
FROM deps AS dev
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_IGNORE_INCORRECT_LOCKFILE=1
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]

# ── Stage 3: build the Next.js app (standalone output) ──────────────────────
FROM deps AS builder
COPY . .
# NEXT_PUBLIC_* vars must be available at build time (passed as --build-arg)
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ── Stage 4: production runner ───────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Copy only the standalone bundle + static assets (no node_modules needed)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
