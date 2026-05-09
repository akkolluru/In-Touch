<div align="center">
  <img src="public/favicon.ico" width="80" alt="InTouch Logo" />
  <h1>InTouch Engine</h1>
  <p><em>Autonomous WhatsApp Relationship Management System</em></p>
  
  [![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
  [![Prisma](https://img.shields.io/badge/Prisma-ORM-1B222D?logo=prisma)](https://www.prisma.io/)
  [![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker)](https://www.docker.com/)
</div>

---

## 💡 Philosophy & The "Why"

In a fast-paced world, keeping in touch with friends, family, and professional contacts often falls through the cracks. **InTouch** was built to solve the modern dilemma of maintaining relationships at scale without feeling artificial. 

It is an **autonomous engine** that lives on your server, monitors your communication frequencies, and proactively bridges the gap when you've lost touch. It doesn't just blast promotional messages—it's designed to simulate genuine, periodic check-ins based on configurable timelines, ensuring your network remains warm and engaged.

## ✨ Key Features

- **🤖 Autonomous Engine:** Background cron jobs automatically scan for contacts who need a check-in.
- **📱 WhatsApp Integration:** Headless WhatsApp Web injection using system Chromium for native message delivery.
- **📊 Command Dashboard:** A beautiful, glassmorphic UI to monitor active tunnels, review message logs, and manage contacts.
- **🛡️ Secure & Local:** Everything runs on your machine. Data is stored locally via SQLite, and sessions are encrypted.
- **🐳 Production-Ready:** Fully Dockerized with optimized shared-memory constraints to prevent Puppeteer/Chromium crashes.

## 🏗️ Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Styling:** Tailwind CSS + Framer Motion (Glassmorphism UI)
- **Database:** SQLite with Prisma ORM
- **Engine:** `whatsapp-web.js` + Puppeteer Core
- **Containerization:** Docker & Docker Compose

---

## 🚀 Getting Started

There are two ways to run InTouch: via Docker (Recommended for production) or Local Development.

### 1. Prerequisites
- [Node.js 20+](https://nodejs.org/) (If running locally)
- [Docker & Docker Compose](https://www.docker.com/) (Recommended)
- A WhatsApp account on your mobile phone to scan the initial QR Code.

### 2. Environment Setup

Clone the repository and create your environment file:

```bash
cp .env.example .env
```

Ensure your `.env` contains the required keys:
```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_URL="file:./data/db.sqlite"
WA_SESSION_PATH="./data/wa-session"
DASHBOARD_PIN="0000" # Change this to a secure 4-digit PIN!
```

### 3. Running with Docker (Recommended)

Running the engine in Docker isolates the Chromium environment and ensures 24/7 uptime without interrupting your daily work.

```bash
# Build and start the container in detached mode
docker-compose up -d --build

# View the logs to monitor the startup process
docker-compose logs -f
```

### 4. Running Locally (Development)

If you wish to modify the code or run the engine directly on your OS:

```bash
# Install dependencies
npm install

# Push the database schema to your local SQLite file
npx prisma db push

# Start the Next.js development server
npm run dev
```

---

## 🕹️ Usage & Bootstrapping

1. **Access the Dashboard:** Open `http://localhost:3000` in your browser.
2. **Unlock:** Enter your `DASHBOARD_PIN` (default: `0000`).
3. **Link Device:** The system will display a "WhatsApp Engine: Action Required" banner. Click to reveal the QR code and scan it using your phone's WhatsApp (Linked Devices).
4. **Active Tunnel:** Once authenticated, the banner will glow green indicating an "Active Tunnel". The engine is now running!
5. **Add Contacts:** Navigate to the **Contacts** tab to add people you want the system to keep in touch with.

---

## ⚠️ Important Disclaimer

*InTouch relies on unofficial, reverse-engineered WhatsApp Web APIs (`whatsapp-web.js`). WhatsApp/Meta strictly prohibits automated messaging without the official Cloud API. Using this tool for spam, bulk marketing, or aggressive messaging will likely result in your WhatsApp number being permanently banned.*

*Use this tool responsibly, set reasonable rate limits, and use it only for maintaining genuine personal or professional relationships.*

---
<div align="center">
  <i>Built with ❤️ for keeping the world connected.</i>
</div>
