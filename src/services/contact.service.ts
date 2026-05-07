import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";
import { ContactStatus, type ContactDetail } from "../types";

const log = createChildLogger("ContactService");

export class ContactService {
  static async list() {
    log.info("Listing all contacts");
    return await db.contact.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  static async getById(id: string): Promise<ContactDetail | null> {
    log.info({ contactId: id }, "Fetching contact details");
    return await db.contact.findUnique({
      where: { id },
      include: {
        messagePool: {
          include: { message: true },
        },
        logs: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        scheduledSend: true,
      },
    }) as ContactDetail | null;
  }

  static async create(name: string, phone: string) {
    log.info({ name, phone }, "Creating new contact");
    return await db.contact.create({
      data: { name, phone },
    });
  }

  static async update(id: string, data: { name?: string; phone?: string }) {
    log.info({ contactId: id, data }, "Updating contact");
    return await db.contact.update({
      where: { id },
      data,
    });
  }

  static async delete(id: string) {
    log.info({ contactId: id }, "Deleting contact");
    await db.contact.delete({
      where: { id },
    });
    return { success: true };
  }

  static async pause(id: string, paused: boolean) {
    const status = paused ? ContactStatus.PAUSED : ContactStatus.ACTIVE;
    log.info({ contactId: id, status }, "Toggling contact pause status");
    return await db.contact.update({
      where: { id },
      data: { status },
    });
  }

  static async resetEscalation(id: string) {
    log.info({ contactId: id }, "Resetting escalation status to ACTIVE");
    return await db.contact.update({
      where: { id },
      data: {
        status: ContactStatus.ACTIVE,
        unansweredCount: 0,
      },
    });
  }
}
