// =============================================================================
// InTouch — WhatsApp Standalone Runner
// Starts the WhatsApp engine only so you can scan the QR code and link
// your phone to the LocalAuth session.
// Run: npx tsx src/scripts/start-wa.ts
// =============================================================================

import qrcode from "qrcode-terminal";
import { WhatsAppService } from "../engine/whatsapp.service";
import { logger } from "../lib/logger";

async function main() {
  logger.info("Initializing WhatsApp standalone runner...");

  const waService = new WhatsAppService();

  waService.onQRRefresh((qr) => {
    logger.info("Scan the QR code below to link your WhatsApp account:");
    qrcode.generate(qr, { small: true });
  });

  waService.onDisconnect((reason) => {
    logger.error({ reason }, "Client disconnected.");
    process.exit(1);
  });

  await waService.initialize();

  // Keep the process alive so WhatsApp can stay connected
  setInterval(() => {}, 1000 * 60 * 60);
}

main().catch((err) => {
  logger.error({ err }, "Fatal error");
  process.exit(1);
});
