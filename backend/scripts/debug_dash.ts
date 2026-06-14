import { PrismaClient } from '@prisma/client';
import { calculateBalances } from '../src/engine/balanceEngine';

const prisma = new PrismaClient();

async function check() {
  const userId = '917fe414-f257-4e27-8f83-6e738877aced'; // Manvendra's ID from earlier
  
  const groups = await prisma.group.findMany({
    where: { members: { some: { userId } } },
    include: {
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
      _count: { select: { expenses: true } },
    },
    orderBy: { createdAt: 'desc' }
  });

  console.log("Groups found:", groups.length);

  let owed = 0;
  let owing = 0;

  for (const group of groups) {
    const groupMembers = await prisma.groupMember.findMany({
      where: { groupId: group.id },
      include: { user: { select: { name: true } } },
    });

    const members = groupMembers.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
    }));

    const expensesData = await prisma.expense.findMany({
      where: { groupId: group.id },
      include: { splits: true },
    });

    const expenses = expensesData.map(e => ({
      id: e.id,
      date: e.date,
      amountInr: e.amountInr,
      paidById: e.paidById,
      splits: e.splits.map(s => ({
        userId: s.userId,
        shareAmount: s.shareAmount
      }))
    }));

    const settlementsData = await prisma.settlement.findMany({
      where: { groupId: group.id },
    });

    const settlements = settlementsData.map(s => ({
      payerId: s.payerId,
      payeeId: s.payeeId,
      amount: s.amount
    }));

    const result = calculateBalances(members, expenses, settlements);
    const userBal = result.memberBalances.find((m: any) => m.userId === userId);
    
    console.log(`Group ${group.id} userBal:`, userBal);
    if (userBal) {
      if (userBal.net > 0) owed += userBal.net;
      else if (userBal.net < 0) owing += Math.abs(userBal.net);
    }
  }

  console.log("Total Owed:", owed);
  console.log("Total Owing:", owing);
}

check().catch(console.error).finally(() => prisma.$disconnect());
