// =============================================================================
// InTouch — Settings Type Definitions
// Typed settings keys and their value types.
// Reference: ARCHITECTURE.md §3.2 — Default Settings
// =============================================================================

/**
 * All known setting keys in the Settings table.
 * Used by SettingsService.get() for type-safe access.
 */
export enum SettingKey {
  INACTIVITY_DAYS = "inactivityDays",
  SEND_WINDOW_START = "sendWindowStart",
  SEND_WINDOW_END = "sendWindowEnd",
  MAX_UNANSWERED = "maxUnanswered",
  EMAIL_TO = "emailTo",
  EMAIL_FROM = "emailFrom",
  EMAIL_APP_PASSWORD = "emailAppPassword",
  TIMEZONE = "timezone",
  LOG_RETENTION_DAYS = "logRetentionDays",
  PRUNE_SCHEDULE = "pruneSchedule",
  MAX_DAILY_AUTO_MESSAGES = "maxDailyAutoMessages",
}

/**
 * Typed map of setting key → value type.
 * Ensures type safety when reading/writing settings.
 */
export interface SettingsMap {
  [SettingKey.INACTIVITY_DAYS]: number;
  [SettingKey.SEND_WINDOW_START]: number;
  [SettingKey.SEND_WINDOW_END]: number;
  [SettingKey.MAX_UNANSWERED]: number;
  [SettingKey.EMAIL_TO]: string;
  [SettingKey.EMAIL_FROM]: string;
  [SettingKey.EMAIL_APP_PASSWORD]: string;
  [SettingKey.TIMEZONE]: string;
  [SettingKey.LOG_RETENTION_DAYS]: number;
  [SettingKey.PRUNE_SCHEDULE]: string;
  [SettingKey.MAX_DAILY_AUTO_MESSAGES]: number;
}

/**
 * Default values for all settings.
 * Used by seed script and SettingsService.get() fallback.
 */
export const DEFAULT_SETTINGS: SettingsMap = {
  [SettingKey.INACTIVITY_DAYS]: 7,
  [SettingKey.SEND_WINDOW_START]: 10,
  [SettingKey.SEND_WINDOW_END]: 22,
  [SettingKey.MAX_UNANSWERED]: 2,
  [SettingKey.EMAIL_TO]: "",
  [SettingKey.EMAIL_FROM]: "",
  [SettingKey.EMAIL_APP_PASSWORD]: "",
  [SettingKey.TIMEZONE]: "Asia/Kolkata",
  [SettingKey.LOG_RETENTION_DAYS]: 90,
  [SettingKey.PRUNE_SCHEDULE]: "0 3 * * *",
  [SettingKey.MAX_DAILY_AUTO_MESSAGES]: 5,
};
