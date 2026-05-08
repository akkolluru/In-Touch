#!/bin/sh
set -e

echo "Starting InTouch Docker Entrypoint..."

# Ensure the data directory exists
mkdir -p /app/data

# Run Prisma database migrations to ensure the SQLite schema is up to date
# We use deploy in production, or db push if migrations aren't strictly tracked
# Ensure the DATABASE_URL environment variable is explicitly exported for Prisma 7
export DATABASE_URL="${DATABASE_URL:-file:/app/data/db.sqlite}"

# Clean up stale Chromium lockfiles that cause "profile in use" errors after container restarts
echo "Cleaning up stale Chromium lockfiles..."
find /app/data -name "SingletonLock" -delete || true
find /app/data -name "SingletonCookie" -delete || true

echo "Initializing database..."
npx prisma@6.2.1 db push --accept-data-loss --skip-generate

# Execute the main process (Next.js standalone server)
echo "Starting Next.js server..."
exec node server.js
