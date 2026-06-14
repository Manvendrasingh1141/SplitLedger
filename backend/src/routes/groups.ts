import { Router } from 'express';
import { PrismaClient, JoinRequestStatus } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';
import { notifyUser } from '../socket';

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

// GET /api/groups/search
router.get('/search', async (req: AuthRequest, res) => {
  try {
    const { name } = req.query;
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Name query is required' });
    }
    const groups = await prisma.group.findMany({
      where: { name: { contains: name, mode: 'insensitive' } },
      select: { id: true, name: true, _count: { select: { members: true } } },
      take: 20
    });
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: 'Failed to search groups' });
  }
});

// POST /api/groups
router.post('/', async (req: AuthRequest, res) => {
  try {
    const { name, members } = req.body;
    const userId = req.user!.id;

    // Check if group name exists
    const existing = await prisma.group.findUnique({ where: { name } });
    if (existing) return res.status(400).json({ error: 'Group name already exists' });

    const group = await prisma.group.create({
      data: {
        name,
        members: {
          create: members.map((m: any) => ({
            userId: m.userId,
            joinedAt: new Date(m.joinedAt),
            isAdmin: m.userId === userId // Creator is admin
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
    const id = req.params.id as string;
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

// POST /api/groups/:id/join
router.post('/:id/join', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id;

    const existingReq = await prisma.groupJoinRequest.findUnique({
      where: { groupId_userId: { groupId: id, userId } }
    });

    if (existingReq) {
      if (existingReq.status === JoinRequestStatus.PENDING) return res.status(400).json({ error: 'Request already pending' });
      if (existingReq.status === JoinRequestStatus.APPROVED) return res.status(400).json({ error: 'Already a member' });
      
      // If rejected previously, recreate
      await prisma.groupJoinRequest.update({
        where: { id: existingReq.id },
        data: { status: JoinRequestStatus.PENDING }
      });
    } else {
      await prisma.groupJoinRequest.create({
        data: { groupId: id, userId }
      });
    }

    // Notify admins
    const admins = await prisma.groupMember.findMany({
      where: { groupId: id, isAdmin: true, leftAt: null }
    });
    
    const group = await prisma.group.findUnique({ where: { id } });
    
    for (const admin of admins) {
      const notif = await prisma.notification.create({
        data: {
          userId: admin.userId,
          message: `${req.user!.name} requested to join ${group?.name}`,
          type: 'JOIN_REQUEST'
        }
      });
      notifyUser(admin.userId, 'notification', notif);
    }

    res.json({ message: 'Join request sent' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send join request' });
  }
});

// GET /api/groups/:id/requests
router.get('/:id/requests', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    
    const isAdmin = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: req.user!.id, isAdmin: true }
    });
    if (!isAdmin) return res.status(403).json({ error: 'Only admins can view requests' });

    const requests = await prisma.groupJoinRequest.findMany({
      where: { groupId: id, status: JoinRequestStatus.PENDING },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// POST /api/groups/:id/requests/:reqId/approve
router.post('/:id/requests/:reqId/approve', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const reqId = req.params.reqId as string;

    const isAdmin = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: req.user!.id, isAdmin: true }
    });
    if (!isAdmin) return res.status(403).json({ error: 'Only admins can approve requests' });

    const joinReq = await prisma.groupJoinRequest.update({
      where: { id: reqId },
      data: { status: JoinRequestStatus.APPROVED }
    });

    const existingMember = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: joinReq.userId, leftAt: null }
    });

    if (!existingMember) {
      await prisma.groupMember.create({
        data: {
          groupId: id,
          userId: joinReq.userId,
          joinedAt: new Date()
        }
      });
    }

    const group = await prisma.group.findUnique({ where: { id } });

    const notif = await prisma.notification.create({
      data: {
        userId: joinReq.userId,
        message: `Your request to join ${group?.name} was approved!`,
        type: 'JOIN_APPROVED'
      }
    });
    notifyUser(joinReq.userId, 'notification', notif);

    res.json({ message: 'Request approved' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve request' });
  }
});

// POST /api/groups/:id/requests/:reqId/reject
router.post('/:id/requests/:reqId/reject', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const reqId = req.params.reqId as string;

    const isAdmin = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: req.user!.id, isAdmin: true }
    });
    if (!isAdmin) return res.status(403).json({ error: 'Only admins can reject requests' });

    const joinReq = await prisma.groupJoinRequest.update({
      where: { id: reqId },
      data: { status: JoinRequestStatus.REJECTED }
    });

    const group = await prisma.group.findUnique({ where: { id } });

    const notif = await prisma.notification.create({
      data: {
        userId: joinReq.userId,
        message: `Your request to join ${group?.name} was declined.`,
        type: 'JOIN_REJECTED'
      }
    });
    notifyUser(joinReq.userId, 'notification', notif);

    res.json({ message: 'Request rejected' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// POST /api/groups/:id/members/add-by-email
router.post('/:id/members/add-by-email', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
    const { email } = req.body;

    const isAdmin = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: req.user!.id, isAdmin: true }
    });
    if (!isAdmin) return res.status(403).json({ error: 'Only admins can add members directly' });

    const targetUser = await prisma.user.findUnique({ where: { email } });
    if (!targetUser) return res.status(404).json({ error: 'User with this email not found' });

    const existingMember = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: targetUser.id, leftAt: null }
    });
    if (existingMember) return res.status(400).json({ error: 'User is already a member' });

    const member = await prisma.groupMember.create({
      data: {
        groupId: id,
        userId: targetUser.id,
        joinedAt: new Date()
      }
    });

    const group = await prisma.group.findUnique({ where: { id } });

    const notif = await prisma.notification.create({
      data: {
        userId: targetUser.id,
        message: `You were added to the group ${group?.name} by ${req.user!.name}.`,
        type: 'ADDED_TO_GROUP'
      }
    });
    notifyUser(targetUser.id, 'notification', notif);

    res.status(201).json(member);
  } catch (err) {
    res.status(500).json({ error: 'Failed to add member by email' });
  }
});

// POST /api/groups/:id/members
router.post('/:id/members', async (req: AuthRequest, res) => {
  try {
    const id = req.params.id as string;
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
    const id = req.params.id as string;
    const uid = req.params.uid as string;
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
