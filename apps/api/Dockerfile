FROM node:22-alpine
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --no-frozen-lockfile
COPY . .
RUN pnpm --filter @momken/api db:generate
RUN pnpm --filter @momken/api build
ENV NODE_ENV=production
EXPOSE 3001
CMD ["sh", "-c", "pnpm --filter @momken/api db:push && pnpm --filter @momken/api start:prod"]
