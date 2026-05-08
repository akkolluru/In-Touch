# ---------------------------------------------------------
# Stage 1: Dependencies
# ---------------------------------------------------------
FROM node:20-slim AS deps
WORKDIR /app

# Install OpenSSL for Prisma
RUN apt-get update -y && apt-get install -y openssl

# Copy package management files
COPY package.json package-lock.json ./
# Copy Prisma schema
COPY prisma ./prisma/

# Dummy environment variable for Prisma generation
ENV DATABASE_URL="file:./dev.db"

# Install all dependencies
RUN npm ci

# Generate Prisma client
RUN npx prisma generate

# ---------------------------------------------------------
# Stage 2: Builder
# ---------------------------------------------------------
FROM node:20-slim AS builder
WORKDIR /app

# Disable Next.js telemetry
ENV NEXT_TELEMETRY_DISABLED=1

# Dummy environment variables for Next.js build-time checks
ENV DATABASE_URL="file:./dev.db"
ENV DASHBOARD_PIN="0000"

# Install OpenSSL for Prisma
RUN apt-get update -y && apt-get install -y openssl

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Ensure Prisma client is available in the builder context
RUN npx prisma generate

# Build the Next.js application, log errors if it fails
RUN npm run build || (echo 'Build failed, showing logs...' && exit 1)

# ---------------------------------------------------------
# Stage 3: Runner
# ---------------------------------------------------------
FROM node:20-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
# Tell Next.js we are running in a Docker container
ENV NEXT_TELEMETRY_DISABLED=1

# ---------------------------------------------------------
# CRITICAL: Puppeteer / Chromium Dependencies for Debian Slim
# ---------------------------------------------------------
RUN apt-get update -y && apt-get install -y \
    chromium \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcairo2 \
    libx11-xcb1 \
    libx11-6 \
    libxcb1 \
    libxext6 \
    libxi6 \
    fonts-liberation \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Skip Puppeteer's internal Chromium download
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
# Point Puppeteer to the apt-installed Chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Ensure data directory exists for SQLite and WA Session
RUN mkdir -p /app/data && chown -R node:node /app/data

# Copy standalone output from builder
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Copy Prisma schema and migrations so db push/deploy works in production
COPY --from=builder /app/prisma ./prisma

# Copy entrypoint script
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

# Use a non-root user for security
USER node

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
