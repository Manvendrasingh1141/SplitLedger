import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// GET /api/groups/:id/expenses
router.get('/groups/:id/expenses', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { startDate, endDate, page = 1, limit = 50 } = req.query;

    const whereClause: any = { groupId: id };
    if (startDate || endDate) {
      whereClause.date = {};
      if (startDate) whereClause.date.gte = new Date(startDate as string);
      if (endDate) whereClause.date.lte = new Date(endDate as string);
    }

    const expenses = await prisma.expense.findMany({
      where: whereClause,
      include: {
        paidBy: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    let mappedExpenses = expenses.map(e => ({ ...e, convertedAmount: Number(e.amountInr) }));

    const preferredCurrency = req.user?.preferredCurrency || 'INR';
    if (preferredCurrency !== 'INR') {
      const { getConversionRate } = await import('../utils/currency');
      const rate = await getConversionRate('INR', preferredCurrency);
      mappedExpenses = mappedExpenses.map(e => ({
        ...e,
        convertedAmount: Number(e.amountInr) * rate
      }));
    }

    const total = await prisma.expense.count({ where: whereClause });

    res.json({ expenses: mappedExpenses, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

// POST /api/groups/:id/expenses
router.post('/groups/:id/expenses', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { paidById, amount, currency, description, date, splitType, splits } = req.body;
    
    let amountInr = amount;
    let rate = 1;
    if (currency !== 'INR') {
      const rateObj = await prisma.currencyRate.findFirst({
        where: { fromCode: currency, toCode: 'INR' },
        orderBy: { recordedAt: 'desc' }
      });
      if (rateObj) {
        rate = Number(rateObj.rate);
        amountInr = Number(amount) * rate;
      }
    }

    const expense = await prisma.expense.create({
      data: {
        groupId: id,
        paidById,
        amount,
        currency: currency || 'INR',
        amountInr,
        description,
        date: new Date(date),
        splitType,
        splits: {
          create: splits.map((s: any) => ({
            userId: s.userId,
            shareAmount: s.shareAmount ? Number(s.shareAmount) * rate : null,
            sharePct: s.sharePct,
            shareUnits: s.shareUnits,
          })),
        },
      },
      include: { splits: true },
    });

    res.status(201).json(expense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create expense' });
  }
});

// GET /api/expenses/:id
router.get('/expenses/:id', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const expense = await prisma.expense.findUnique({
      where: { id },
      include: {
        splits: { include: { user: { select: { id: true, name: true } } } },
        paidBy: { select: { id: true, name: true } },
      },
    });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    res.json(expense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch expense' });
  }
});

// PATCH /api/expenses/:id
router.patch('/expenses/:id', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { description, amount, splits } = req.body;

    const expense = await prisma.expense.update({
      where: { id },
      data: {
        description,
        amount,
        ...(splits && {
          splits: {
            deleteMany: {},
            create: splits.map((s: any) => ({
              userId: s.userId,
              shareAmount: s.shareAmount,
              sharePct: s.sharePct,
              shareUnits: s.shareUnits,
            })),
          }
        })
      },
      include: { splits: true },
    });
    res.json(expense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

// DELETE /api/expenses/:id
router.delete('/expenses/:id', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const expense = await prisma.expense.findUnique({ where: { id }, include: { splits: { include: { user: true } } } });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });

    // Check if Meera is involved
    const hasMeera = expense.splits.some(s => s.user.email === 'meera@flat.com') || (await prisma.user.findUnique({ where: { id: expense.paidById } }))?.email === 'meera@flat.com';

    await prisma.auditLog.create({
      data: {
        entityType: 'expense',
        entityId: id,
        action: 'DELETE',
        before: expense as any,
        performedBy: req.user!.id,
        approved: hasMeera ? false : true,
      }
    });

    if (hasMeera) {
      return res.status(202).json({ message: 'Delete requested. Requires Meera approval.' });
    }

    await prisma.expenseSplit.deleteMany({ where: { expenseId: id } });
    await prisma.expense.delete({ where: { id } });
    
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});

export default router;
