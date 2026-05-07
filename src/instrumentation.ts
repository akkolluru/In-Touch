export async function register() {
  // We only want to boot the engine in the Node.js runtime, not the Edge runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Dynamically import to prevent Webpack from statically bundling Node native
    // modules (like puppeteer/whatsapp-web.js) into the Edge runtime build.
    const { initializeEngine } = await import("./engine");
    
    // Wait for Next.js to finish booting before starting the heavy WhatsApp client
    setTimeout(() => {
      initializeEngine().catch(console.error);
    }, 1000);
  }
}
