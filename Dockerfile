FROM node:18-alpine AS base
RUN npm install -g pnpm@10

# ---- Dependencies ----
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN pnpm install --frozen-lockfile

# ---- Build ----
FROM deps AS build
WORKDIR /app
COPY tsconfig.base.json ./
COPY packages/ packages/
RUN pnpm --filter @poker/shared build
RUN pnpm --filter @poker/client build
RUN pnpm --filter @poker/server build

# ---- Production ----
FROM node:18-alpine AS production
RUN npm install -g pnpm@10
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/server/node_modules ./packages/server/node_modules
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/server/dist ./packages/server/dist
COPY --from=build /app/packages/server/package.json ./packages/server/
COPY --from=build /app/packages/client/dist ./packages/client/dist

# Serve frontend via express static
COPY package.json pnpm-workspace.yaml ./

ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001

CMD ["node", "packages/server/dist/index.js"]
