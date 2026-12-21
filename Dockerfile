# Alpine 3.24 supplies the PostgreSQL 16 client used for backups and restores.
FROM node:22-alpine3.24 AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG REQUIRE_SCANNER_INSTALLER=false
RUN node scripts/verify-scanner-release.mjs scanner-installer "$REQUIRE_SCANNER_INSTALLER"
RUN npx tsx scripts/write-review-build-manifest.ts && npx prisma generate && NODE_OPTIONS=--max-old-space-size=3328 npm run build

FROM base AS runner
ENV NODE_ENV=production
# Match the supported postgres:16 services; newer pg_dump output is not
# backwards-compatible even when it originally read a PostgreSQL 16 server.
RUN apk add --no-cache postgresql16-client flock
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/build-source-manifest.json ./build-source-manifest.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/scanner-installer ./scanner-installer
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/docker-entrypoint.sh ./docker-entrypoint.sh
EXPOSE 3000
CMD ["./docker-entrypoint.sh"]
