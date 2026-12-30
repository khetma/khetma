FROM node:26-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS builder
# Optional: the same key for every build keeps pages that are already open working after an update.
ARG NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
# The scripts use the `pg` that the standalone build already carries.
COPY --chown=node:node db ./db
COPY --chown=node:node scripts/migrate.mjs scripts/stats.mjs scripts/remove.mjs ./scripts/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/live || exit 1
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node server.js"]
