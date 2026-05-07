# InTouch — Product Requirements Document

> **Version:** 1.0
> **Date:** 2026-05-07
> **Author:** Kaushik
> **Status:** Draft
> **Reference:** [ARCHITECTURE.md](./ARCHITECTURE.md)

---

## 1. Product Vision

**InTouch** is a personal WhatsApp automation tool that helps you maintain meaningful connections with close friends by detecting chat inactivity and sending natural-feeling messages on your behalf.

**Problem Statement:** Life gets busy. You care about your close friends, but weeks pass without you reaching out. By the time you notice, the gap feels awkward and harder to bridge.

**Solution:** InTouch monitors your WhatsApp chats and, after 7 days of two-way silence, sends a casual message from a curated pool — at a random, natural-feeling time. If your friend replies, you take over. If they don't, InTouch escalates with an email reminder for you to call them.

**Target User:** Single user (the developer). This is not a SaaS product.

---

## 2. User Stories

### 2.1 Core Automation

| ID | Story | Priority |
|---|---|---|
| **US-01** | As a user, I want to add contacts to a watchlist so that InTouch monitors my WhatsApp conversations with them. | P0 |
| **US-02** | As a user, I want InTouch to detect 7 days of two-way inactivity and automatically send a casual message so that I stay in touch without manual effort. | P0 |
| **US-03** | As a user, I want messages to be sent at a random time between 10 AM – 10 PM IST so that they don't appear robotic. | P0 |
| **US-04** | As a user, I want the same message to never be sent twice in a row to the same contact so that the conversation feels natural. | P0 |
| **US-05** | As a user, I want the inactivity timer to reset after any message is sent or received so that conversations are tracked accurately. | P0 |

### 2.2 Message Management

| ID | Story | Priority |
|---|---|---|
| **US-06** | As a user, I want to maintain a global pool of casual messages (e.g., "hey!", "what's up?") that any contact can receive. | P0 |
| **US-07** | As a user, I want to optionally assign specific messages to specific contacts for a more personal touch. | P1 |
| **US-08** | As a user, I want per-contact pools to fall back to the global pool if they are empty. | P1 |

### 2.3 Escalation & Notification

| ID | Story | Priority |
|---|---|---|
| **US-09** | As a user, I want to receive an email notification when an auto-message is sent on my behalf. | P0 |
| **US-10** | As a user, I want to receive an email notification when a contact replies to an auto-message so I can take over the conversation. | P0 |
| **US-11** | As a user, I want InTouch to stop auto-messaging a contact after 2 unanswered messages and instead email me to call them. | P0 |

### 2.4 Dashboard

| ID | Story | Priority |
|---|---|---|
| **US-12** | As a user, I want a web dashboard to manage contacts (add, edit, pause, delete, reset escalation). | P0 |
| **US-13** | As a user, I want a web dashboard to manage the message pool (add, remove, assign to contacts). | P0 |
| **US-14** | As a user, I want to view send history and activity logs from the dashboard. | P1 |
| **US-15** | As a user, I want a dashboard overview with stats (total contacts, messages sent this week, pending scheduled, escalated). | P1 |
| **US-16** | As a user, I want to see WhatsApp connection status in real-time on the dashboard. | P0 |
| **US-17** | As a user, I want to scan a QR code from the dashboard to connect WhatsApp on first setup. | P0 |

### 2.5 Reliability & Safety

| ID | Story | Priority |
|---|---|---|
| **US-18** | As a user, I want to receive an email alert if WhatsApp gets disconnected so I can reconnect promptly. | P0 |
| **US-19** | As a user, I want InTouch to attempt automatic reconnection before alerting me. | P1 |
| **US-20** | As a user, I want a daily safety limit (max 5 messages/day) so that bugs can never spam my friends. | P0 |
| **US-21** | As a user, I want old logs to be pruned automatically so the database doesn't grow unbounded. | P1 |

### 2.6 Security

| ID | Story | Priority |
|---|---|---|
| **US-22** | As a user, I want the dashboard to be PIN-protected so that no one else can access it, even on localhost. | P0 |
| **US-23** | As a user, I want login attempts to be rate-limited to prevent brute-force attacks. | P1 |

---

## 3. Functional Requirements

