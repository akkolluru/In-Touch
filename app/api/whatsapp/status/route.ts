import { NextResponse } from "next/server";
import { getEngine } from "@/src/engine";
import type { WhatsAppStatusResponse } from "@/src/types";

// Force Next.js to dynamically render this route instead of caching it
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const engine = getEngine();
    const status: WhatsAppStatusResponse = engine.whatsapp.getConnectionStatus();
    return NextResponse.json(status);
  } catch (err: any) {
    // If engine is not initialized yet (e.g. during very early boot)
    return NextResponse.json(
      { connected: false, error: err.message },
      { status: 503 }
    );
  }
}
