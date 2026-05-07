// =============================================================================
// InTouch — Infrastructure Verification Script
// Tests all foundational services: env validation, DB, email, logging.
// Run: npx tsx src/scripts/verify-infra.ts
//
// NO WhatsApp or Scanner logic — just infrastructure.
// =============================================================================

import { createTransport } from "nodemailer";
import { validateEnv } from "../lib/config";
import { db } from "../lib/db";
import { logger, createChildLogger } from "../lib/logger";

const log = createChildLogger("verify-infra");

async function verifyEnv(): Promise<boolean> {
  log.info("Step 1/3: Validating environment variables...");
  try {
    const env = validateEnv();
    log.info(
      {
        DATABASE_URL: env.DATABASE_URL,
        DASHBOARD_PIN: "****" + env.DASHBOARD_PIN.slice(-2),
        SMTP_HOST: env.SMTP_HOST,
        SMTP_PORT: env.SMTP_PORT,
        PORT: env.PORT,
        TZ: env.TZ,
      },
      "✅ Environment validated"
    );
    return true;
  } catch (error) {
    log.error({ err: error }, "❌ Environment validation failed");
    return false;
  }
}

async function verifyDatabase(): Promise<boolean> {
  log.info("Step 2/3: Testing database connection...");
  try {
    // Raw connectivity
    const result = await db.$queryRawUnsafe<[{ result: number }]>(
      "SELECT 1 as result"
    );
    log.info({ selectOne: result[0].result }, "SELECT 1 OK");

    // Verify all tables exist
    const tables = await db.$queryRawUnsafe<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '_prisma%' AND name NOT LIKE 'sqlite%' ORDER BY name"
    );
    const tableNames = tables.map((t) => t.name);

    const expectedTables = [
      "Contact",
      "ContactMessage",
      "Message",
      "MessageLog",
      "ScheduledSend",
      "Setting",
    ];
    const missing = expectedTables.filter((t) => !tableNames.includes(t));

    if (missing.length > 0) {
      log.warn(
        { missing },
        "⚠️ Missing tables. Run: npx prisma migrate dev --name init"
      );
      return false;
    }

    // Row counts
    const [contacts, messages, settings] = await Promise.all([
      db.contact.count(),
      db.message.count(),
      db.setting.count(),
    ]);

    log.info(
      { tables: tableNames, contacts, messages, settings },
      "✅ Database healthy — all 6 tables present"
    );
    return true;
  } catch (error) {
    log.error({ err: error }, "❌ Database connection failed");
    return false;
  }
}

async function verifyEmail(): Promise<boolean> {
  log.info("Step 3/3: Testing email (SMTP) connection...");

  const env = validateEnv();

  // Skip if SMTP isn't configured yet
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    log.warn(
      "⚠️ SMTP_USER or SMTP_PASS not configured. Skipping email test. " +
        "Set them in .env to enable email notifications."
    );
    return true; // Not a failure — just not configured yet
  }

  if (!env.NOTIFICATION_EMAIL) {
    log.warn(
      "⚠️ NOTIFICATION_EMAIL not configured. Skipping email test."
    );
    return true;
  }

  const transporter = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: false, // STARTTLS on port 587
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  try {
    // Step 1: Verify SMTP credentials
    await transporter.verify();
    log.info("SMTP connection verified");

    // Step 2: Send a test email
    const info = await transporter.sendMail({
      from: `"InTouch 🤖" <${env.SMTP_USER}>`,
      to: env.NOTIFICATION_EMAIL,
      subject: "✅ InTouch — Infrastructure Test Passed",
      text:
        "Hello World!\n\n" +
        "This is a test email from your InTouch instance.\n" +
        "If you're reading this, your email configuration is working correctly.\n\n" +
        `Sent at: ${new Date().toISOString()}\n` +
        `SMTP Host: ${env.SMTP_HOST}:${env.SMTP_PORT}`,
    });

    log.info(
      { messageId: info.messageId, to: env.NOTIFICATION_EMAIL },
      "✅ Test email sent successfully"
    );
    return true;
  } catch (error) {
    log.error(
      { err: error },
      "❌ Email test failed. Check SMTP_USER, SMTP_PASS, and SMTP_HOST in .env"
    );
    return false;
  }
}

// -----------------------------------------------------------------------------
// Main
// -----------------------------------------------------------------------------

async function main() {
  logger.info("=== InTouch Infrastructure Verification ===\n");

  const results = {
    env: await verifyEnv(),
    database: await verifyDatabase(),
    email: await verifyEmail(),
  };

  logger.info(""); // blank line
  logger.info("=== Results ===");
  logger.info(`  Environment: ${results.env ? "✅ PASS" : "❌ FAIL"}`);
  logger.info(`  Database:    ${results.database ? "✅ PASS" : "❌ FAIL"}`);
  logger.info(`  Email:       ${results.email ? "✅ PASS" : "❌ FAIL"}`);
  logger.info("");

  const allPassed = Object.values(results).every(Boolean);
  if (allPassed) {
    logger.info("🎉 All infrastructure checks passed!");
  } else {
    logger.error("💥 Some checks failed. Review the output above.");
  }

  await db.$disconnect();
  process.exit(allPassed ? 0 : 1);
}

main().catch(async (error) => {
  logger.error({ err: error }, "💥 Unexpected error during verification");
  await db.$disconnect();
  process.exit(1);
});
