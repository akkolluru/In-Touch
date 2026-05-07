import { db } from "../lib/db";
import { createChildLogger } from "../lib/logger";

const log = createChildLogger("MessageService");

export class MessageService {
  static async list(globalOnly = false) {
    log.info({ globalOnly }, "Listing messages");
    return await db.message.findMany({
      where: globalOnly ? { isGlobal: true } : undefined,
      orderBy: { createdAt: "desc" },
    });
  }

  static async create(content: string, isGlobal = true) {
    log.info({ content, isGlobal }, "Creating new message");
    return await db.message.create({
      data: { content, isGlobal },
    });
  }

  static async delete(id: string) {
    log.info({ messageId: id }, "Deleting message");
    await db.message.delete({
      where: { id },
    });
    return { success: true };
  }

  static async assignToContact(contactId: string, messageId: string) {
    log.info({ contactId, messageId }, "Assigning message to contact pool");
    return await db.contactMessage.create({
      data: { contactId, messageId },
    });
  }

  static async removeFromContact(contactId: string, messageId: string) {
    log.info({ contactId, messageId }, "Removing message from contact pool");
    await db.contactMessage.delete({
      where: { contactId_messageId: { contactId, messageId } },
    });
    return { success: true };
  }
}
