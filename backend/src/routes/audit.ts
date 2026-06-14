import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// GET /api/audit
router.get('/', async (req: AuthRequest, res) => {
  try {
    const { entityType, entityId } = req.query;
    const logs = await prisma.auditLog.findMany({
      where: {
        entityType: entityType as string,
        entityId: entityId as string,
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

export default router;
