# Production image: one container runs nginx (port 5000), the API (3000), the
# workers and the Next.js server (4200) under pm2.
#
# Build from the repository root:
#   docker build -f deploy/Dockerfile -t postitza-app .
# Pull the official Node image through Google's Docker Hub mirror: the shared
# GitHub-hosted runner IP hits Docker Hub's anonymous rate limit (429).
FROM mirror.gcr.io/library/node:22.23.4-bookworm-slim

ARG NEXT_PUBLIC_VERSION
ENV NEXT_PUBLIC_VERSION=$NEXT_PUBLIC_VERSION
ENV NODE_ENV=production

# ffmpeg is needed for clipping, nginx fronts the three Node processes.
RUN apt-get update && apt-get install -y --no-install-recommends \
    g++ \
    make \
    python3-pip \
    bash \
    nginx \
    ffmpeg \
    ca-certificates \
&& rm -rf /var/lib/apt/lists/*

RUN addgroup --system www \
 && adduser --system --ingroup www --home /www --shell /usr/sbin/nologin www \
 && mkdir -p /www /uploads \
 && chown -R www:www /www /var/lib/nginx /uploads

RUN npm --no-update-notifier --no-fund --global install pnpm@10.6.1 pm2

WORKDIR /app

COPY . /app
COPY var/docker/nginx.conf /etc/nginx/nginx.conf

RUN pnpm install --frozen-lockfile
RUN NODE_OPTIONS="--max-old-space-size=4096" pnpm run build

EXPOSE 5000

# pm2-run pushes the schema (db push) and then supervises the four processes.
CMD ["sh", "-c", "nginx && pnpm run pm2-run"]
