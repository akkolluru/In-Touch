import { getEngine } from "@/src/engine";

// Force dynamic so Next.js doesn't buffer/cache the SSE stream
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const encoder = new TextEncoder();

  let isClosed = false;
  let keepAlive: ReturnType<typeof setInterval>;

  // Graceful Exit
  const cleanup = () => {
    if (isClosed) return;
    isClosed = true;
    clearInterval(keepAlive);
    try {
      writer.close();
    } catch (e) {
      // Ignore if already closed
    }
  };

  // Abort Controller listener
  request.signal.addEventListener("abort", () => {
    cleanup();
  });

  const pushEvent = async (event: string, data: any) => {
    if (isClosed) return;
    try {
      // Try/Catch Writes
      await writer.write(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    } catch (err) {
      cleanup();
    }
  };

  try {
    const engine = getEngine();

    await pushEvent("status", engine.whatsapp.getConnectionStatus());

    const currentQr = engine.whatsapp.getQRCode();
    if (currentQr) {
      await pushEvent("qr", { qr: currentQr });
    }

    const onQR = (qr: string) => pushEvent("qr", { qr });
    const onDisconnect = (reason: string) => {
      pushEvent("disconnected", { reason, timestamp: new Date().toISOString() });
      pushEvent("status", { connected: false });
    };

    engine.whatsapp.onQRRefresh(onQR);
    engine.whatsapp.onDisconnect(onDisconnect);
  } catch (err) {
    await pushEvent("error", { message: "Engine not ready" });
    cleanup();
  }

  // Heartbeat to prevent Docker network timeouts
  keepAlive = setInterval(async () => {
    if (isClosed) return;
    try {
      await writer.write(encoder.encode(`: heartbeat\n\n`));
    } catch (err) {
      cleanup();
    }
  }, 15000);

  // Proper Headers
  return new Response(stream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    },
  });
}
