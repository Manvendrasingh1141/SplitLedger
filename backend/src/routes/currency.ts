import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// POST /api/currency/rate
router.post('/rate', async (req: AuthRequest, res) => {
  try {
    const { fromCode, rate } = req.body;
    const currencyRate = await prisma.currencyRate.create({
      data: {
        fromCode,
        toCode: 'INR',
        rate,
        recordedAt: new Date(),
      },
    });
    res.status(201).json(currencyRate);
  } catch (err) {
    res.status(500).json({ error: 'Failed to set currency rate' });
  }
});

// GET /api/currency/rates
router.get('/rates', async (req: AuthRequest, res) => {
  try {
    const rates = await prisma.currencyRate.findMany({
      orderBy: { recordedAt: 'desc' }
    });
    res.json(rates);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch currency rates' });
  }
});

export default router;
