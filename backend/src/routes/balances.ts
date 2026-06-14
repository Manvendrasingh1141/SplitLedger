import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';
import { calculateBalances, MemberData, ExpenseData, SettlementData } from '../engine/balanceEngine';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// GET /api/groups/:id/balances
router.get('/groups/:id/balances', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { asOfDate } = req.query;

    const groupMembers = await prisma.groupMember.findMany({
      where: { groupId: id },
      include: { user: { select: { name: true } } },
    });

    const members: MemberData[] = groupMembers.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
    }));

    const expensesData = await prisma.expense.findMany({
      where: { groupId: id },
      include: { splits: true },
    });

    const expenses: ExpenseData[] = expensesData.map(e => ({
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
      where: { groupId: id },
    });

    const settlements: SettlementData[] = settlementsData.map(s => ({
      payerId: s.payerId,
      payeeId: s.payeeId,
      amount: s.amount
    }));

    const asOf = asOfDate ? new Date(asOfDate as string) : undefined;
    
    const result = calculateBalances(members, expenses, settlements, asOf);
    
    // Convert balances to preferredCurrency
    const preferredCurrency = req.user?.preferredCurrency || 'INR';
    if (preferredCurrency !== 'INR') {
      const { getConversionRate } = await import('../utils/currency');
      const rate = await getConversionRate('INR', preferredCurrency);
      
      result.memberBalances.forEach(b => { b.net = b.net * rate; });
      result.settlements.forEach(s => { 
        (s as any).baseAmount = s.amount;
        s.amount = s.amount * rate; 
      });
    } else {
      result.settlements.forEach(s => { 
        (s as any).baseAmount = s.amount;
      });
    }
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to calculate balances' });
  }
});

export default router;
