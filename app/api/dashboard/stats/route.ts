import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";
import { ContactStatus, LogType } from "@/src/types";

// Force dynamic to prevent caching the stats
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [totalContacts, escalatedContacts, messagesSentThisWeek, nextPendingMessage] = await Promise.all([
      db.contact.count(),
      db.contact.count({ where: { status: ContactStatus.ESCALATED } }),
      db.messageLog.count({
        where: {
          type: LogType.AUTO_MESSAGE,
          createdAt: {
            // Last 7 days
            gte: new Date(new Date().setDate(new Date().getDate() - 7))
          }
        }
      }),
      db.scheduledSend.findFirst({
        orderBy: { scheduledAt: "asc" },
        include: { contact: true }
      })
    ]);

    return NextResponse.json({
      totalContacts,
      escalatedContacts,
      messagesSentThisWeek,
      nextPendingMessage
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
