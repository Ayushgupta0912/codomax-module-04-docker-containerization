# syntax=docker/dockerfile:1
# Stage 1: keep the application source in a build/staging stage.
FROM node:22-alpine AS build
WORKDIR /src
COPY server.js ./server.js
COPY public ./public
RUN mkdir -p /out && cp ./server.js /out/server.js && cp -R ./public /out/public

# Stage 2: small runtime image containing only the application files.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_FILE=/app/data/tasks.json
WORKDIR /app
RUN addgroup -S -g 10001 app && \
    adduser -S -D -H -u 10001 -G app app && \
    mkdir -p /app/data && chown -R app:app /app
COPY --from=build --chown=app:app /out/ ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "server.js"]
