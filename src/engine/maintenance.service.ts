import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";
import { SettingsService } from "../services/settings.service";
import { SettingKey, type IDatabaseMaintenanceService } from "../types";

const log = createChildLogger("DatabaseMaintenanceService");

export class DatabaseMaintenanceService implements IDatabaseMaintenanceService {
  async pruneOldLogs(): Promise<number> {
    try {
      const retentionDays = await SettingsService.get(SettingKey.LOG_RETENTION_DAYS);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      log.info({ retentionDays, cutoffDate }, "Starting nightly database pruning");

      const result = await db.messageLog.deleteMany({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
        },
      });

      log.info({ deletedCount: result.count }, "Pruning complete");

      // SQLite specific VACUUM to reclaim disk space
      log.info("Running VACUUM to reclaim disk space");
      await db.$executeRawUnsafe("VACUUM");

      return result.count;
    } catch (err) {
      log.error({ err }, "Database pruning failed");
      return 0;
    }
  }

  async getStorageStats() {
    try {
      const [totalLogs, totalContacts, totalMessages, totalScheduledSends] = await Promise.all([
        db.messageLog.count(),
        db.contact.count(),
        db.message.count(),
        db.scheduledSend.count(),
      ]);

      return {
        totalLogs,
        totalContacts,
        totalMessages,
        totalScheduledSends,
        dbSizeBytes: 0, // In a real app, you could stat the intouch.db file here
      };
    } catch (err) {
      log.error({ err }, "Failed to get storage stats");
      throw err;
    }
  }
}
