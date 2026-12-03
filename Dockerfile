# Étape 1 : Builder
FROM node:24-alpine AS builder

WORKDIR /app

# Activer pnpm 11.20.0 (aligné strictement avec la CI GitHub et packageManager)
RUN corepack enable && corepack prepare pnpm@11.20.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma/
COPY prisma7.config.ts tsconfig.json tsconfig.build.json nest-cli.json ./

RUN pnpm install --frozen-lockfile

COPY src ./src

RUN pnpm exec prisma generate
RUN pnpm run build

# Étape 2 : Production Runtime
FROM node:24-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@11.20.0 --activate \
  && mkdir -p /app/storage/census /app/storage/associations

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma/
COPY prisma7.config.ts ./

# Réutiliser les modules, les sources (requis par prisma/seed.ts) et dist compilé
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/dist ./dist

EXPOSE 3000

CMD ["node", "dist/main.js"]
