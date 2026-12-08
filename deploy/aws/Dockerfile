# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY web/package.json web/package.json
COPY publico/package.json publico/package.json
RUN npm ci --no-audit --no-fund

FROM build AS build-backend
COPY tsconfig*.json ./
COPY src/ src/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS backend
WORKDIR /app
ENV NODE_ENV=production NODE_EXTRA_CA_CERTS=/app/rds-ca.pem
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/rds-ca.pem
RUN chmod 644 /app/rds-ca.pem
COPY --from=build-backend /app/node_modules node_modules
COPY --from=build-backend /app/dist dist
COPY migrations/ migrations/
COPY deploy/aws/entorno.cjs deploy/aws/migrar.cjs deploy/aws/
USER node
EXPOSE 3400
ENTRYPOINT ["node", "--require", "./deploy/aws/entorno.cjs"]
CMD ["dist/main.js"]

FROM build AS build-portal
ENV NEXT_TELEMETRY_DISABLED=1
COPY publico/ publico/
RUN npm run build --workspace publico && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS portal
WORKDIR /app/publico
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3200
COPY --from=build-portal /app/node_modules /app/node_modules
COPY --from=build-portal --chown=node:node /app/publico .
USER node
EXPOSE 3200
CMD ["node", "../node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]

FROM build AS build-console
ARG VITE_API_URL
ARG VITE_PUBLIC_URL
ENV VITE_GIS_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
COPY web/ web/
RUN npm run build --workspace web

FROM caddy:2-alpine AS demo-edge
COPY --from=build-console /app/web/dist /srv/console
COPY deploy/aws/Caddyfile /etc/caddy/Caddyfile