### FR-01: Inactivity Detection
- The system SHALL scan all `ACTIVE` contacts every hour.
- For each contact, the system SHALL query WhatsApp for the timestamp of the most recent message (sent or received).
- If the last message was ≥ 7 days ago (configurable via `inactivityDays`), AND no `ScheduledSend` already exists for that contact, AND `unansweredCount < maxUnanswered`, the system SHALL schedule an auto-message.

### FR-02: Message Scheduling & Dispatch
- When scheduling, the system SHALL pick a random time between `sendWindowStart` and `sendWindowEnd` (default: 10:00 – 22:00) in the configured timezone.
- If the random time has already passed today, it SHALL schedule for tomorrow.
- The dispatcher SHALL run every minute and send all messages whose `scheduledAt ≤ now()`.
- The dispatcher SHALL enforce a daily safety fuse: if `maxDailyAutoMessages` (default: 5) have been sent today, all remaining sends are skipped and an email alert is sent.

### FR-03: Message Selection
- The system SHALL use the `PoolMessageGenerator` (Strategy Pattern) to select a message.
- It SHALL first check the contact's personal pool, falling back to the global pool.
- It SHALL exclude the `lastMessageIdSent` for that contact (no consecutive repeats).
- It SHALL pick a random message from the remaining pool.

### FR-04: Reply Detection
- The system SHALL listen for incoming WhatsApp messages from tracked contacts.
- On reply detection, it SHALL reset `unansweredCount` to 0 and update `lastActivityAt`.
- If the contact was `ESCALATED`, it SHALL reset status to `ACTIVE`.
- It SHALL send a reply notification email.

### FR-05: Escalation
- After `maxUnanswered` (default: 2) auto-messages with no reply, the system SHALL set contact status to `ESCALATED`.
- It SHALL stop sending auto-messages to that contact.
- It SHALL send an escalation email suggesting to call them.

### FR-06: Contact Lifecycle
- Contacts exist in one of three states: `ACTIVE`, `PAUSED`, `ESCALATED`.
- `PAUSED` contacts are excluded from scanning.
- `ESCALATED` contacts are excluded from scanning.
- Users can reset `ESCALATED` to `ACTIVE` via the dashboard.
- Users can toggle `PAUSED` via the dashboard.

### FR-07: Authentication
- The system SHALL require a `DASHBOARD_PIN` in `.env`. The app SHALL refuse to start without it.
- All routes (except `/login` and `/api/auth/*`) SHALL be protected by PIN-based session authentication.
- Sessions use `httpOnly`, `SameSite=strict` cookies with JWT (24h expiry).
- Login attempts SHALL be rate-limited: 5 per minute, 15-minute lockout after exceeding.

### FR-08: WhatsApp Connection Management
- The dashboard SHALL display a real-time QR code via SSE for initial WhatsApp pairing.
- The dashboard SHALL show connection status in real-time (connected/disconnected banner).
- The dashboard SHALL provide reconnect and logout buttons.
- On disconnection, the system SHALL attempt auto-reconnect (3 retries with exponential backoff: 30s/60s/120s).
- On disconnect, the system SHALL immediately send an email alert.
- If auto-reconnect fails, the system SHALL send a final "manual action required" email.

### FR-09: Database Maintenance
- The system SHALL prune `MessageLog` entries older than `logRetentionDays` (default: 90 days) on a nightly schedule.
- After pruning, the system SHALL run `VACUUM` to reclaim disk space.
- The dashboard settings page SHALL display storage stats (row counts, approximate DB size).

### FR-10: Notification Emails
- The system SHALL send emails for: auto-message sent, reply detected, escalation, disconnection, reconnection success/failure, and daily safety fuse triggered.
- Emails are sent via Gmail SMTP using `nodemailer` with app passwords.

---

## 4. Non-Functional Requirements

