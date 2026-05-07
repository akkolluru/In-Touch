import { initializeEngine } from "./engine";

export async function register() {
  // We only want to boot the engine in the Node.js runtime, not the Edge runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Wait for Next.js to finish booting before starting the heavy WhatsApp client
    // This prevents blocking the Next.js dev server startup.
    setTimeout(() => {
      initializeEngine().catch(console.error);
    }, 1000);
  }
}
