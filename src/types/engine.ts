// =============================================================================
// InTouch — Engine Service Interfaces
// Contracts for all engine services. These define WHAT each service does,
// not HOW it does it. Implementations live in src/engine/*.
// Reference: ARCHITECTURE.md §5 — Service Layer
// =============================================================================

import type { Contact, Message, MessageLog } from "@prisma/client";

// -----------------------------------------------------------------------------
// §5.1 Message Generator — Strategy Pattern (AI-ready)
// -----------------------------------------------------------------------------

/** The source of a generated message */
export type MessageSource = "pool" | "ai";

/** Output of any IMessageGenerator implementation */
export interface GeneratedMessage {
  content: string;
  messageId: string | null; // null if AI-generated
  source: MessageSource;
}

/**
 * Strategy interface for message generation.
 * v1: PoolMessageGenerator (picks from curated pool)
 * v2: AIMessageGenerator (LLM-powered, context-aware)
 *
 * Implementations MUST be stateless — all state comes from the contact
 * and recentChats arguments.
 */
export interface IMessageGenerator {
  generate(
    contact: Contact,
    recentChats: string[]
  ): Promise<GeneratedMessage>;
}

// -----------------------------------------------------------------------------
// §5.2 WhatsApp Service
// -----------------------------------------------------------------------------

export interface WhatsAppConnectionStatus {
  connected: boolean;
  phone?: string;
}

export type IncomingMessageCallback = (
  phone: string,
  content: string,
  timestamp: Date
) => void | Promise<void>;

export type DisconnectCallback = (reason: string) => void | Promise<void>;

export type QRRefreshCallback = (qrBase64: string) => void | Promise<void>;

export interface IWhatsAppService {
  /** Start whatsapp-web.js client, load/save session to disk */
  initialize(): Promise<void>;

  /** Check if the client process has booted enough to process status requests */
  isReady(): boolean;

  /** Return connected/disconnected + phone number */
  getConnectionStatus(): WhatsAppConnectionStatus;

  /** Return QR code data for initial pairing */
  getQRCode(): string | null;

  /** Read chat with phone, return timestamp of most recent message */
  getLastMessageTimestamp(phone: string): Promise<Date | null>;

  /** Send a text message to the given phone number */
  sendMessage(phone: string, content: string): Promise<void>;

  /** Register listener for incoming messages from tracked contacts */
  onIncomingMessage(callback: IncomingMessageCallback): void;

  /** Register listener for connection loss events */
  onDisconnect(callback: DisconnectCallback): void;

  /** Register listener for QR code refresh events */
  onQRRefresh(callback: QRRefreshCallback): void;

  /** Synchronous check if client is currently connected */
  isConnected(): boolean;
}

// -----------------------------------------------------------------------------
// §5.3 Scanner Service
// -----------------------------------------------------------------------------

export interface IScannerService {
  /** For each ACTIVE contact: check last activity, decide action */
  runScan(): Promise<void>;

  /** Compare lastActivityAt with now; create ScheduledSend or escalate */
  checkContact(contact: Contact): Promise<void>;
}

// -----------------------------------------------------------------------------
// §5.4 Scheduler / Dispatcher Service
// -----------------------------------------------------------------------------

export interface ISchedulerService {
  /** Generate random time in send window, pick message, insert ScheduledSend */
  createScheduledSend(contact: Contact): Promise<void>;

  /** Find ScheduledSends where scheduledAt <= now(), execute them */
  dispatchPending(): Promise<void>;

  /** Return a Date between sendWindowStart and sendWindowEnd today */
  generateRandomTime(): Date;
}

// -----------------------------------------------------------------------------
// §5.5 Notification Service
// -----------------------------------------------------------------------------

export interface INotificationService {
  /** "Auto-message sent to {name}: {content}" */
  sendMessageSentEmail(contact: Contact, content: string): Promise<void>;

  /** "{name} replied! Go talk to them." */
  sendReplyNotification(contact: Contact): Promise<void>;

  /** "{name} hasn't replied to 2 messages. Consider calling them." */
  sendEscalationEmail(contact: Contact): Promise<void>;

  /** "⚠️ WhatsApp disconnected. Reason: {reason}" */
  sendDisconnectAlert(reason: string): Promise<void>;

  /** "✅ WhatsApp reconnected" */
  sendReconnectSuccess(): Promise<void>;

  /** "🚨 WhatsApp reconnect failed. Manual action required." */
  sendReconnectFailure(): Promise<void>;

  /** "⚠️ Daily auto-message limit reached (N/N). Sends paused." */
  sendSafetyFuseAlert(sent: number, limit: number): Promise<void>;
}

// -----------------------------------------------------------------------------
// §5.7 Database Maintenance Service
// -----------------------------------------------------------------------------

export interface IDatabaseMaintenanceService {
  /** Delete MessageLog entries older than logRetentionDays. Runs nightly. */
  pruneOldLogs(): Promise<number>; // returns count of deleted rows

  /** Returns row counts and approximate DB size for dashboard */
  getStorageStats(): Promise<{
    totalLogs: number;
    totalContacts: number;
    totalMessages: number;
    totalScheduledSends: number;
    dbSizeBytes: number;
  }>;
}

// -----------------------------------------------------------------------------
// §5.6 Engine Module — Singleton Container
// -----------------------------------------------------------------------------

/** The engine singleton exposed via getEngine() */
export interface IEngine {
  whatsapp: IWhatsAppService;
  scanner: IScannerService;
  scheduler: ISchedulerService;
  notification: INotificationService;
  maintenance: IDatabaseMaintenanceService;
}