| ID | Requirement | Target |
|---|---|---|
| **NFR-01** | **Memory** | Total RAM usage ≤ 400 MB (single Node.js process) |
| **NFR-02** | **Uptime** | `pm2` auto-restarts on crash; resume WhatsApp session from disk |
| **NFR-03** | **Latency (QR)** | QR code updates reach the dashboard in < 1 second via SSE |
| **NFR-04** | **Data Integrity** | SQLite WAL mode; survives unclean shutdowns without corruption |
| **NFR-05** | **Storage** | MessageLog auto-pruned; DB size bounded to ~90 days of history |
| **NFR-06** | **Security** | All API endpoints authenticated; rate-limited login; `httpOnly` cookies |
| **NFR-07** | **Portability** | Runs on any device with Node.js 20+ (laptop, Raspberry Pi, phone via Termux) |
| **NFR-08** | **Extensibility** | `IMessageGenerator` strategy pattern for future AI message generation |

---

## 5. Technical Constraints

| Constraint | Detail |
|---|---|
| **WhatsApp Library** | `whatsapp-web.js` (unofficial). Requires headless Chromium. Risk: Meta could break compatibility. |
| **Single User** | Not designed for multi-tenancy. No user accounts, no tenant isolation. |
| **Hardware** | Must run on 8 GB RAM device (phone or old laptop). Single-process architecture enforced. |
| **Network** | Requires persistent internet connection for WhatsApp WebSocket. |
| **WhatsApp ToS** | Technically violates WhatsApp Terms of Service. Acceptable risk for personal use with close friends who won't report as spam. |
| **No AI in v1** | AI message generation is an extension point, not a v1 feature. |
| **SQLite Concurrency** | Single writer at a time. Acceptable for single-user throughput (~10 writes/hour). |

---

## 6. Out of Scope (v1)

- AI-generated messages (architecture supports it via strategy pattern, but not implemented in v1)
- Mobile push notifications (email only for v1)
- Multi-platform support (WhatsApp only)
- Smart timing based on reply patterns
- Group chat monitoring
- Media message support (text only)
- Multi-user / SaaS features

---

## 7. Milestones

### Milestone 1: Working Engine (Headless)
**Goal:** The core automation loop works end-to-end without a UI. Contacts and messages are seeded via Prisma. Verified via logs and email notifications.

| Phase | Deliverable |
|---|---|
| Phase 1 | Prisma schema + migrations + seed data |
| Phase 2 | Shared lib (db client, logger, config validation) |
| Phase 3 | Services layer (contact, message, log, settings CRUD) |
| Phase 4 | WhatsApp Service (connect, send, read chats) |
| Phase 5 | Pool Message Generator |
| Phase 6 | Scanner + Scheduler + Dispatcher + Safety Fuse |
| Phase 7 | Notification Service + DB Maintenance |
| Phase 8 | Engine module + `instrumentation.ts` wiring |

### Milestone 2: Secured Dashboard
**Goal:** Full web dashboard with authentication, real-time WhatsApp status, and management UI.

| Phase | Deliverable |
|---|---|
| Phase 9 | Auth (middleware, login page, API routes) |
| Phase 10 | Dashboard API routes (all CRUD endpoints) |
| Phase 11 | Dashboard UI (pages, SSE client, connection banner) |
| Phase 12 | pm2 config + production deployment |

---

## 8. Definition of Done — Milestone 1

Milestone 1 is **done** when ALL of the following criteria are met:

### ✅ Data Layer
- [ ] Prisma schema compiles and generates client without errors
- [ ] `npx prisma migrate dev` runs successfully and creates `intouch.db`
- [ ] Seed script populates: ≥ 3 test contacts, ≥ 10 global messages, all default settings
- [ ] All models (Contact, Message, ContactMessage, MessageLog, ScheduledSend, Setting) are queryable via Prisma client

### ✅ Shared Libraries
- [ ] `db.ts` exports a working Prisma singleton
- [ ] `logger.ts` outputs structured JSON logs (Pino) to stdout
- [ ] `config.ts` validates all required environment variables via Zod and throws a clear error on missing values (especially `DASHBOARD_PIN`)

### ✅ Service Layer
- [ ] `ContactService` supports: `list`, `getById`, `create`, `update`, `delete`, `pause`, `resetEscalation`
- [ ] `MessageService` supports: `list`, `create`, `delete`, `assignToContact`, `removeFromContact`
- [ ] `LogService` supports: `create`, `listPaginated`, `listByContact`, `countTodayAutoMessages`
- [ ] `SettingsService` supports: `getAll`, `get(key)`, `set(key, value)`

