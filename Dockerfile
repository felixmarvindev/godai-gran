# syntax=docker/dockerfile:1

FROM node:20-alpine AS build
WORKDIR /app

ENV HUSKY=0

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/platform-kernel/package.json packages/platform-kernel/
COPY packages/channels/package.json packages/channels/
COPY packages/gran/package.json packages/gran/
COPY packages/scheduler/package.json packages/scheduler/

RUN npm ci --ignore-scripts

COPY . .

RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HUSKY=0

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/platform-kernel/package.json packages/platform-kernel/
COPY packages/channels/package.json packages/channels/
COPY packages/gran/package.json packages/gran/
COPY packages/scheduler/package.json packages/scheduler/

RUN npm ci --omit=dev --ignore-scripts

COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/packages/platform-kernel/dist ./packages/platform-kernel/dist
COPY --from=build /app/packages/channels/dist ./packages/channels/dist
COPY --from=build /app/packages/gran/dist ./packages/gran/dist
COPY --from=build /app/packages/scheduler/dist ./packages/scheduler/dist
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "apps/api/dist/index.js"]
