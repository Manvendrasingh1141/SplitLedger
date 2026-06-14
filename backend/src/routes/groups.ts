import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.use(authenticate);

// GET /api/groups
router.get('/', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const groups = await prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: { include: { user: { select: { id: true, name: true, email: true } } } },
        _count: { select: { expenses: true } },
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

// POST /api/groups
router.post('/', async (req: AuthRequest, res) => {
  try {
    const { name, members } = req.body; // members: [{ userId, joinedAt }]
    const group = await prisma.group.create({
      data: {
        name,
        members: {
          create: members.map((m: any) => ({
            userId: m.userId,
            joinedAt: new Date(m.joinedAt),
          })),
        },
      },
      include: { members: true },
    });
    res.status(201).json(group);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create group' });
  }
});

// GET /api/groups/:id
router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
    if (!group) return res.status(404).json({ error: 'Group not found' });
    res.json(group);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch group' });
  }
});

// POST /api/groups/:id/members
router.post('/:id/members', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { userId, joinedAt } = req.body;
    
    const member = await prisma.groupMember.create({
      data: {
        groupId: id,
        userId,
        joinedAt: new Date(joinedAt),
      },
    });
    res.status(201).json(member);
  } catch (err) {
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// PATCH /api/groups/:id/members/:uid
router.patch('/:id/members/:uid', async (req: AuthRequest, res) => {
  try {
    const { id, uid } = req.params;
    const { leftAt } = req.body;

    const memberships = await prisma.groupMember.findMany({
      where: { groupId: id, userId: uid, leftAt: null },
    });

    if (memberships.length === 0) {
      return res.status(404).json({ error: 'Active membership not found' });
    }

    const member = await prisma.groupMember.update({
      where: { id: memberships[0].id },
      data: { leftAt: new Date(leftAt) },
    });
    
    res.json(member);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update member' });
  }
});

export default router;
