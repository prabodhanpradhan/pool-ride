# Build context is the repository root (see docker-compose.yml) so the
# OpenAPI contract in /openapi can be included in the image.

FROM node:22-alpine AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app/server
COPY --from=deps /app/server/node_modules ./node_modules
COPY server/ ./
RUN npm run build

FROM node:22-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/server/dist ./dist
# SQL migrations, applied by the one-off "migrate" service before the API starts
COPY --from=build /app/server/drizzle ./drizzle
# The API reads the contract from ../../../openapi relative to dist/plugins
COPY openapi /app/openapi
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
