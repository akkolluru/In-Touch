// =============================================================================
// InTouch — API Request/Response Type Contracts
// These types define the shape of data exchanged between the dashboard UI
// and the Next.js API routes.
// Reference: ARCHITECTURE.md §4 — API Contracts
// =============================================================================

import type {
  Contact,
  Message,
  ContactMessage,
  MessageLog,
  Setting,
  ScheduledSend,
} from "@prisma/client";

// Re-export Prisma types for convenience
export type { Contact, Message, ContactMessage, MessageLog, Setting, ScheduledSend };

// -----------------------------------------------------------------------------
// Generic API Response Shapes
// -----------------------------------------------------------------------------

/** Standard error response from all API routes */
export interface ApiError {
  error: string;
  details?: unknown;
}

/** Standard success response for destructive operations */
export interface ApiSuccess {
  success: true;
}

// -----------------------------------------------------------------------------
// §4.0 Authentication
// -----------------------------------------------------------------------------

export interface LoginRequest {
  pin: string;
}

export interface LoginResponse {
  success: true;
}

export interface AuthStatusResponse {
  authenticated: boolean;
}

// -----------------------------------------------------------------------------
// §4.1 Contacts
// -----------------------------------------------------------------------------

export interface CreateContactRequest {
  name: string;
  phone: string; // E.164 format, e.g. "+919876543210"
}

export interface UpdateContactRequest {
  name?: string;
  phone?: string;
}

export interface PauseContactRequest {
  paused: boolean;
}

/** GET /api/contacts/[id] — enriched contact with pool and recent logs */
export interface ContactDetail extends Contact {
  messagePool: (ContactMessage & { message: Message })[];
  recentLogs: MessageLog[];
  scheduledSend: ScheduledSend | null;
}

// -----------------------------------------------------------------------------
// §4.2 Messages (Pool)
// -----------------------------------------------------------------------------

export interface CreateMessageRequest {
  content: string;
}

export interface AssignMessageRequest {
  messageId: string;
}

// -----------------------------------------------------------------------------
// §4.3 Logs & History
// -----------------------------------------------------------------------------

export interface PaginatedLogsResponse {
  logs: MessageLog[];
  total: number;
  page: number;
}

export interface LogsQueryParams {
  contactId?: string;
  page?: number;
  limit?: number;
}

// -----------------------------------------------------------------------------
// §4.4 Settings
// -----------------------------------------------------------------------------

/** PUT /api/settings — partial update of settings */
export interface UpdateSettingsRequest {
  [key: string]: string | number | boolean;
}

// -----------------------------------------------------------------------------
// §4.5 WhatsApp
// -----------------------------------------------------------------------------

export interface WhatsAppStatusResponse {
  connected: boolean;
  phone?: string;
}

/** SSE event types pushed by /api/whatsapp/events */
export type SSEEventType = "qr" | "status" | "disconnected";

export interface SSEQREvent {
  qr: string; // base64-encoded QR string
}

export interface SSEStatusEvent {
  connected: boolean;
  phone?: string;
}

export interface SSEDisconnectedEvent {
  reason: string;
  timestamp: string; // ISO 8601
}

// -----------------------------------------------------------------------------
// §4.6 Dashboard Stats
// -----------------------------------------------------------------------------

export interface DashboardStatsResponse {
  totalContacts: number;
  activeContacts: number;
  messagesSentThisWeek: number;
  pendingScheduled: number;
  escalated: number;
}

// -----------------------------------------------------------------------------
// §FR-09 — Storage Stats (Database Maintenance)
// -----------------------------------------------------------------------------

export interface StorageStatsResponse {
  totalLogs: number;
  totalContacts: number;
  totalMessages: number;
  totalScheduledSends: number;
  dbSizeBytes: number;
}
