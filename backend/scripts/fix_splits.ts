import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fix() {
  const expenses = await prisma.expense.findMany({
    where: { currency: { not: 'INR' } },
    include: { splits: true }
  });

  let fixed = 0;
  for (const exp of expenses) {
    const rateObj = await prisma.currencyRate.findFirst({
      where: { fromCode: exp.currency, toCode: 'INR' },
      orderBy: { recordedAt: 'desc' }
    });
    if (!rateObj) continue;
    const rate = Number(rateObj.rate);

    for (const split of exp.splits) {
      // Check if it's already converted by comparing split * rate to amountInr roughly
      // Actually, if it's an old bad expense, shareAmount is ~ amount / splits.length
      const originalShare = Number(split.shareAmount);
      const expectedOriginal = Number(exp.amount) / exp.splits.length;
      
      // If it looks like an unconverted share, convert it!
      if (Math.abs(originalShare - expectedOriginal) < 0.1) {
        await prisma.expenseSplit.update({
          where: { id: split.id },
          data: { shareAmount: originalShare * rate }
        });
        fixed++;
      }
    }
  }
  console.log(`Fixed ${fixed} bad expense splits`);
}

fix().catch(console.error).finally(() => prisma.$disconnect());
