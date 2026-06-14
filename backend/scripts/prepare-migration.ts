import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Preparing database for new schema constraints...');

  // 1. Deduplicate Group Names
  const groups = await prisma.group.findMany({
    orderBy: { createdAt: 'asc' }
  });

  const nameCounts: Record<string, number> = {};
  for (const group of groups) {
    const originalName = group.name;
    if (nameCounts[originalName]) {
      const count = nameCounts[originalName];
      const newName = `${originalName} (${count})`;
      console.log(`Renaming duplicate group "${originalName}" to "${newName}"`);
      await prisma.group.update({
        where: { id: group.id },
        data: { name: newName }
      });
      nameCounts[originalName]++;
    } else {
      nameCounts[originalName] = 1;
    }
  }
  console.log('Group names deduplicated.');

  // 2. Assign initial admins
  for (const group of groups) {
    const members = await prisma.groupMember.findMany({
      where: { groupId: group.id },
      orderBy: { joinedAt: 'asc' }
    });

    if (members.length > 0) {
      const firstMember = members[0];
      await prisma.groupMember.update({
        where: { id: firstMember.id },
        data: { isAdmin: true }
      });
      console.log(`Assigned admin role to member ${firstMember.userId} for group ${group.name}`);
    }
  }
  console.log('Initial admins assigned.');

  console.log('Preparation complete. Safe to run Prisma migrate now.');
}

main()
  .catch(e => {
    console.error(e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
