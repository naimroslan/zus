FROM node:20-slim
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

COPY . .

# Default command; overridden per service in docker-compose.yml.
CMD ["pnpm", "dev:api"]
