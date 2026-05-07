import { createTransport, Transporter } from "nodemailer";
import { getEnv } from "../lib/config";
import { createChildLogger } from "../lib/logger";
import type { Contact, INotificationService } from "../types";

const log = createChildLogger("NotificationService");

export class NotificationService implements INotificationService {
  private transporter: Transporter;
  private from: string;
  private to: string;

  constructor() {
    const env = getEnv();
    this.from = `"InTouch 🤖" <${env.SMTP_USER}>`;
    this.to = env.NOTIFICATION_EMAIL;

    this.transporter = createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: false, // STARTTLS
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  private async sendEmail(subject: string, text: string): Promise<void> {
    if (!this.to) {
      log.warn("NOTIFICATION_EMAIL not set, skipping email dispatch");
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
        to: this.to,
        subject,
        text,
      });
      log.info({ subject, to: this.to }, "Email sent successfully");
    } catch (err) {
      log.error({ subject, err }, "Failed to send email notification");
    }
  }

  async sendMessageSentEmail(contact: Contact, content: string): Promise<void> {
    await this.sendEmail(
      `💬 Message sent to ${contact.name}`,
      `InTouch just sent an automated message to ${contact.name} (${contact.phone}):\n\n"${content}"\n\nThe silence timer has been reset.`
    );
  }

  async sendReplyNotification(contact: Contact): Promise<void> {
    await this.sendEmail(
      `🚨 Reply from ${contact.name}!`,
      `Great news! ${contact.name} (${contact.phone}) just replied to your message.\n\nTime to open WhatsApp and take over the conversation.`
    );
  }

  async sendEscalationEmail(contact: Contact): Promise<void> {
    await this.sendEmail(
      `⚠️ Escalation: Call ${contact.name}`,
      `${contact.name} (${contact.phone}) has not replied to your last 2 automated messages.\n\nThey have been marked as ESCALATED. You should probably give them a call.`
    );
  }

  async sendDisconnectAlert(reason: string): Promise<void> {
    await this.sendEmail(
      `🔌 WhatsApp Disconnected!`,
      `Your WhatsApp session has disconnected.\nReason: ${reason}\n\nAutomated messages are PAUSED. Please open the InTouch dashboard and re-link your device immediately.`
    );
  }

  async sendReconnectSuccess(): Promise<void> {
    await this.sendEmail(
      `✅ WhatsApp Reconnected`,
      `Your WhatsApp session is back online. Automated scheduling has resumed.`
    );
  }

  async sendReconnectFailure(): Promise<void> {
    await this.sendEmail(
      `❌ WhatsApp Reconnect FAILED`,
      `InTouch attempted to reconnect your session, but it failed. Manual action is required.`
    );
  }

  async sendSafetyFuseAlert(sent: number, limit: number): Promise<void> {
    await this.sendEmail(
      `🛑 SAFETY FUSE TRIGGERED`,
      `The daily automated message limit has been reached.\n\nSent today: ${sent}\nLimit: ${limit}\n\nAll further dispatching for today has been halted to protect your account.`
    );
  }
}
