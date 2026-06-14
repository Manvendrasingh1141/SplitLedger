import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// GET /api/groups/:id/settlements
router.get('/groups/:id/settlements', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const settlements = await prisma.settlement.findMany({
      where: { groupId: id },
      include: {
        payer: { select: { id: true, name: true } },
        payee: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' }
    });
    res.json(settlements);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settlements' });
  }
});

// POST /api/groups/:id/settlements
router.post('/groups/:id/settlements', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { payerId, payeeId, amount, date, note } = req.body;

    const settlement = await prisma.settlement.create({
      data: {
        groupId: id,
        payerId,
        payeeId,
        amount,
        date: new Date(date),
        note,
      },
    });

    res.status(201).json(settlement);
  } catch (err) {
    res.status(500).json({ error: 'Failed to record settlement' });
  }
});

// GET /api/settlements (All settlements for the user)
router.get('/settlements', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const settlements = await prisma.settlement.findMany({
      where: {
        OR: [
          { payerId: userId },
          { payeeId: userId }
        ]
      },
      include: {
        payer: { select: { id: true, name: true } },
        payee: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } }
      },
      orderBy: { date: 'desc' }
    });
    res.json(settlements);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user settlements' });
  }
});

export default router;
