import cron from "node-cron";
import { getEnv } from "../lib/config";
import { createChildLogger } from "../lib/logger";

// Services
import { WhatsAppService } from "./whatsapp.service";
import { NotificationService } from "./notification.service";
import { DatabaseMaintenanceService } from "./maintenance.service";
import { SchedulerService } from "./scheduler.service";
import { ScannerService } from "./scanner.service";

import { db } from "../lib/db";
import { ContactStatus, LogType, type IEngine } from "../types";

const log = createChildLogger("Engine");

// Store singleton in globalThis to survive Next.js HMR (Hot Module Replacement)
const globalForEngine = globalThis as unknown as { engineInstance: IEngine | null };

export async function initializeEngine(): Promise<IEngine> {
  if (globalForEngine.engineInstance) {
    log.debug("Engine already initialized, returning existing instance");
    return globalForEngine.engineInstance;
  }

  log.info("Booting InTouch Engine...");
  const env = getEnv();

  // 1. Instantiate Services
  const notification = new NotificationService();
  const whatsapp = new WhatsAppService();
  const maintenance = new DatabaseMaintenanceService();
  const scheduler = new SchedulerService(whatsapp, notification);
  const scanner = new ScannerService(whatsapp, scheduler);

  // 2. Wire up WhatsApp event listeners for notifications
  whatsapp.onDisconnect(async (reason) => {
    log.warn({ reason }, "WhatsApp disconnected, sending alert");
    await notification.sendDisconnectAlert(reason);
  });

  whatsapp.onIncomingMessage(async (phone, content, timestamp) => {
    // Only care about messages from our ACTIVE or ESCALATED contacts
    const cleanPhone = `+${phone.replace(/\D/g, "")}`;
    const contact = await db.contact.findUnique({ where: { phone: cleanPhone } });
    
    if (contact && (contact.status === ContactStatus.ACTIVE || contact.status === ContactStatus.ESCALATED)) {
      log.info({ contactId: contact.id }, "Received reply from tracked contact!");
      
      // Update DB to reset timers and escalation
      await db.contact.update({
        where: { id: contact.id },
        data: {
          lastActivityAt: timestamp,
          unansweredCount: 0,
          status: ContactStatus.ACTIVE // Reset if escalated
        }
      });

      // Log the reply
      await db.messageLog.create({
        data: {
          contactId: contact.id,
          content,
          type: LogType.REPLY_DETECTED,
          createdAt: timestamp
        }
      });

      // Alert the user to take over
      await notification.sendReplyNotification(contact);
    }
  });

  // 3. Setup Cron Jobs
  log.info("Setting up engine cron schedules...");

  // Scanner (Hourly)
  cron.schedule(env.ENGINE_SCAN_INTERVAL, async () => {
    log.info("CRON: Running Inactivity Scanner");
    await scanner.runScan();
  }, { timezone: env.TZ });

  // Dispatcher (Every minute)
  cron.schedule(env.ENGINE_DISPATCH_INTERVAL, async () => {
    log.debug("CRON: Running Dispatcher");
    await scheduler.dispatchPending();
  }, { timezone: env.TZ });

  // Maintenance (Nightly)
  cron.schedule(env.ENGINE_PRUNE_SCHEDULE, async () => {
    log.info("CRON: Running Database Maintenance");
    await maintenance.pruneOldLogs();
  }, { timezone: env.TZ });

  // 4. Store singleton IMMEDIATELY so the frontend SSE stream can hook into events during boot
  globalForEngine.engineInstance = {
    whatsapp,
    scanner,
    scheduler,
    notification,
    maintenance,
  };

  // 5. Initialize WhatsApp Client (This blocks for 20s as Chromium boots)
  // We don't await this here if we want the engine to be available immediately,
  // BUT we want to log when it's done. 
  whatsapp.initialize().then(() => {
    log.info("✅ WhatsApp Client booted successfully");
  }).catch(err => {
    log.error({ err }, "Failed to boot WhatsApp client");
  });

  log.info("✅ InTouch Engine singleton registered");
  return globalForEngine.engineInstance;
}

export function getEngine(): IEngine {
  if (!globalForEngine.engineInstance) {
    // Fire it up in case instrumentation didn't catch it
    initializeEngine().catch(console.error);
    throw new Error("Engine is still starting up. Please wait.");
  }
  return globalForEngine.engineInstance;
}
