// =============================================================================
// InTouch — Pino Logger
// Structured JSON logging with timestamp and level configuration.
// Reference: ARCHITECTURE.md §2 — Technology Stack (Pino)
// =============================================================================

import pino from "pino";

/**
 * Application-wide logger.
 *
 * - Development: pretty-printed, colorized, human-readable
 * - Production: structured JSON (machine-parseable for log aggregation)
 *
 * Usage:
 *   import { logger } from "@/src/lib/logger";
 *   logger.info("Server started");
 *   logger.error({ err, contactId }, "Failed to send message");
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      // Output "level": "info" instead of "level": 30 (numeric)
      return { level: label };
    },
  },
  // Disabled pino-pretty transport because it spawns Worker Threads which crash Next.js dev server
  // on hot reload (the "vendor-chunks/lib/worker.js" and "worker has exited" errors).
});

/**
 * Create a child logger with a fixed context label.
 * Useful for scoping logs to a specific service:
 *
 *   const log = createChildLogger("WhatsAppService");
 *   log.info("Connected");
 *   // => {"level":"info","time":"...","service":"WhatsAppService","msg":"Connected"}
 */
export function createChildLogger(service: string) {
  return logger.child({ service });
}
