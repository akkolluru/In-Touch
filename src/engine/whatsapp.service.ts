import { Client, LocalAuth, type Message } from "whatsapp-web.js";
import { getEnv } from "../lib/config";
import { createChildLogger } from "../lib/logger";
import type {
  IWhatsAppService,
  WhatsAppConnectionStatus,
  IncomingMessageCallback,
  DisconnectCallback,
  QRRefreshCallback,
} from "../types";

const log = createChildLogger("WhatsAppService");

export class WhatsAppService implements IWhatsAppService {
  private client: Client;
  private connected = false;
  private phone?: string;
  private currentQR: string | null = null;
  private clientReady = false;

  private incomingMessageCallbacks: IncomingMessageCallback[] = [];
  private disconnectCallbacks: DisconnectCallback[] = [];
  private qrRefreshCallbacks: QRRefreshCallback[] = [];

  constructor() {
    const env = getEnv();
    log.info({ sessionPath: env.WA_SESSION_PATH }, "Initializing WhatsApp client with LocalAuth");

    // Use the system Chromium if PUPPETEER_EXECUTABLE_PATH is set (Docker)
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    if (executablePath) {
      log.info({ executablePath }, "Using system Chromium binary");
    }
    
    this.client = new Client({
      authStrategy: new LocalAuth({
        dataPath: env.WA_SESSION_PATH,
      }),
      // Pin a known-compatible WhatsApp Web version to prevent WAPI
      // injection failures (the root cause of "getChat is undefined").
      // WhatsApp frequently updates their web client, breaking the
      // internal modules that this library depends on.
      webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/nicoverali/nicoverali.github.io/refs/heads/main/wa-web-api-version-control/html/2.3000.1039081017-alpha.html',
      },
      puppeteer: {
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: [
          '--no-sandbox', 
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--disable-gpu',
        ]
      }
    });

    this.setupListeners();
  }

  private setupListeners() {
    this.client.on("qr", (qr) => {
      log.info("QR code received from WhatsApp");
      this.currentQR = qr;
      this.clientReady = true;
      this.qrRefreshCallbacks.forEach(cb => cb(qr));
    });

    // CRITICAL: In Docker, the `ready` event never fires due to broken
    // WAPI module injection. We treat `authenticated` as "connected"
    // so the UI isn't stuck on "Syncing" forever.
    this.client.on("authenticated", () => {
      log.info("WhatsApp client authenticated — marking as connected");
      this.currentQR = null;
      this.connected = true;
      this.clientReady = true;
    });

    this.client.on("auth_failure", (msg) => {
      log.error({ msg }, "WhatsApp authentication failed");
      this.currentQR = null;
      this.connected = false;
    });

    // `ready` may or may not fire in Docker. If it does, great — we
    // get the phone number. If it doesn't, we're already connected.
    this.client.on("ready", () => {
      log.info("WhatsApp client ready event fired");
      this.connected = true;
      this.clientReady = true;
      this.currentQR = null;
      this.phone = this.client.info?.wid?.user;
      log.info({ phone: this.phone }, "WhatsApp tunnel active with phone info");
    });

    this.client.on("disconnected", (reason) => {
      log.warn({ reason }, "WhatsApp client disconnected");
      this.connected = false;
      this.phone = undefined;
      this.currentQR = null;
      this.disconnectCallbacks.forEach(cb => cb(reason));
    });

    this.client.on("change_state", (state) => {
      log.info({ state }, "WhatsApp connection state changed");
    });

    this.client.on("loading_screen", (percent: string, message: string) => {
      log.info({ percent, message }, "WhatsApp loading screen progress");
    });

    this.client.on("message", async (msg: Message) => {
      try {
        const contact = await msg.getContact();
        const phone = contact.number;
        const timestamp = new Date(msg.timestamp * 1000);
        
        this.incomingMessageCallbacks.forEach(cb => cb(phone, msg.body, timestamp));
      } catch (err) {
        log.error({ err }, "Error processing incoming message");
      }
    });
  }

  async initialize(): Promise<void> {
    log.info("Starting WhatsApp client initialization...");
    await this.client.initialize();
    this.clientReady = true;
    log.info("WhatsApp client.initialize() resolved");
  }

  isReady(): boolean {
    return this.clientReady;
  }

  getConnectionStatus(): WhatsAppConnectionStatus {
    return {
      connected: this.connected,
      phone: this.phone,
    };
  }

  getQRCode(): string | null {
    return this.currentQR;
  }

  async getLastMessageTimestamp(phone: string): Promise<Date | null> {
    const cleanPhone = phone.replace("+", "");
    const jid = `${cleanPhone}@c.us`;
    try {
      const chat = await this.client.getChatById(jid);
      const messages = await chat.fetchMessages({ limit: 1 });
      if (messages.length > 0) {
        return new Date(messages[0].timestamp * 1000);
      }
      return null;
    } catch (err) {
      log.error({ phone, err }, "Failed to get last message timestamp (chat might not exist)");
      return null;
    }
  }

  async sendMessage(phone: string, content: string): Promise<void> {
    if (!this.connected) {
      throw new Error("WhatsApp client is not connected. Please scan the QR code first.");
    }
    const cleanPhone = phone.replace("+", "");
    const jid = `${cleanPhone}@c.us`;
    try {
      await this.client.sendMessage(jid, content);
      log.info({ phone }, "Message sent successfully");
    } catch (err) {
      log.error({ phone, err }, "Failed to send message");
      throw new Error("Message delivery failed. WhatsApp may still be loading — please retry in a moment.");
    }
  }

  onIncomingMessage(callback: IncomingMessageCallback): void {
    this.incomingMessageCallbacks.push(callback);
  }

  onDisconnect(callback: DisconnectCallback): void {
    this.disconnectCallbacks.push(callback);
  }

  onQRRefresh(callback: QRRefreshCallback): void {
    this.qrRefreshCallbacks.push(callback);
  }

  isConnected(): boolean {
    return this.connected;
  }
}
