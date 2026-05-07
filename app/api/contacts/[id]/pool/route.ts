import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";

// GET /api/contacts/[id]/pool
// Returns the personal pool assignments for this contact
export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const pool = await db.contactMessage.findMany({
      where: { contactId: params.id },
      include: { message: true }
    });
    return NextResponse.json(pool);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/contacts/[id]/pool
// Assigns a message to the contact's personal pool
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const { messageId } = await request.json();
    if (!messageId) return NextResponse.json({ error: "messageId is required" }, { status: 400 });

    const assignment = await db.contactMessage.create({
      data: {
        contactId: params.id,
        messageId
      }
    });
    return NextResponse.json(assignment);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/contacts/[id]/pool?messageId=XXX
// Removes a message from the contact's personal pool
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const messageId = searchParams.get("messageId");
    
    if (!messageId) {
      return NextResponse.json({ error: "messageId query param required" }, { status: 400 });
    }

    await db.contactMessage.delete({
      where: {
        contactId_messageId: {
          contactId: params.id,
          messageId: messageId
        }
      }
    });
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
