FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@12.22.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL=file:/tmp/build.db BETTER_AUTH_URL=http://localhost:3000 BETTER_AUTH_SECRET=temporary-not-a-runtime-secret-for-build pnpm build && mkdir -p data storage && chown -R node:node data storage .next
USER node
ENV NODE_ENV=production
CMD ["sh","-ec","pnpm exec prisma migrate deploy && node scripts/admin.mjs && exec node_modules/.bin/next start -H 0.0.0.0"]
