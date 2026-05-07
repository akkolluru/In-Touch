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

      // 2. Generate a random time for today within the send window
      const startHour = await SettingsService.get(SettingKey.SEND_WINDOW_START);
      const endHour = await SettingsService.get(SettingKey.SEND_WINDOW_END);
      
      const scheduledAt = new Date();
      const currentHour = scheduledAt.getHours();

      if (currentHour >= endHour) {
        // If we are past the end window, schedule for tomorrow
        scheduledAt.setDate(scheduledAt.getDate() + 1);
        scheduledAt.setHours(startHour, 0, 0, 0);
      } else {
        // Schedule for later today
        // Random hour between Max(startHour, currentHour + 1) and endHour
        const minHour = Math.max(startHour, currentHour);
        // Random offset between 10 minutes and 4 hours, bounded by endHour
        const randomMinutesOffset = Math.floor(Math.random() * (4 * 60 - 10) + 10);
        scheduledAt.setMinutes(scheduledAt.getMinutes() + randomMinutesOffset);
        
        // Cap at end window
        if (scheduledAt.getHours() >= endHour) {
           scheduledAt.setHours(endHour - 1, 59, 0, 0);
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
