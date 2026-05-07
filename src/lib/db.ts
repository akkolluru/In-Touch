// =============================================================================
// InTouch — Prisma Client Singleton
// Prevents multiple PrismaClient instances during Next.js hot reload in dev.
// Reference: ARCHITECTURE.md §7 — src/lib/db.ts
// =============================================================================

import { PrismaClient } from "@prisma/client";

// Extend globalThis to store the Prisma singleton across hot reloads.
// In production, this is a no-op since the module is loaded once.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Singleton Prisma client.
 *
 * Why this pattern?
 * - In development, Next.js hot-reloads modules on every save.
 * - Without this, each reload creates a new PrismaClient, exhausting
 *   connection limits (even with SQLite, leaked clients waste memory).
 * - Storing the client on globalThis ensures it persists across reloads.
 * - In production, this just creates a single instance on first import.
 */
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
