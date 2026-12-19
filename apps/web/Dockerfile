FROM node:22-alpine
WORKDIR /workspace
RUN npm install --global pnpm@10.28.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/ packages/
RUN pnpm install --frozen-lockfile --filter @momken/web...
COPY . .
RUN pnpm build:packages
RUN pnpm --filter @momken/web build
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["pnpm", "--filter", "@momken/web", "start"]
