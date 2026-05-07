import { NextResponse } from "next/server";
import { MessageService } from "@/src/services/message.service";

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    await MessageService.delete(params.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete message" }, { status: 500 });
  }
}
