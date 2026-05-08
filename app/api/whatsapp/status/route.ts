import { NextResponse } from "next/server";
import { getEngine } from "@/src/engine";

// Force Next.js to dynamically render this route instead of caching it
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const engine = getEngine();
    
    if (!engine.whatsapp.isReady()) {
       return NextResponse.json({ status: "booting", connected: false });
    }

    const { connected, phone } = engine.whatsapp.getConnectionStatus();
    const qr = engine.whatsapp.getQRCode();

    if (connected) {
      return NextResponse.json({ status: "connected", connected: true, phone });
    } else if (qr) {
      return NextResponse.json({ status: "qr", connected: false, qr });
    } else {
      return NextResponse.json({ status: "disconnected", connected: false });
    }

  } catch (err: any) {
    return NextResponse.json(
      { status: "booting", connected: false, error: err.message },
      { status: 503 }
    );
  }
}

