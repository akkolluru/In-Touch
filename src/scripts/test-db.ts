// =============================================================================
// InTouch — Database Connection Test
// Verifies that the database is alive and the schema is applied.
// Run: npx tsx src/scripts/test-db.ts
// =============================================================================

import { db } from "../lib/db";

async function main() {
  console.log("🔌 Testing database connection...\n");

  // 1. Raw connectivity check — SELECT 1
  try {
    const result = await db.$queryRawUnsafe<[{ result: number }]>(
      "SELECT 1 as result"
    );
    console.log("✅ SELECT 1 returned:", result[0].result);
  } catch (error) {
    console.error("❌ Database connection failed:", error);
    process.exit(1);
  }

  // 2. Verify schema is applied — check all tables exist
  try {
    const tables = await db.$queryRawUnsafe<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '_prisma%' AND name NOT LIKE 'sqlite%' ORDER BY name"
    );
    const tableNames = tables.map((t) => t.name);
    console.log("✅ Tables found:", tableNames.join(", "));

    const expectedTables = [
      "Contact",
      "ContactMessage",
      "Message",
      "MessageLog",
      "ScheduledSend",
      "Setting",
    ];

    const missing = expectedTables.filter((t) => !tableNames.includes(t));
    if (missing.length > 0) {
      console.warn(
        `\n⚠️  Missing tables: ${missing.join(", ")}\n` +
          `   Run: npx prisma migrate dev --name init`
      );
    } else {
      console.log("✅ All expected tables are present");
    }
  } catch (error) {
    console.error("❌ Schema check failed:", error);
    process.exit(1);
  }

  // 3. Quick row counts
  try {
    const contacts = await db.contact.count();
    const messages = await db.message.count();
    const settings = await db.setting.count();
    console.log(
      `\n📊 Row counts: ${contacts} contacts, ${messages} messages, ${settings} settings`
    );
  } catch (error) {
    console.error("❌ Row count query failed:", error);
    process.exit(1);
  }

  console.log("\n🎉 Database is alive and healthy!\n");
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error("💥 Unexpected error:", error);
  await db.$disconnect();
  process.exit(1);
});
