// =============================================================================
// InTouch — Test Automation Script
// Manually triggers the Scanner and Scheduler to test the silence detection
// and dispatch flow without waiting for the cron jobs.
// Run: npx tsx src/scripts/test-automation.ts
// =============================================================================

import { db } from "../lib/db";
import { logger } from "../lib/logger";
import { WhatsAppService } from "../engine/whatsapp.service";
import { ScannerService } from "../engine/scanner.service";
import { SchedulerService } from "../engine/scheduler.service";
import { NotificationService } from "../engine/notification.service";
import { SettingKey } from "../types";

async function setupTestData() {
  logger.info("Setting up test data...");

  // 1. Ensure at least one global message exists
  const existingMessage = await db.message.findFirst({ where: { isGlobal: true } });
  if (!existingMessage) {
    logger.info("Creating a default test message in the global pool");
    await db.message.create({
      data: {
        content: "Hey! It's been a while. How have you been?",
        isGlobal: true,
      }
    });
  }

  // 2. We need an ACTIVE contact.
  // NOTE: You MUST create a contact with your own alternate phone number 
  // via the database/UI before this will actually send a message.
  const activeContacts = await db.contact.count({ where: { status: "ACTIVE" } });
  if (activeContacts === 0) {
    logger.warn(
      "⚠️ No ACTIVE contacts found in the database. " +
      "The scanner will run but won't do anything. " +
      "Please add a contact to the database first with a real WhatsApp number."
    );
  }
}

async function main() {
  logger.info("=== Starting Test Automation ===");

  await setupTestData();

  // 1. Initialize WhatsApp (Needs an existing session!)
  logger.info("Initializing WhatsApp Service...");
  const waService = new WhatsAppService();
  
  // Wait for client to be ready before dispatching
  await new Promise<void>((resolve, reject) => {
    waService.onQRRefresh(() => {
      logger.error("❌ WhatsApp session not found! Please run 'npx tsx src/scripts/start-wa.ts' first to link your phone.");
      process.exit(1);
    });

    // Hacky wait for ready state
    const checkInterval = setInterval(() => {
      if (waService.isConnected()) {
        clearInterval(checkInterval);
        resolve();
      }
    }, 1000);

    // Timeout after 30 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      reject(new Error("Timeout waiting for WhatsApp to connect"));
    }, 30000);

    waService.initialize().catch(reject);
  });

  logger.info("WhatsApp is connected!");

  // 2. Initialize Engine Services
  const notification = new NotificationService();
  const scheduler = new SchedulerService(waService, notification);
  const scanner = new ScannerService(waService, scheduler);

  // 3. Force Inactivity Threshold to 0 for testing
  // (So ANY contact without activity in the last 0 days gets flagged)
  logger.info("Temporarily setting INACTIVITY_DAYS to 0 for testing...");
  await db.setting.upsert({
    where: { key: SettingKey.INACTIVITY_DAYS },
    update: { value: "0" },
    create: { key: SettingKey.INACTIVITY_DAYS, value: "0" }
  });

  // 4. Run Scanner
  logger.info("--- TRIGGERING SCAN ---");
  await scanner.runScan();

  // 5. Force the pending schedules to be "ready" now instead of randomly in the future
  logger.info("Moving all ScheduledSends to 'now' for instant dispatch...");
  await db.scheduledSend.updateMany({
    data: { scheduledAt: new Date() } // Set to right now
  });

  // 6. Run Dispatcher
  logger.info("--- TRIGGERING DISPATCH ---");
  await scheduler.dispatchPending();

  // 7. Cleanup
  logger.info("Restoring INACTIVITY_DAYS to 7...");
  await db.setting.update({
    where: { key: SettingKey.INACTIVITY_DAYS },
    data: { value: "7" }
  });

  logger.info("=== Test Automation Complete ===");
  process.exit(0);
}

main().catch(err => {
  logger.error({ err }, "Fatal error during test automation");
  process.exit(1);
});
