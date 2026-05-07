import { NextResponse } from "next/server";
import { ContactService } from "@/src/services/contact.service";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    
    if (body.action === "pause") {
      const updated = await ContactService.pause(params.id, body.paused);
      return NextResponse.json(updated);
    } 
    
    if (body.action === "resetEscalation") {
      const updated = await ContactService.resetEscalation(params.id);
      return NextResponse.json(updated);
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
