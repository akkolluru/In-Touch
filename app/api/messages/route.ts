import { NextResponse } from "next/server";
import { MessageService } from "@/src/services/message.service";

export async function GET() {
  try {
    const messages = await MessageService.list(true); // global only
    return NextResponse.json(messages);
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }
    const message = await MessageService.create(body.content, true);
    return NextResponse.json(message, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to create message" }, { status: 500 });
  }
}
