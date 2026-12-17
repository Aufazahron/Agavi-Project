# syntax=docker/dockerfile:1
# Satu image untuk container "app": Next.js (frontend + backend).
FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json .npmrc ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# Cache unduhan npm disimpan BuildKit, jadi build ulang tidak mengunduh semua paket dari nol.
RUN --mount=type=cache,target=/root/.npm DATABASE_URL=postgresql://build:build@localhost:5432/build npm ci --prefer-offline
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate && npm run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN apk add --no-cache libc6-compat && mkdir -p /app/uploads && chown node:node /app/uploads
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
# Migrasi database -> seed (aman diulang) -> jalankan server
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && npx next start"]
