import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function clean() {
  const allMembers = await prisma.groupMember.findMany({
    where: { leftAt: null }
  });

  const seen = new Set<string>();
  let deleted = 0;

  for (const m of allMembers) {
    const key = `${m.groupId}_${m.userId}`;
    if (seen.has(key)) {
      await prisma.groupMember.delete({ where: { id: m.id } });
      deleted++;
    } else {
      seen.add(key);
    }
  }

  console.log(`Deleted ${deleted} duplicate active members`);
}

clean().catch(console.error).finally(() => prisma.$disconnect());
