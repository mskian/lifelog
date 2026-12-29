FROM node:24-alpine AS base
WORKDIR /var/www/lifelog
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm@latest

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM base AS dependencies
RUN pnpm install --prod --frozen-lockfile

FROM node:24-alpine AS runner
WORKDIR /var/www/lifelog
ENV NODE_ENV=production DATA_DIR=/data TZ=Asia/Kolkata
RUN apk add --no-cache tzdata && mkdir -p /data && chown 1000:1000 /data
COPY --from=dependencies /var/www/lifelog/node_modules ./node_modules
COPY --from=build /var/www/lifelog/dist ./dist
COPY package.json LICENSE ./
COPY server ./server
COPY cli ./cli
COPY src/lib/format.ts ./src/lib/format.ts
USER 1000:1000
EXPOSE 4827
HEALTHCHECK --interval=5s --timeout=5s --start-period=10s --retries=6 CMD ["node","--max-old-space-size=48","-e","fetch('http://127.0.0.1:'+(process.env.PORT||4827)+'/api/reachable',{method:'HEAD',signal:AbortSignal.timeout(3500)}).then(r=>process.exit(r.status===204&&r.headers.get('x-lifelog-ready')==='1'?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/start.mjs"
