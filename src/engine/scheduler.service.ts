import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";
import { SettingsService } from "../services/settings.service";
import { PoolMessageGenerator } from "../services/message-generator/pool.generator";
import { 
  SettingKey, 
  LogType, 
  ContactStatus,
  type Contact, 
  type ISchedulerService, 
  type IWhatsAppService,
  type IMessageGenerator,
  type INotificationService
} from "../types";

const log = createChildLogger("SchedulerService");

export class SchedulerService implements ISchedulerService {
  private generator: IMessageGenerator;

  constructor(
    private whatsapp: IWhatsAppService,
    private notification: INotificationService
  ) {
    // Strategy Pattern: Currently hardcoded to Pool Generator, but
    // ready for AIMessageGenerator swap in the future.
    this.generator = new PoolMessageGenerator();
  }

  generateRandomTime(): Date {
    // We fetch the window config synchronously inside the async caller,
    // but here we assume default 10 to 22 if not provided.
    // To keep it strictly synchronous and pure as an internal utility,
    // we'll use a fixed logic, but the actual window boundaries 
    // are passed into the DB logic below.
    return new Date(); // Stub: The actual generation happens in createScheduledSend
  }

  async createScheduledSend(contact: Contact): Promise<void> {
    log.info({ contactId: contact.id }, "Creating scheduled send");

    try {
      // 1. Generate the message content
      const generated = await this.generator.generate(contact, []);
      if (!generated.messageId) {
        throw new Error("Pool generator must return a messageId");
      }

      // 2. Generate a valid time avoiding 15-min collisions
      const startHour = await SettingsService.get(SettingKey.SEND_WINDOW_START);
      const endHour = await SettingsService.get(SettingKey.SEND_WINDOW_END);
      
      let scheduledAt = new Date();
      let attempts = 0;
      let collision = true;

      while (collision && attempts < 10) {
        attempts++;
        scheduledAt = new Date(); // Reset to now
        const currentHour = scheduledAt.getHours();

        if (currentHour >= endHour) {
          // Push to tomorrow
          scheduledAt.setDate(scheduledAt.getDate() + 1);
          scheduledAt.setHours(startHour, 0, 0, 0);
        } else {
          // Today: force hour to at least startHour
          const minHour = Math.max(startHour, currentHour);
          scheduledAt.setHours(minHour, 0, 0, 0); // FIX: Ensure hour is set before adding minutes
        }
        
        // Pick a random offset between 10 mins and 4 hours
        const maxMinutes = Math.min((endHour - scheduledAt.getHours()) * 60, 4 * 60);
        const maxOffset = Math.max(maxMinutes, 15); // ensure at least 15
        const randomMinutesOffset = Math.floor(Math.random() * (maxOffset - 10) + 10);
        scheduledAt.setMinutes(scheduledAt.getMinutes() + randomMinutesOffset);
        
        // Cap at end window boundary
        if (scheduledAt.getHours() >= endHour) {
           scheduledAt.setHours(endHour - 1, 59, 0, 0);
        }

        // Check for collisions (+/- 15 mins)
        const windowStart = new Date(scheduledAt.getTime() - 15 * 60000);
        const windowEnd = new Date(scheduledAt.getTime() + 15 * 60000);

        const existingCount = await db.scheduledSend.count({
          where: {
            scheduledAt: { gte: windowStart, lte: windowEnd }
          }
        });

        if (existingCount === 0) {
          collision = false; // Safe time found!
        }
      }

      if (collision) {
        log.warn("Could not find collision-free slot after 10 attempts. Forcing +15min from last scheduled.");
        const lastScheduled = await db.scheduledSend.findFirst({
          orderBy: { scheduledAt: 'desc' }
        });
        if (lastScheduled && lastScheduled.scheduledAt > new Date()) {
          scheduledAt = new Date(lastScheduled.scheduledAt.getTime() + 16 * 60000);
        }
      }

      // 3. Save to database
      await db.scheduledSend.create({
        data: {
          contactId: contact.id,
          messageId: generated.messageId,
          content: generated.content,
          scheduledAt,
        }
      });

      log.info(
        { contactId: contact.id, scheduledAt: scheduledAt.toISOString() },
        "Message scheduled successfully"
      );

    } catch (err) {
      log.error({ contactId: contact.id, err }, "Failed to create scheduled send");
    }
  }

  async dispatchPending(): Promise<void> {
    log.info("Starting dispatch cycle for pending messages...");

    // 1. Safety Fuse Check
    const maxDaily = await SettingsService.get(SettingKey.MAX_DAILY_AUTO_MESSAGES);
    
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const autoMessagesSentToday = await db.messageLog.count({
      where: {
        type: LogType.AUTO_MESSAGE,
        createdAt: { gte: startOfDay }
      }
    });

    if (autoMessagesSentToday >= maxDaily) {
      log.warn(
        { sentToday: autoMessagesSentToday, limit: maxDaily },
        "SAFETY FUSE TRIGGERED: Daily auto-message limit reached. Halting dispatch."
      );
      await this.notification.sendSafetyFuseAlert(autoMessagesSentToday, maxDaily);
      return;
    }

    // 2. Fetch pending messages where scheduledAt is in the past
    const now = new Date();
    const pending = await db.scheduledSend.findMany({
      where: { scheduledAt: { lte: now } },
      include: { contact: true }
    });

    if (pending.length === 0) {
      log.debug("No pending messages to dispatch");
      return;
    }

    log.info(`Found ${pending.length} pending messages ready to send`);

    // 3. Dispatch each message
    for (const schedule of pending) {
      // Re-check safety fuse within the loop
      const currentSentToday = await db.messageLog.count({
        where: { type: LogType.AUTO_MESSAGE, createdAt: { gte: startOfDay } }
      });
      if (currentSentToday >= maxDaily) {
        log.warn("Safety fuse reached mid-dispatch. Halting.");
        break;
      }

      try {
        log.info({ contactId: schedule.contactId, phone: schedule.contact.phone }, "Dispatching message via WhatsApp");
        
        // A. Send via WhatsApp
        await this.whatsapp.sendMessage(schedule.contact.phone, schedule.content);

        // B. Transaction: Delete schedule, update contact, create log
        await db.$transaction([
          db.scheduledSend.delete({ where: { id: schedule.id } }),
          db.messageLog.create({
            data: {
              contactId: schedule.contactId,
              messageId: schedule.messageId,
              content: schedule.content,
              type: LogType.AUTO_MESSAGE,
            }
          }),
          db.contact.update({
            where: { id: schedule.contactId },
            data: {
              lastActivityAt: new Date(),
              lastMessageIdSent: schedule.messageId,
              unansweredCount: schedule.contact.unansweredCount + 1,
            }
          })
        ]);

        log.info({ contactId: schedule.contactId }, "Message dispatched and database updated successfully");

        // C. Send receipt email
        await this.notification.sendMessageSentEmail(schedule.contact, schedule.content);

      } catch (err) {
        log.error({ contactId: schedule.contactId, err }, "Failed to dispatch message");
      }
    }
  }
}
