import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== Backdating Contacts ===");
  
  // Set time to 8 days ago
  const eightDaysAgo = new Date();
  eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);

  const result = await prisma.contact.updateMany({
    where: {
      status: "ACTIVE"
    },
    data: {
      lastActivityAt: eightDaysAgo
    }
  });

  console.log(`Successfully backdated ${result.count} active contacts to 8 days ago.`);
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
