import { NextResponse } from "next/server";
import { ContactService } from "@/src/services/contact.service";
import { getEngine } from "@/src/engine";
import { db } from "@/src/lib/db";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    
    if (body.action === "pause") {
      const updated = await ContactService.pause(params.id, body.paused);
      return NextResponse.json(updated);
    } 

    if (body.action === "edit") {
      const updated = await db.contact.update({
        where: { id: params.id },
        data: { name: body.name, phone: body.phone }
      });
      return NextResponse.json(updated);
    }
    
    if (body.action === "resetEscalation") {
      const updated = await ContactService.resetEscalation(params.id);
      return NextResponse.json(updated);
    }

    if (body.action === "testMessage") {
      try {
        const engine = getEngine();
        if (!engine || !engine.whatsapp) {
          return NextResponse.json({ error: "WhatsApp Engine not ready. Is it connected?" }, { status: 503 });
        }
        
        const contact = await ContactService.getById(params.id);
        if (!contact) {
          return NextResponse.json({ error: "Contact not found" }, { status: 404 });
        }
        
        await engine.whatsapp.sendMessage(contact.phone, "🛠️ Test connection successful! InTouch is actively monitoring this contact.");
        
        // Update the last activity date to right now so it registers as "active today"
        await db.contact.update({
          where: { id: contact.id },
          data: { lastActivityAt: new Date() }
        });
        
        return NextResponse.json({ success: true });
      } catch (engineErr: any) {
        return NextResponse.json({ error: engineErr.message }, { status: 503 });
      }
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: "Update failed", details: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    await ContactService.delete(params.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: "Delete failed", details: err.message }, { status: 500 });
  }
}
