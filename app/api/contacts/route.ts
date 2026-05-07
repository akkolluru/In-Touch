import { NextResponse } from "next/server";
import { ContactService } from "@/src/services/contact.service";
import type { CreateContactRequest } from "@/src/types";

export async function GET() {
  try {
    const contacts = await ContactService.list();
    return NextResponse.json(contacts);
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch contacts", details: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: CreateContactRequest = await request.json();
    if (!body.name || !body.phone) {
      return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
    }
    
    // Quick and dirty E.164 normalization for Indian numbers if not provided
    let phone = body.phone.trim();
    if (phone.length === 10 && !phone.startsWith("+")) {
      phone = `+91${phone}`;
    } else if (!phone.startsWith("+")) {
      phone = `+${phone}`;
    }

    const contact = await ContactService.create(body.name, phone);
    return NextResponse.json(contact, { status: 201 });
  } catch (err: any) {
    // Check for Prisma unique constraint violation
    if (err.code === "P2002") {
      return NextResponse.json({ error: "A contact with this phone number already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create contact", details: err.message }, { status: 500 });
  }
}
