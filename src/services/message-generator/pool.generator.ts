import { db } from "../../lib/db";
import { createChildLogger } from "../../lib/logger";
import type { Contact, GeneratedMessage, IMessageGenerator } from "../../types";

const log = createChildLogger("PoolMessageGenerator");

export class PoolMessageGenerator implements IMessageGenerator {
  async generate(contact: Contact, recentChats: string[]): Promise<GeneratedMessage> {
    log.info({ contactId: contact.id }, "Generating message from pool");

    // 1. Fetch contact's personal message pool
    const personalPool = await db.contactMessage.findMany({
      where: { contactId: contact.id },
      include: { message: true },
    });

    let pool = personalPool.map((cm) => cm.message);

    // 2. If personal pool is empty, fall back to global pool
    if (pool.length === 0) {
      log.debug({ contactId: contact.id }, "Personal pool empty, falling back to global pool");
      pool = await db.message.findMany({
        where: { isGlobal: true },
      });
    }

    // 3. Exclude the last message sent to this contact to prevent back-to-back repeats
    if (contact.lastMessageIdSent) {
      pool = pool.filter((msg) => msg.id !== contact.lastMessageIdSent);
    }

    if (pool.length === 0) {
      log.warn({ contactId: contact.id }, "No messages available in pool after filtering!");
      throw new Error(`No available messages for contact ${contact.id}`);
    }

    // 4. Pick a random message
    const randomIndex = Math.floor(Math.random() * pool.length);
    const selectedMessage = pool[randomIndex];

    log.info(
      { contactId: contact.id, messageId: selectedMessage.id },
      "Successfully selected random message"
    );

    return {
      content: selectedMessage.content,
      messageId: selectedMessage.id,
      source: "pool",
    };
  }
}
