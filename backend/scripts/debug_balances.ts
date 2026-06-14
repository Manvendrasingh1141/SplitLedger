import { PrismaClient } from '@prisma/client';
import { calculateBalances } from '../src/engine/balanceEngine';

const prisma = new PrismaClient();

async function check() {
  const groups = await prisma.group.findMany();
  const groupId = groups[0].id;

  const groupMembers = await prisma.groupMember.findMany({
    where: { groupId },
    include: { user: { select: { name: true } } },
  });

  const members = groupMembers.map((m) => ({
    userId: m.userId,
    name: m.user.name,
    joinedAt: m.joinedAt,
    leftAt: m.leftAt,
  }));

  const expensesData = await prisma.expense.findMany({
    where: { groupId },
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
    where: { groupId },
  });

  const settlements = settlementsData.map(s => ({
    payerId: s.payerId,
    payeeId: s.payeeId,
    amount: s.amount
  }));

  const result = calculateBalances(members, expenses, settlements);
  console.log("Raw Members:", members.length);
  console.log("Raw Expenses:", expenses.length);
  console.log("Raw Settlements:", settlements.length);
  console.dir(result, { depth: null });
}

check().catch(console.error).finally(() => prisma.$disconnect());
