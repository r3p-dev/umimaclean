# Production image (docs/SETUP.md §5, ARCHITECTURE D142). Build with the Docker format so the
# HEALTHCHECK is kept (the OCI format has no health check field):
#   podman build --format docker -t localhost/umimaclean:1.0.0 .
ARG NODE_IMAGE=docker.io/library/node:24.24.0-trixie-slim@sha256:dba4ec110a0d6a2f5c030319586a231e634325e344b80577e25f9cbf303aa6f7

FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN node ace build

FROM ${NODE_IMAGE} AS production
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3333
WORKDIR /app
COPY --from=build /src/build ./
RUN npm ci --omit=dev \
    && rm -rf /root/.npm \
    && mkdir -p storage/uploads public/tiles \
    && chown node:node storage/uploads
# The code stays root-owned and read-only for the app; only the uploads folder is writable.
USER node
EXPOSE 3333
# Liveness only (D143): restarting helps when the process stops answering, not when the database blips.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/health/live').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "bin/server.js"]
