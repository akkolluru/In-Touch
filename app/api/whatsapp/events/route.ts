import { getEngine } from "@/src/engine";

// Force dynamic so Next.js doesn't buffer/cache the SSE stream
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // We use a TransformStream to push data to the client
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  const encoder = new TextEncoder();
  const pushEvent = (event: string, data: any) => {
    writer.write(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
  };

  try {
    const engine = getEngine();

    // 1. Send initial status immediately on connect
    pushEvent("status", engine.whatsapp.getConnectionStatus());

    // 2. Send QR if there is one currently pending
    const currentQr = engine.whatsapp.getQRCode();
    if (currentQr) {
      pushEvent("qr", { qr: currentQr });
    }

    // 3. Register listeners
    const onQR = (qr: string) => pushEvent("qr", { qr });
    const onDisconnect = (reason: string) => {
      pushEvent("disconnected", { reason, timestamp: new Date().toISOString() });
      pushEvent("status", { connected: false });
    };

    engine.whatsapp.onQRRefresh(onQR);
    engine.whatsapp.onDisconnect(onDisconnect);

    // Also listen to internal Next.js Request close to clean up if possible
    // Note: Next.js App Router doesn't give us a direct "on close" event on the Request
    // in Edge/Node standard Request APIs easily, so we rely on the client keeping the connection open.
    // If the client disconnects, writer.write() will eventually throw and we catch it below.

  } catch (err) {
    // Engine might not be ready
    pushEvent("error", { message: "Engine not ready" });
    writer.close();
  }

  // Keep alive ping every 15s to prevent timeouts
  const keepAlive = setInterval(() => {
    writer.write(encoder.encode(`:\n\n`)).catch(() => clearInterval(keepAlive));
  }, 15000);

  return new Response(stream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
