// =============================================================================
// InTouch — Environment Configuration Validator
// Validates all env vars at startup using Zod. Fails fast with clear errors.
// Reference: ARCHITECTURE.md §9 — Environment Variables
// =============================================================================

import "dotenv/config";
import { z } from "zod";

// -----------------------------------------------------------------------------
// Schema Definition
// -----------------------------------------------------------------------------

const envSchema = z.object({
  // ---- Database (required) ----
  DATABASE_URL: z
    .string({ required_error: "DATABASE_URL is required" })
    .min(1, "DATABASE_URL must not be empty"),

  // ---- WhatsApp ----
  WA_SESSION_PATH: z.string().default("./data/wa-session"),

  // ---- Email (Gmail SMTP) ----
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  NOTIFICATION_EMAIL: z.string().default(""),

  // ---- Authentication (REQUIRED — app refuses to start without this) ----
  DASHBOARD_PIN: z
    .string({ required_error: "DASHBOARD_PIN is required" })
    .min(1, "DASHBOARD_PIN must not be empty. Set it in your .env file."),

  // ---- Server ----
  PORT: z.coerce.number().int().positive().default(3000),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),

  // ---- Engine (cron schedules) ----
  ENGINE_SCAN_INTERVAL: z.string().default("0 * * * *"),
  ENGINE_DISPATCH_INTERVAL: z.string().default("* * * * *"),
  ENGINE_PRUNE_SCHEDULE: z.string().default("0 3 * * *"),
  TZ: z.string().default("Asia/Kolkata"),
});

// -----------------------------------------------------------------------------
// Validation & Export
// -----------------------------------------------------------------------------

export type Env = z.infer<typeof envSchema>;

/**
 * Validates and returns the environment configuration.
 * Call this once at startup. Throws a descriptive error if validation fails.
 *
 * Why a function instead of a top-level constant?
 * - Allows tests to call it with different env states
 * - Ensures .env is loaded (by dotenv or Next.js) before validation runs
 */
export function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  ✗ ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `\n❌ Invalid environment configuration:\n${formatted}\n\n` +
        `Copy .env.example to .env and fill in all required values.\n`
    );
  }

  return result.data;
}

// Singleton: validated once, cached for the lifetime of the process
let _env: Env | null = null;

/**
 * Returns the validated environment config.
 * Lazy-initializes on first call, then returns the cached result.
 */
export function getEnv(): Env {
  if (!_env) {
    _env = validateEnv();
  }
  return _env;
}
