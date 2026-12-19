FROM node:22-alpine
WORKDIR /workspace
RUN npm install --global pnpm@10.28.0
COPY package.json pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --no-frozen-lockfile --filter @momken/api...
COPY . .
RUN pnpm --filter @momken/api db:generate
RUN pnpm --filter @momken/api build
ENV NODE_ENV=production
EXPOSE 3001
CMD ["sh", "-c", "pnpm --filter @momken/api db:migrate:deploy && pnpm --filter @momken/api start:prod"]
