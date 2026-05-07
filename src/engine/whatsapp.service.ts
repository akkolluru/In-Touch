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

  private incomingMessageCallbacks: IncomingMessageCallback[] = [];
  private disconnectCallbacks: DisconnectCallback[] = [];
  private qrRefreshCallbacks: QRRefreshCallback[] = [];

  constructor() {
    const env = getEnv();
    log.info({ sessionPath: env.WA_SESSION_PATH }, "Initializing WhatsApp client with LocalAuth");
    
    this.client = new Client({
      authStrategy: new LocalAuth({
        dataPath: env.WA_SESSION_PATH,
      }),
      puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      }
    });

    this.setupListeners();
  }

  private setupListeners() {
    this.client.on("qr", (qr) => {
      log.info("QR code received from WhatsApp");
      this.currentQR = qr;
      this.qrRefreshCallbacks.forEach(cb => cb(qr));
    });

    this.client.on("ready", () => {
      log.info("WhatsApp client is ready and authenticated!");
      this.connected = true;
      this.currentQR = null;
      this.phone = this.client.info?.wid?.user;
    });

    this.client.on("disconnected", (reason) => {
      log.warn({ reason }, "WhatsApp client disconnected");
      this.connected = false;
      this.phone = undefined;
      this.currentQR = null;
      this.disconnectCallbacks.forEach(cb => cb(reason));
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
    // Format E.164 phone to WhatsApp JID format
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
      throw new Error("WhatsApp client is not connected");
    }
    const cleanPhone = phone.replace("+", "");
    const jid = `${cleanPhone}@c.us`;
    try {
      await this.client.sendMessage(jid, content);
      log.info({ phone }, "Message sent successfully");
    } catch (err) {
      log.error({ phone, err }, "Failed to send message");
      throw err;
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
