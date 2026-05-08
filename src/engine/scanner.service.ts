import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";
import { SettingsService } from "../services/settings.service";
import { SettingKey, ContactStatus, type Contact, type IScannerService, type IWhatsAppService, type ISchedulerService } from "../types";

const log = createChildLogger("ScannerService");

export class ScannerService implements IScannerService {
  constructor(
    private whatsapp: IWhatsAppService,
    private scheduler: ISchedulerService
  ) {}

  async runScan(): Promise<void> {
    log.info("Starting inactivity scan...");

    // Only scan ACTIVE contacts
    const activeContacts = await db.contact.findMany({
      where: { status: ContactStatus.ACTIVE },
      include: { scheduledSend: true } // Include to check if already scheduled
    });

    log.info(`Found ${activeContacts.length} ACTIVE contacts`);

    for (const contact of activeContacts) {
      try {
        await this.checkContact(contact);
      } catch (err) {
        log.error({ contactId: contact.id, err }, "Error scanning contact");
      }
    }

    log.info("Inactivity scan complete");
  }

  async checkContact(contact: Contact & { scheduledSend?: any }): Promise<void> {
    log.debug({ contactId: contact.id }, "Checking contact for inactivity");

    // 1. If there's already a pending ScheduledSend, skip
    if (contact.scheduledSend) {
      log.debug({ contactId: contact.id }, "Skipping: Already has a pending message scheduled");
      return;
    }

    // 2. Resolve last activity timestamp
    let lastActivity = contact.lastActivityAt;

    if (!lastActivity) {
      log.debug({ contactId: contact.id }, "lastActivityAt is null, checking WhatsApp history");
      // Fallback 1: Try to fetch the last message from WhatsApp chat
      const waTimestamp = await this.whatsapp.getLastMessageTimestamp(contact.phone);
      if (waTimestamp) {
        lastActivity = waTimestamp;
        // Update DB so we don't fetch from WA next time
        await db.contact.update({
          where: { id: contact.id },
          data: { lastActivityAt: lastActivity }
        });
      } else {
        // Fallback 2: Never chatted on WA, use the time the contact was added to DB
        lastActivity = contact.createdAt;
      }
    }

    // 3. Calculate silence duration
    const now = new Date();
    const diffMs = now.getTime() - lastActivity.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    // 4. Get the threshold setting (override takes precedence over global)
    const inactivityThreshold = contact.inactivityDaysOverride ?? await SettingsService.get(SettingKey.INACTIVITY_DAYS);

    if (diffDays >= inactivityThreshold) {
      log.info(
        { contactId: contact.id, diffDays, threshold: inactivityThreshold },
        "Silence detected! Inactivity threshold reached."
      );
      
      // Pass the contact to the Scheduler to queue a message
      await this.scheduler.createScheduledSend(contact);
    } else {
      log.debug(
        { contactId: contact.id, diffDays, threshold: inactivityThreshold },
        "Contact is still active."
      );
    }
  }
}