### ✅ WhatsApp Service
- [ ] `initialize()` connects to WhatsApp Web using `whatsapp-web.js`
- [ ] QR code is displayed in the terminal for initial pairing
- [ ] Session is persisted to `./data/wa-session` and reused on restart
- [ ] `sendMessage(phone, content)` delivers a text message to a real WhatsApp number
- [ ] `getLastMessageTimestamp(phone)` returns the correct timestamp of the most recent message in a chat
- [ ] `onIncomingMessage()` fires callbacks for messages from tracked contacts
- [ ] `onDisconnect()` fires callbacks on connection loss
- [ ] `isConnected()` returns accurate connection state

### ✅ Message Generator
- [ ] `PoolMessageGenerator.generate(contact)` returns a message from the contact's pool (or global fallback)
- [ ] Never returns the same `messageId` as `contact.lastMessageIdSent`
- [ ] Returns `{ content, messageId, source: "pool" }`

### ✅ Scanner
- [ ] Hourly cron triggers `runScan()` successfully
- [ ] Correctly identifies contacts with ≥ 7 days of inactivity
- [ ] Creates a `ScheduledSend` for inactive contacts (with random time in 10 AM – 10 PM window)
- [ ] Does NOT create duplicate `ScheduledSend` for the same contact
- [ ] Escalates contacts with `unansweredCount >= 2` → sets status to `ESCALATED`
- [ ] Resets `unansweredCount` when a reply is detected
- [ ] Skips scan cycle if WhatsApp is disconnected (logs a warning)

### ✅ Dispatcher + Safety Fuse
- [ ] Minutely cron triggers `dispatchPending()` successfully
- [ ] Sends scheduled messages whose `scheduledAt <= now()`
- [ ] After sending: creates `MessageLog`, increments `unansweredCount`, updates `lastMessageIdSent`, deletes `ScheduledSend`
- [ ] **Safety fuse:** Refuses to send if `maxDailyAutoMessages` (default: 5) already sent today
- [ ] Safety fuse triggers an email alert when the limit is hit

### ✅ Notification Service
- [ ] Sends email on: auto-message sent, reply detected, escalation triggered
- [ ] Sends email on: WhatsApp disconnected, WhatsApp reconnected, reconnect failed
- [ ] Sends email on: daily safety fuse triggered
- [ ] Uses Gmail SMTP via `nodemailer` with app password

### ✅ Disconnection Handling
- [ ] On WhatsApp disconnect: logs event, sends email alert
- [ ] Attempts auto-reconnect (3 retries, exponential backoff: 30s / 60s / 120s)
- [ ] On successful reconnect: sends "reconnected" email
- [ ] On failed reconnect (after 3 attempts): sends "manual action required" email

### ✅ Database Maintenance
- [ ] Nightly cron prunes `MessageLog` entries older than `logRetentionDays`
- [ ] Runs `VACUUM` after pruning
- [ ] `getStorageStats()` returns accurate row counts

### ✅ Engine Wiring
- [ ] `initializeEngine()` creates all service singletons and starts all cron jobs
- [ ] `getEngine()` returns the initialized engine instance for API route access
- [ ] Engine starts successfully when Next.js boots (via `instrumentation.ts`)
- [ ] All cron jobs run at their configured intervals

### ✅ Integration Verification
- [ ] **End-to-end test:** Seed a contact with `lastActivityAt` set to 8 days ago. Verify: scanner creates `ScheduledSend` → dispatcher sends message → `MessageLog` is created → email notification is received
- [ ] **Escalation test:** Set `unansweredCount = 1` on a contact, trigger scan. Verify: second auto-message sent. Trigger scan again with no reply. Verify: status set to `ESCALATED`, escalation email sent, no further auto-messages scheduled
- [ ] **Safety fuse test:** Manually insert 5 `MessageLog` entries with type `AUTO_MESSAGE` dated today. Trigger dispatch. Verify: dispatch is skipped, alert email sent
- [ ] **Disconnect test:** Kill WhatsApp connection. Verify: email alert sent, auto-reconnect attempted, scanner skips cycle
- [ ] **TypeScript:** `npx tsc --noEmit` passes with zero errors
- [ ] **Build:** `npm run build` completes without errors
