# InTouch — Architecture Specification

> **Version:** 1.0  
> **Date:** 2026-05-07  
> **Status:** Draft — Pending User Approval  
> **Approach:** Scalable Architecture, Lean Infrastructure (AI-ready)

---

## 1. System Overview

InTouch is a **personal WhatsApp automation daemon** paired with a **web dashboard**. It monitors your WhatsApp chats for inactivity with tracked contacts, and sends natural-feeling messages on your behalf after 7 days of silence.

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                   InTouch — Single Process (pm2)                        │
│                          Port 3000                                      │
│                                                                         │
│  ┌─ Next.js Custom Server ─────────────────────────────────────────┐   │
│  │                                                                  │   │
│  │  ┌─ Engine Module (initialized via instrumentation.ts) ──────┐  │   │
│  │  │                                                            │  │   │
│  │  │  ┌─────────────────┐    ┌─────────────────┐               │  │   │
│  │  │  │ WhatsApp Service │◄───│ Scanner Service  │               │  │   │
│  │  │  │ (whatsapp-web.js │    │ (node-cron,      │               │  │   │
│  │  │  │  + Chromium)     │    │  every hour)     │               │  │   │
│  │  │  └────────┬────────┘    └───────┬──────────┘               │  │   │
│  │  │           │                     │                           │  │   │
│  │  │           │◄─────────┌──────────▼──────────┐               │  │   │
│  │  │           │ send msg │ Scheduler/Dispatcher │               │  │   │
│  │  │           │          │ (node-cron, /minute) │               │  │   │
│  │  │           │          └──────────┬──────────┘               │  │   │
│  │  │           │                     │                           │  │   │
│  │  │           │          ┌──────────▼──────────┐               │  │   │
│  │  │           │          │ Message Generator    │               │  │   │
│  │  │           │          │ (Strategy Pattern)   │               │  │   │
│  │  │           │          └─────────────────────┘               │  │   │
│  │  │           │                                                │  │   │
│  │  │           │          ┌─────────────────────┐               │  │   │
│  │  │           │          │ Notification Svc     │──► Gmail SMTP│  │   │
│  │  │           │          │ (nodemailer)         │    (Emails)  │  │   │
│  │  │           │          └─────────────────────┘               │  │   │
│  │  │           │                                                │  │   │
│  │  │           │          ┌─────────────────────┐               │  │   │
│  │  │           │          │ DB Maintenance Svc   │               │  │   │
│  │  │           │          │ (nightly prune)      │               │  │   │
│  │  │           │          └─────────────────────┘               │  │   │
│  │  └───────────┼────────────────────────────────────────────────┘  │   │
│  │              │                                                    │   │
│  │  ┌─ Next.js App Router ──────────────────────────────────────┐   │   │
│  │  │                                                            │   │   │
│  │  │  ┌──────────────┐  ┌────────────────┐  ┌──────────────┐  │   │   │
│  │  │  │  API Routes   │  │ SSE Endpoint   │  │  React Pages │  │   │   │
│  │  │  │  /api/*       │  │ /api/whatsapp/ │  │  Dashboard   │  │   │   │
│  │  │  │  (REST CRUD)  │  │ events (stream)│  │  UI          │  │   │   │
│  │  │  └──────────────┘  └────────────────┘  └──────┬───────┘  │   │   │
│  │  └────────────────────────────────────────────────┼──────────┘   │   │
│  └───────────────────────────────────────────────────┼──────────────┘   │
│                                                       │                  │
│                       ┌──────────────┐                │                  │
│  All services ──────► │   SQLite DB   │     You ──────┘                  │
│  read/write           │  (Prisma ORM) │     (Browser)                   │
│                       └──────────────┘                                  │
│                                                                         │
│  External: WhatsApp Web (Meta Servers) ◄── WebSocket                   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Single-Process Model

Everything runs in **one Node.js process**, managed by `pm2`:

| Component | Runs In | Purpose |
|---|---|---|
| **Next.js App** | Main process | Dashboard UI + API routes + SSE endpoint |
| **Engine Module** | Same process (via `instrumentation.ts`) | WhatsApp connection, scanning, scheduling, dispatching, notifications, DB maintenance |

**Why single-process instead of two?**
- Two Node.js V8 instances consume ~400-800 MB combined. A single process uses ~200-400 MB — critical for 1 GB Raspberry Pi or cheap VPS deployments
- SSE endpoint is a regular Next.js API route — **zero CORS issues** (same origin)
- Authentication is unified — same session cookie protects everything, no separate Bearer tokens
- Engine services are singletons accessed directly in-memory by API routes (e.g., the `/api/whatsapp/status` route calls `WhatsAppService.getConnectionStatus()` directly)

**Trade-off:** If the process crashes, both dashboard and WhatsApp connection go down. Mitigated by `pm2` auto-restart + `whatsapp-web.js` session persistence (resumes from saved session on restart).

---

## 2. Technology Stack

| Layer | Technology | Justification |
|---|---|---|
| **Language** | TypeScript (strict) | Type safety, better DX, catches bugs at compile time |
| **Runtime** | Node.js 20+ | Required by whatsapp-web.js; mature ecosystem |
| **WhatsApp** | `whatsapp-web.js` | Most maintained unofficial WA Web library |
| **Database** | SQLite via Prisma | Zero infrastructure, single-file, perfect for 1 user. Prisma enables future Postgres migration with zero code changes |
| **ORM** | Prisma | Type-safe queries, migrations, schema-as-code |
| **Scheduler** | `node-cron` | Lightweight, in-process, sufficient for hourly/minutely jobs |
| **Email** | `nodemailer` | Gmail SMTP with app passwords, zero cost |
| **Dashboard** | Next.js 14 (App Router) | React-based, API routes built-in, great DX |
| **Process Mgr** | `pm2` | Auto-restart on crash, log management, startup scripts |
| **Logging** | Pino | Structured JSON logs, low overhead |
| **Validation** | Zod | Runtime schema validation for API inputs and config |

---

## 3. Data Models (Prisma Schema)

```
┌──────────────────────────────────────────────────────────────────┐
│                      Entity Relationships                        │
│                                                                  │
│  Contact ──┬──< ContactMessage >──── Message                     │
│            ├──< MessageLog >──────── Message (nullable)          │
│            └──── ScheduledSend (0 or 1)                          │
└──────────────────────────────────────────────────────────────────┘

┌─ Contact ────────────────────────────────────────────────────────┐
│  id               String     PK, cuid                            │
│  name             String                                         │
│  phone            String     UNIQUE, E.164 format                │
│  status           Enum       ACTIVE | PAUSED | ESCALATED         │
│  unansweredCount  Int        0, 1, or 2                          │
│  lastActivityAt   DateTime?  nullable                            │
│  lastMessageIdSent String?   FK → Message (prevents repeats)     │
│  createdAt        DateTime                                       │
│  updatedAt        DateTime                                       │
└──────────────────────────────────────────────────────────────────┘

┌─ Message ────────────────────────────────────────────────────────┐
│  id               String     PK, cuid                            │
│  content          String     the message text                    │
│  isGlobal         Boolean    true = in global pool               │
│  createdAt        DateTime                                       │
└──────────────────────────────────────────────────────────────────┘

┌─ ContactMessage (junction) ──────────────────────────────────────┐
│  contactId        String     FK → Contact                        │
│  messageId        String     FK → Message                        │
│  (composite PK)                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ MessageLog ─────────────────────────────────────────────────────┐
│  id               String     PK, cuid                            │
│  contactId        String     FK → Contact                        │
│  messageId        String?    FK → Message (nullable)             │
│  content          String     actual text sent                    │
│  type             Enum       AUTO_MESSAGE | REPLY_DETECTED |     │
│                              ESCALATION                          │
│  createdAt        DateTime                                       │
└──────────────────────────────────────────────────────────────────┘

┌─ ScheduledSend ──────────────────────────────────────────────────┐
│  id               String     PK, cuid                            │
│  contactId        String     FK → Contact, UNIQUE                │
│  messageId        String     FK → Message (pre-selected)         │
│  content          String     resolved message text               │
│  scheduledAt      DateTime   random time in send window          │
│  createdAt        DateTime                                       │
└──────────────────────────────────────────────────────────────────┘

┌─ Setting ────────────────────────────────────────────────────────┐
│  key              String     PK                                  │
│  value            String     JSON-encoded                        │
└──────────────────────────────────────────────────────────────────┘
```

### 3.1 Enums

```
ContactStatus:
  ACTIVE     — Being monitored, auto-messages enabled
  PAUSED     — User temporarily disabled monitoring
  ESCALATED  — 2 unanswered auto-messages, awaiting manual action

LogType:
  AUTO_MESSAGE     — Bot sent an auto-message
  REPLY_DETECTED   — Contact replied after an auto-message
  ESCALATION       — Escalation email was triggered
```

### 3.2 Default Settings

| Key | Default Value | Description |
|---|---|---|
| `inactivityDays` | `7` | Days of silence before triggering auto-message |
| `sendWindowStart` | `10` | Hour (24h) when send window opens |
| `sendWindowEnd` | `22` | Hour (24h) when send window closes |
| `maxUnanswered` | `2` | Max auto-messages before escalation |
| `emailTo` | `""` | Your email address for notifications |
| `emailFrom` | `""` | Gmail address used to send notifications |
| `emailAppPassword` | `""` | Gmail app password (encrypted at rest) |
| `timezone` | `Asia/Kolkata` | Timezone for send window calculations |
| `logRetentionDays` | `90` | Days to keep MessageLog entries before pruning |
| `pruneSchedule` | `0 3 * * *` | Cron expression for nightly database maintenance (default: 3 AM) |
| `maxDailyAutoMessages` | `5` | Safety fuse: max automated messages per day before halting |

---

## 4. API Contracts (Next.js API Routes)

All endpoints return JSON. Error responses follow the shape:
```json
{ "error": "string", "details": "unknown (optional)" }
```

> **Authentication:** All `/api/*` routes (except `/api/auth/login`) are protected by PIN-based session authentication. Unauthenticated requests receive `401 Unauthorized`. See Section 8.7 for details.

### 4.0 Authentication

| Method | Route | Description | Request Body | Response |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | Authenticate with PIN | `{ pin: string }` | `{ success: true }` + sets `httpOnly` session cookie |
| `POST` | `/api/auth/logout` | Clear session | — | `{ success: true }` |
| `GET` | `/api/auth/status` | Check if authenticated | — | `{ authenticated: boolean }` |

### 4.1 Contacts

| Method | Route | Description | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/contacts` | List all contacts | — | `Contact[]` |
| `POST` | `/api/contacts` | Add a contact | `{ name, phone }` | `Contact` |
| `GET` | `/api/contacts/[id]` | Get contact detail | — | `Contact & { messagePool, recentLogs }` |
| `PUT` | `/api/contacts/[id]` | Update contact | `{ name?, phone? }` | `Contact` |
| `DELETE` | `/api/contacts/[id]` | Remove contact | — | `{ success: true }` |
| `POST` | `/api/contacts/[id]/pause` | Toggle pause | `{ paused: boolean }` | `Contact` |
| `POST` | `/api/contacts/[id]/reset` | Reset from ESCALATED to ACTIVE | — | `Contact` |

### 4.2 Messages (Pool)

| Method | Route | Description | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/messages` | List all messages | `?global=true` filter | `Message[]` |
| `POST` | `/api/messages` | Add message to global pool | `{ content }` | `Message` |
| `DELETE` | `/api/messages/[id]` | Remove a message | — | `{ success: true }` |
| `POST` | `/api/contacts/[id]/messages` | Assign message to contact pool | `{ messageId }` | `ContactMessage` |
| `DELETE` | `/api/contacts/[id]/messages/[messageId]` | Remove from contact pool | — | `{ success: true }` |

### 4.3 Logs & History

| Method | Route | Description | Response |
|---|---|---|---|
| `GET` | `/api/logs` | All logs (paginated) | `{ logs: MessageLog[], total, page }` |
| `GET` | `/api/logs?contactId=[id]` | Logs for specific contact | `{ logs: MessageLog[], total, page }` |

### 4.4 Settings

| Method | Route | Description | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/settings` | Get all settings | — | `Setting[]` |
| `PUT` | `/api/settings` | Update settings | `{ [key]: value }` | `Setting[]` |

### 4.5 WhatsApp

Since the engine runs in the same process as Next.js, these are regular API routes that call engine services directly in-memory. **No CORS, no separate auth tokens.**

| Method | Route | Description | Response |
|---|---|---|---|
| `GET` | `/api/whatsapp/status` | Connection status (calls `WhatsAppService.getConnectionStatus()` directly) | `{ connected: boolean, phone?: string }` |
| `GET` | `/api/whatsapp/events` | **SSE stream** — pushes `qr`, `status`, `disconnected` events in real-time | `text/event-stream` |
| `POST` | `/api/whatsapp/reconnect` | Trigger WhatsApp reconnection | `{ success: boolean }` |
| `POST` | `/api/whatsapp/logout` | Destroy session and disconnect | `{ success: boolean }` |

**SSE Event Types (same-origin, authenticated via session cookie):**
```
event: qr
data: {"qr": "base64-encoded-qr-string"}

event: status  
data: {"connected": true, "phone": "+91XXXXXXXXXX"}

event: disconnected
data: {"reason": "logged_out", "timestamp": "2026-05-07T10:00:00Z"}
```

> **Why this works:** Since engine services are singletons in the same Node.js process, the SSE API route simply subscribes to `WhatsAppService.onQRRefresh()` and `WhatsAppService.onDisconnect()` event emitters — no IPC, no polling, no CORS. The session cookie from PIN login authenticates the SSE connection automatically.

### 4.6 Dashboard Stats

| Method | Route | Description | Response |
|---|---|---|---|
| `GET` | `/api/dashboard/stats` | Overview metrics | `{ totalContacts, activeContacts, messagesSentThisWeek, pendingScheduled, escalated }` |

---

## 5. Service Layer (Interfaces)

### 5.1 Message Generator — Strategy Pattern

This is the **AI-ready extension point**. The engine uses an `IMessageGenerator` interface. Today, only `PoolMessageGenerator` exists. Tomorrow, `AIMessageGenerator` drops in.

```
              ┌─────────────────────────────────────────┐
              │       <<interface>> IMessageGenerator     │
              ├─────────────────────────────────────────┤
              │ + generate(contact, recentChats[])       │
              │   → Promise<GeneratedMessage>            │
              └──────────────┬──────────────────────────┘
                             │
                   implements│
              ┌──────────────┴──────────────┐
              │                             │
 ┌────────────▼────────────┐  ┌─────────────▼───────────┐
 │  PoolMessageGenerator   │  │  AIMessageGenerator     │
 ├─────────────────────────┤  ├─────────────────────────┤
 │ + generate(contact,     │  │ + generate(contact,     │
 │   recentChats[])        │  │   recentChats[])        │
 │   → Promise<Generated   │  │   → Promise<Generated   │
 │     Message>            │  │     Message>            │
 └─────────────────────────┘  └─────────────────────────┘
          (v1 — now)               (v2 — future)

 ┌─ GeneratedMessage ──────────────────────────────────┐
 │  content    : string    (the message text)           │
 │  messageId  : string?   (null if AI-generated)       │
 │  source     : "pool" | "ai"                          │
 └─────────────────────────────────────────────────────┘
```

**PoolMessageGenerator logic:**
1. Fetch contact's personal message pool. If empty, fall back to global pool.
2. Exclude `lastMessageIdSent` for this contact (no consecutive repeats).
3. Pick a random message from the remaining pool.
4. Return `{ content, messageId, source: "pool" }`.

**AIMessageGenerator (future):**
1. Fetch last N messages from the WhatsApp chat via `whatsapp-web.js`.
2. Build an LLM prompt with chat context + persona instructions.
3. Call Gemini API / Ollama.
4. Return `{ content, messageId: null, source: "ai" }`.

### 5.2 WhatsApp Service

| Method | Description |
|---|---|
| `initialize()` | Start whatsapp-web.js client, load/save session to disk |
| `getConnectionStatus()` | Return connected/disconnected + phone number |
| `getQRCode()` | Return QR code data for initial pairing |
| `getLastMessageTimestamp(phone)` | Read chat with `phone`, return timestamp of most recent message |
| `sendMessage(phone, content)` | Send a text message to the given phone number |
| `onIncomingMessage(callback)` | Register listener for incoming messages from tracked contacts |
| `onDisconnect(callback)` | Register listener for connection loss events |
| `onQRRefresh(callback)` | Register listener for QR code refresh events (pushes to SSE) |
| `isConnected()` | Synchronous check if client is currently connected |

### 5.6 Engine Module (Singleton, in-process)

The engine is **not a separate server**. It is a module initialized once when Next.js starts, via `instrumentation.ts`:

- `initializeEngine()` — called once on server startup:
  1. Creates singleton instances of WhatsAppService, ScannerService, SchedulerService, NotificationService, DatabaseMaintenanceService
  2. Starts all `node-cron` schedules
  3. Registers WhatsApp event listeners (incoming messages, disconnections, QR refresh)
  4. Exposes singletons via a module-level export so API routes can access them directly

- API routes access engine services like:
  - `/api/whatsapp/status` → calls `getEngine().whatsapp.getConnectionStatus()`
  - `/api/whatsapp/reconnect` → calls `getEngine().whatsapp.initialize()`
  - `/api/whatsapp/events` → subscribes to `getEngine().whatsapp` event emitters

### 5.7 Database Maintenance Service

| Method | Description |
|---|---|
| `pruneOldLogs()` | Delete MessageLog entries older than `logRetentionDays`. Runs nightly via `node-cron` |
| `getStorageStats()` | Returns row counts and approximate DB size for the dashboard settings page |

### 5.3 Scanner Service

| Method | Description |
|---|---|
| `runScan()` | For each ACTIVE contact: check last activity, decide action |
| `checkContact(contact)` | Compare `lastActivityAt` with now; create ScheduledSend or escalate |

**Scan logic (runs every hour via `node-cron`):**

```
  node-cron         Scanner          WhatsApp Svc       SQLite DB         Scheduler         Notifier
  (hourly)                                                                                  (email)
     │                 │                  │                 │                  │                │
     │── runScan() ──►│                  │                 │                  │                │
     │                 │── GET ACTIVE ──────────────────►  │                  │                │
     │                 │  contacts        │                 │◄─────────────── │                │
     │                 │                  │                 │                  │                │
     │                 │  ┌─ FOR EACH CONTACT ──────────────────────────────────────────────┐ │
     │                 │  │               │                 │                  │              │ │
     │                 │──┼─ getLastMsg ─►│                 │                  │              │ │
     │                 │  │  Timestamp    │                 │                  │              │ │
     │                 │◄─┼──── ts ───────│                 │                  │              │ │
     │                 │  │               │                 │                  │              │ │
     │                 │──┼─ UPDATE lastActivityAt ───────►│                  │              │ │
     │                 │  │               │                 │                  │              │ │
     │                 │  │  IF inactive >= 7 days:         │                  │              │ │
     │                 │  │  │ IF no pending ScheduledSend: │                  │              │ │
     │                 │  │  │ │ IF unanswered < 2:         │                  │              │ │
     │                 │──┼──┼─┼─ createScheduledSend ──────────────────────►│              │ │
     │                 │  │  │ │                            │── INSERT ──────►│              │ │
     │                 │  │  │ │ ELSE (unanswered >= 2):    │  ScheduledSend  │              │ │
     │                 │──┼──┼─┼─ SET status=ESCALATED ───►│                  │              │ │
     │                 │──┼──┼─┼─ sendEscalationEmail ──────────────────────────────────►  │ │
     │                 │  │  │                              │                  │              │ │
     │                 │  │  ELSE (active < 7 days):        │                  │              │ │
     │                 │  │  │ IF unanswered > 0 AND        │                  │              │ │
     │                 │  │  │    last msg FROM contact:    │                  │              │ │
     │                 │──┼──┼─ RESET unanswered = 0 ─────►│                  │              │ │
     │                 │──┼──┼─ sendReplyNotification ───────────────────────────────────► │ │
     │                 │  │               │                 │                  │              │ │
     │                 │  └───────────────────────────────────────────────────────────────┘ │
     │                 │                  │                 │                  │                │
```

### 5.4 Scheduler / Dispatcher Service

| Method | Description |
|---|---|
| `createScheduledSend(contact)` | Generate random time in send window, pick message, insert ScheduledSend |
| `dispatchPending()` | Find ScheduledSends where `scheduledAt <= now()`, execute them |
| `generateRandomTime()` | Return a `Date` between `sendWindowStart` and `sendWindowEnd` today (IST) |

**Dispatch logic (runs every minute via `node-cron`):**
1. Query `ScheduledSend WHERE scheduledAt <= NOW()`
2. For each:
   - Call `WhatsAppService.sendMessage(phone, content)`
   - Insert `MessageLog` (type: `AUTO_MESSAGE`)
   - Increment `contact.unansweredCount`
   - Update `contact.lastMessageIdSent`
   - Delete the `ScheduledSend`
   - Call `NotificationService.sendMessageSentEmail(contact, content)`

### 5.5 Notification Service

| Method | Description |
|---|---|
| `sendMessageSentEmail(contact, content)` | "Auto-message sent to {name}: {content}" |
| `sendReplyNotification(contact)` | "{name} replied! Go talk to them." |
| `sendEscalationEmail(contact)` | "{name} hasn't replied to 2 messages. Consider calling them." |

Uses `nodemailer` with Gmail SMTP + app password.

---

## 6. Contact Lifecycle State Machine

```
                        ┌─────────────────┐
                        │   Contact Added  │
                        └────────┬────────┘
                                 │
                                 ▼
               ┌─────────────────────────────────┐
               │            ACTIVE                │
               │                                  │
               │  • Scan finds activity < 7 days  │
               │    → stays ACTIVE                │
               │  • Auto-msg sent (unanswered < 2)│
               │    → stays ACTIVE                │
               └──────┬──────────┬───────────────┘
                      │          │
        user pauses   │          │  2 auto-msgs
        via dashboard │          │  unanswered
                      ▼          ▼
          ┌──────────────┐   ┌──────────────────┐
          │   PAUSED      │   │   ESCALATED       │
          │              │   │                    │
          │ (monitoring  │   │ (needs manual      │
          │  disabled)   │   │  attention)        │
          └──────┬───────┘   └────────┬───────────┘
                 │                     │
   user resumes  │          user resets│via dashboard
   via dashboard │          OR contact │replies
                 │                     │
                 └──────────┬──────────┘
                            │
                            ▼
                      Back to ACTIVE

         Any state ──── Contact deleted ───► Removed
```

---

## 7. Project Structure

```
In_Touch/
├── prisma/
│   ├── schema.prisma              # Data models
│   ├── migrations/                # Auto-generated
│   └── seed.ts                    # Default settings + sample messages
│
├── src/
│   ├── lib/                       # Shared utilities
│   │   ├── db.ts                  # Prisma client singleton
│   │   ├── logger.ts              # Pino logger setup
│   │   └── config.ts              # Zod-validated env config
│   │
│   ├── services/                  # Business logic (used by engine + API routes)
│   │   ├── contact.service.ts     # Contact CRUD
│   │   ├── message.service.ts     # Message pool CRUD
│   │   ├── log.service.ts         # MessageLog queries
│   │   ├── settings.service.ts    # Settings read/write
│   │   └── message-generator/
│   │       ├── types.ts           # IMessageGenerator interface
│   │       └── pool.generator.ts  # Pool-based implementation
│   │
│   └── engine/                    # Engine module (runs in-process)
│       ├── index.ts               # initializeEngine() — creates singletons, starts crons
│       ├── whatsapp.service.ts    # whatsapp-web.js wrapper (EventEmitter)
│       ├── scanner.service.ts     # Inactivity detection
│       ├── scheduler.service.ts   # Random-time scheduling + dispatch + safety fuse
│       ├── notification.service.ts# Email alerts
│       └── maintenance.service.ts # DB pruning + VACUUM
│
├── instrumentation.ts             # Next.js hook — calls initializeEngine() on startup
│
├── app/                           # Next.js App Router (Dashboard)
│   ├── layout.tsx                 # Root layout (sidebar nav + connection banner)
│   ├── page.tsx                   # Dashboard home (stats overview)
│   ├── login/
│   │   └── page.tsx               # PIN login page
│   ├── contacts/
│   │   └── page.tsx               # Contact list + add/edit
│   ├── messages/
│   │   └── page.tsx               # Message pool management
│   ├── history/
│   │   └── page.tsx               # Send history / activity log
│   ├── settings/
│   │   └── page.tsx               # App configuration + storage stats
│   └── api/                       # REST API routes
│       ├── auth/
│       │   ├── login/
│       │   │   └── route.ts       # POST (PIN auth)
│       │   ├── logout/
│       │   │   └── route.ts       # POST (clear session)
│       │   └── status/
│       │       └── route.ts       # GET (check auth)
│       ├── contacts/
│       │   ├── route.ts           # GET (list), POST (create)
│       │   └── [id]/
│       │       ├── route.ts       # GET, PUT, DELETE
│       │       ├── pause/
│       │       │   └── route.ts   # POST (toggle pause)
│       │       ├── reset/
│       │       │   └── route.ts   # POST (reset escalation)
│       │       └── messages/
│       │           └── route.ts   # POST (assign), DELETE (remove)
│       ├── messages/
│       │   ├── route.ts           # GET (list), POST (create)
│       │   └── [id]/
│       │       └── route.ts       # DELETE
│       ├── logs/
│       │   └── route.ts           # GET (paginated, filterable)
│       ├── settings/
│       │   └── route.ts           # GET, PUT
│       ├── whatsapp/
│       │   ├── status/
│       │   │   └── route.ts       # GET (direct in-memory call)
│       │   ├── events/
│       │   │   └── route.ts       # GET (SSE stream)
│       │   ├── reconnect/
│       │   │   └── route.ts       # POST
│       │   └── logout/
│       │       └── route.ts       # POST
│       └── dashboard/
│           └── stats/
│               └── route.ts       # GET
│
├── components/                    # React components
│   ├── ui/                        # Generic UI (buttons, cards, modals)
│   ├── layout/                    # Sidebar, header, nav, connection banner
│   ├── contacts/                  # Contact-specific components
│   ├── messages/                  # Message pool components
│   └── dashboard/                 # Stats cards, charts
│
├── middleware.ts                   # Next.js middleware — auth guard for all routes
├── public/                        # Static assets
├── .env.example                   # Environment template
├── ecosystem.config.js            # pm2 config (single process)
├── next.config.js                 # Next.js configuration
├── tsconfig.json                  # TypeScript config (strict)
├── package.json
└── ARCHITECTURE.md                # This file
```

---

## 8. Key Design Decisions

### 8.1 Single Process Architecture

Everything runs in **one Node.js process**. The engine module initializes via Next.js `instrumentation.ts` on server startup. This gives us:
- **Half the RAM** (~200-400 MB vs ~400-800 MB for two processes)
- **Zero CORS issues** — SSE and all API routes are same-origin
- **Unified auth** — session cookie protects everything, no separate Bearer tokens
- **Direct in-memory access** — API routes call engine singletons directly, no IPC

**Trade-off:** If the process crashes, both dashboard and WhatsApp connection go down. Mitigated by:
- `pm2` auto-restart (restarts within seconds)
- `whatsapp-web.js` session persistence (resumes from saved session, no re-scan needed)
- SQLite WAL mode (survives unclean shutdowns without corruption)

### 8.2 In-Process SSE for Real-Time Data

The `/api/whatsapp/events` API route returns a `text/event-stream` response that subscribes to `WhatsAppService` event emitters (which are Node.js `EventEmitter` instances in the same process). QR codes, status changes, and disconnection events push to the browser with **sub-second latency** and zero serialization overhead.

### 8.3 Randomized Send Times

When the scanner detects inactivity, it doesn't send immediately. Instead:
1. Generate a random time between `sendWindowStart` and `sendWindowEnd` (today, in the configured timezone)
2. If the random time has already passed today, schedule for tomorrow
3. Store as a `ScheduledSend` row
4. The dispatcher (running every minute) picks it up when the time arrives

This prevents all messages from going out at the same time (e.g., on the hour when the scanner runs).

### 8.4 Reply Detection

`whatsapp-web.js` emits a `message` event for every incoming message. The engine:
1. Filters for messages from tracked contacts
2. Updates `contact.lastActivityAt` to now
3. If `unansweredCount > 0`, resets it to `0` and sends a reply notification email
4. If status was `ESCALATED`, resets to `ACTIVE`

### 8.5 AI Extension Point

The `IMessageGenerator` strategy pattern means adding AI is a 3-step process:
1. Create `src/services/message-generator/ai.generator.ts` implementing `IMessageGenerator`
2. Add a per-contact or global setting: `messageGeneratorType: "pool" | "ai"`
3. The scheduler reads this setting and instantiates the correct generator

**Zero changes to existing code.** Open/Closed principle in action.

### 8.6 Database Pruning

The `MessageLog` table grows indefinitely. Without pruning, after months of operation with many contacts, it can bloat the SQLite file.

**Strategy:**
- The engine runs a `DatabaseMaintenanceService` via `node-cron` (default: nightly at 3 AM)
- Deletes `MessageLog` entries older than `logRetentionDays` (default: 90 days)
- Runs `VACUUM` after pruning to reclaim disk space
- Logs pruning results (e.g., "Pruned 142 log entries older than 90 days")
- Dashboard settings page shows storage stats (row count, approx DB size)

**Why 90 days?** Enough history to see patterns and debug issues, but prevents unbounded growth. Configurable via the settings dashboard.

### 8.7 Authentication

Since InTouch can read personal WhatsApp messages and send them, an exposed API is a serious security risk — even on localhost (other apps or malicious scripts on the same machine could access it).

**PIN-based session authentication (unified — single process means single auth layer):**
1. User sets `DASHBOARD_PIN` in `.env` (required, no default — app refuses to start without it)
2. Dashboard shows a login page with a PIN input
3. `POST /api/auth/login` validates the PIN, returns an `httpOnly`, `SameSite=strict` session cookie (JWT signed with `DASHBOARD_PIN` as secret, 24h expiry)
4. Next.js `middleware.ts` checks the session cookie on every request (except `/login`, `/api/auth/*`)
5. Unauthenticated requests get redirected to `/login` (pages) or `401 Unauthorized` (API)
6. Login attempts are rate-limited: max 5 attempts per minute, then 15-minute lockout
7. SSE endpoint (`/api/whatsapp/events`) is also protected by the same session cookie — no separate Bearer token needed since it's same-origin

### 8.8 Disconnection Monitoring & Recovery

If `whatsapp-web.js` gets logged out or loses connection, the system silently stops sending messages — which defeats the entire purpose. This must be handled proactively.

**Detection:**
- `whatsapp-web.js` emits `disconnected` and `auth_failure` events
- Engine registers handlers for both via `WhatsAppService.onDisconnect()`

**Response (automatic):**
1. Log the disconnection with reason and timestamp
2. Push a `disconnected` SSE event to the dashboard (shows a red banner immediately)
3. **Immediately send an email alert:** "⚠️ InTouch: WhatsApp disconnected. Reason: {reason}. Please reconnect via the dashboard."
4. Attempt automatic reconnection (max 3 retries, with 30s/60s/120s backoff)
5. If auto-reconnect succeeds, send a "✅ WhatsApp reconnected" email
6. If auto-reconnect fails after 3 attempts, send a final email: "🚨 WhatsApp reconnect failed. Manual action required."

**Ongoing monitoring:**
- Scanner checks `WhatsAppService.isConnected()` before each scan cycle
- If disconnected, scanner skips the cycle and logs a warning (prevents silent failures)
- Dashboard header shows a persistent red dot / banner when disconnected

**Health check:**
- `GET /api/health` (unauthenticated) returns `{ ok, uptime, waConnected, lastScanAt }`
- Can be monitored externally (e.g., a simple curl cron on another device)

### 8.9 Dispatcher Safety Fuse

To prevent runaway message sends (due to bugs, clock skew, or unexpected edge cases), the dispatcher enforces a **hardcoded daily limit**.

**Rules:**
- Maximum **5 automated messages per day** (configurable via `maxDailyAutoMessages` setting)
- Before each dispatch, the scheduler queries: `COUNT(MessageLog WHERE type = AUTO_MESSAGE AND createdAt >= today midnight)`
- If count >= limit: **skip all remaining scheduled sends for the day**, log an error, and send an email alert: "⚠️ Daily auto-message limit reached (5/5). Remaining sends paused until tomorrow."
- Resets at midnight in the configured timezone

**Why this matters:** Without a fuse, a bug in the scanner (e.g., always detecting inactivity) could spam your friends with dozens of messages in a single day. This is a non-negotiable safety net.

---

## 9. Environment Variables

```env
# Database
DATABASE_URL="file:./data/intouch.db"

# WhatsApp
WA_SESSION_PATH="./data/wa-session"

# Email (Gmail SMTP)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"
NOTIFICATION_EMAIL="your-email@gmail.com"

# Authentication (REQUIRED — app will not start without this)
DASHBOARD_PIN=""  # Set a strong PIN, no default

# Server
PORT=3000
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Engine (cron schedules)
ENGINE_SCAN_INTERVAL="0 * * * *"     # Every hour
ENGINE_DISPATCH_INTERVAL="* * * * *"  # Every minute
ENGINE_PRUNE_SCHEDULE="0 3 * * *"     # Daily at 3 AM
TZ="Asia/Kolkata"
```

---

## 10. Deployment (pm2)

```javascript
// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: "intouch",
      script: "node_modules/.bin/next",
      args: "start",
      watch: false,
      autorestart: true,
      max_restarts: 10,
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};
```

**Commands:**
```bash
npm run build                     # Build Next.js for production
pm2 start ecosystem.config.js    # Start the single process
pm2 status                        # Check health
pm2 logs intouch                  # View logs
pm2 restart intouch               # Restart after config change
pm2 save && pm2 startup           # Auto-start on boot
```

---

## 11. Implementation Order (Suggested Phases)

| Phase | What | Depends On |
|---|---|---|
| **Phase 1** | Prisma schema + migrations + seed | — |
| **Phase 2** | Shared lib (db, logger, config) | Phase 1 |
| **Phase 3** | Services layer (contact, message, log, settings) | Phase 2 |
| **Phase 4** | WhatsApp Service (connect, send, read chats) | Phase 2 |
| **Phase 5** | Pool Message Generator | Phase 3 |
| **Phase 6** | Scanner + Scheduler + Safety Fuse | Phase 3, 4, 5 |
| **Phase 7** | Notification Service + DB Maintenance | Phase 2 |
| **Phase 8** | Engine module + `instrumentation.ts` | Phase 4-7 |
| **Phase 9** | Auth (middleware, login page, API routes) | Phase 2 |
| **Phase 10** | Dashboard API routes | Phase 3 |
| **Phase 11** | Dashboard UI (pages + SSE client) | Phase 10 |
| **Phase 12** | pm2 config + deployment | Phase 8-11 |

---

## 12. Future Extensions

| Extension | Effort | Description |
|---|---|---|
| **AI Message Generator** | 1-2 days | Implement `AIMessageGenerator` using Gemini API. Strategy pattern makes this plug-and-play |
| **Mobile App** | 1 week | React Native / Expo app that receives push notifications via Firebase. Replaces email |
| **Smart Timing** | 2-3 days | Analyze historical reply patterns to pick optimal send times per contact |
| **Multi-Platform** | 2-3 days | Add Telegram, SMS adapters alongside WhatsApp |
