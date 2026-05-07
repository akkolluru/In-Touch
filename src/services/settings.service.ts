import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";
import { SettingKey, DEFAULT_SETTINGS, type SettingsMap } from "../types";

const log = createChildLogger("SettingsService");

export class SettingsService {
  static async getAll(): Promise<SettingsMap> {
    log.debug("Fetching all settings");
    const storedSettings = await db.setting.findMany();
    
    // Parse stored settings and merge with defaults
    const merged = { ...DEFAULT_SETTINGS } as any;
    for (const setting of storedSettings) {
      try {
        merged[setting.key] = JSON.parse(setting.value);
      } catch (err) {
        log.error({ key: setting.key, err }, "Failed to parse setting value");
      }
    }
    
    return merged as SettingsMap;
  }

  static async get<K extends SettingKey>(key: K): Promise<SettingsMap[K]> {
    log.debug({ key }, "Fetching setting");
    const setting = await db.setting.findUnique({ where: { key } });
    if (!setting) {
      return DEFAULT_SETTINGS[key];
    }
    try {
      return JSON.parse(setting.value);
    } catch (err) {
      log.error({ key, err }, "Failed to parse setting value, falling back to default");
      return DEFAULT_SETTINGS[key];
    }
  }

  static async set<K extends SettingKey>(key: K, value: SettingsMap[K]): Promise<void> {
    log.info({ key, value }, "Updating setting");
    const jsonValue = JSON.stringify(value);
    await db.setting.upsert({
      where: { key },
      update: { value: jsonValue },
      create: { key, value: jsonValue },
    });
  }

  static async setMultiple(settings: Partial<SettingsMap>): Promise<void> {
    log.info({ keys: Object.keys(settings) }, "Updating multiple settings");
    const updates = Object.entries(settings).map(([key, value]) => {
      const jsonValue = JSON.stringify(value);
      return db.setting.upsert({
        where: { key },
        update: { value: jsonValue },
        create: { key, value: jsonValue },
      });
    });
    
    await db.$transaction(updates);
  }
}
