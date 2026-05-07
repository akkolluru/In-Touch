// =============================================================================
// InTouch — Domain Enums
// SQLite does not support Prisma-level enums, so we define them here as
// TypeScript string enums. These are the canonical values for Contact.status
// and MessageLog.type fields.
// Reference: ARCHITECTURE.md §3.1 — Enums
// =============================================================================

/**
 * Contact lifecycle status.
 *   ACTIVE    — Being monitored, auto-messages enabled
 *   PAUSED    — User temporarily disabled monitoring
 *   ESCALATED — 2 unanswered auto-messages, awaiting manual action
 */
export enum ContactStatus {
  ACTIVE = "ACTIVE",
  PAUSED = "PAUSED",
  ESCALATED = "ESCALATED",
}

/**
 * Type of event recorded in the MessageLog table.
 *   AUTO_MESSAGE    — Bot sent an auto-message
 *   REPLY_DETECTED  — Contact replied after an auto-message
 *   ESCALATION      — Escalation email was triggered
 */
export enum LogType {
  AUTO_MESSAGE = "AUTO_MESSAGE",
  REPLY_DETECTED = "REPLY_DETECTED",
  ESCALATION = "ESCALATION",
}
