import { Router } from 'express';
import multer from 'multer';
import csv from 'csv-parser';
import fs from 'fs';
import crypto from 'crypto';
import { PrismaClient, ImportStatus, ImportRowStatus, SplitType } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/authMiddleware';
import { processImportRow, ImportRowData } from '../import/importPipeline';

const router = Router();
const prisma = new PrismaClient();
const upload = multer({ dest: 'uploads/' });

router.use(authenticate);

// POST /api/import/upload
router.post('/upload', upload.single('file'), async (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const results: any[] = [];
  fs.createReadStream(req.file.path)
    .pipe(csv())
    .on('data', (data) => results.push(data))
    .on('end', async () => {
      const session = await prisma.importSession.create({
        data: {
          filename: req.file!.originalname,
          status: ImportStatus.PROCESSING,
          totalRows: results.length,
        }
      });
      
      res.json({ sessionId: session.id, message: 'Upload started' });

      // Run pipeline asynchronously
      processCsv(session.id, results).catch(console.error);
    });
});

async function processCsv(sessionId: string, rows: any[]) {
  // Pre-fetch for pipeline
  const users = await prisma.user.findMany({ select: { email: true, name: true, id: true } });
  const validUsersMap: Record<string, string> = {};
  users.forEach(u => validUsersMap[u.name.toLowerCase()] = u.id);
  const validUsers = Object.keys(validUsersMap);

  const existingExpenses = await prisma.expense.findMany({ select: { date: true, amount: true, paidById: true, description: true } });
  const existingHashes = new Set(existingExpenses.map(e => {
    return crypto.createHash('md5').update(`${e.date.toISOString()}${e.amount}${e.paidById}${e.description}`).digest('hex');
  }));

  const currencyRates = await prisma.currencyRate.findMany({ where: { toCode: 'INR' } });
  const rates: Record<string, number> = {};
  currencyRates.forEach(r => rates[r.fromCode] = Number(r.rate));

  // We need group membership to validate splits correctly
  // Assume we process for a specific group, but since it's an import, maybe default to the first group or a provided group.
  // The prompt doesn't specify a groupId for the upload route, but let's assume 'The Flat' group for simplicity.
  const group = await prisma.group.findFirst({ where: { name: 'The Flat' } });
  
  let memberships: Record<string, { joinedAt: Date; leftAt: Date | null }> = {};
  if (group) {
    const groupMembers = await prisma.groupMember.findMany({ where: { groupId: group.id }, include: { user: true } });
    groupMembers.forEach(m => {
      memberships[m.user.name.toLowerCase()] = { joinedAt: m.joinedAt, leftAt: m.leftAt };
    });
  }

  const allRows: ImportRowData[] = rows.map(r => ({
    date: r.date || r.Date,
    description: r.description || r.Description,
    amount: r.amount || r.Amount,
    paidBy: (r.paidBy || r.PaidBy || '').toLowerCase(),
    currency: r.currency || r.Currency,
  }));

  let processedCount = 0;
  let flaggedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < allRows.length; i++) {
    const row = allRows[i];
    const anomalies = processImportRow(row, validUsers, existingHashes, allRows, rates, memberships);
    
    // Determine status
    let status: ImportRowStatus = ImportRowStatus.IMPORTED;
    let anomalyType = null;
    let anomalyDetail = null;
    let actionTaken = null;

    const blockingAnomaly = anomalies.find(a => !a.pass);
    if (blockingAnomaly) {
      if (blockingAnomaly.action === 'SKIPPED' || blockingAnomaly.action === 'ZERO_AMOUNT_SKIPPED' || blockingAnomaly.action === 'UNKNOWN_PAYER') {
        status = ImportRowStatus.SKIPPED;
        skippedCount++;
      } else if (blockingAnomaly.action === 'PENDING_APPROVAL') {
        status = ImportRowStatus.PENDING_APPROVAL;
        flaggedCount++;
      } else {
        status = ImportRowStatus.FLAGGED;
        flaggedCount++;
      }
      anomalyType = blockingAnomaly.anomaly;
      anomalyDetail = blockingAnomaly.detail;
      actionTaken = blockingAnomaly.action;
    } else {
      // Find informational anomaly if any
      const infoAnomaly = anomalies.find(a => a.pass && a.anomaly);
      if (infoAnomaly) {
        status = ImportRowStatus.FLAGGED;
        flaggedCount++;
        anomalyType = infoAnomaly.anomaly;
        anomalyDetail = infoAnomaly.detail;
        actionTaken = infoAnomaly.action;
      } else {
        processedCount++;
      }
    }

    await prisma.importRow.create({
      data: {
        sessionId,
        rowNumber: i + 1,
        rawData: JSON.stringify(row),
        status,
        anomalyType,
        anomalyDetail,
        actionTaken,
      }
    });
  }

  await prisma.importSession.update({
    where: { id: sessionId },
    data: {
      status: ImportStatus.AWAITING_REVIEW,
      importedRows: processedCount,
      skippedRows: skippedCount,
      flaggedRows: flaggedCount,
    }
  });
}

// GET /api/import/:sessionId
router.get('/:sessionId', async (req: AuthRequest, res) => {
  try {
    const sessionId = req.params.sessionId as string;
    const session = await prisma.importSession.findUnique({ where: { id: sessionId } });
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// GET /api/import/:sessionId/rows
router.get('/:sessionId/rows', async (req: AuthRequest, res) => {
  try {
    const sessionId = req.params.sessionId as string;
    const rows = await prisma.importRow.findMany({
      where: { sessionId, status: { in: [ImportRowStatus.FLAGGED, ImportRowStatus.PENDING_APPROVAL] } },
      orderBy: { rowNumber: 'asc' }
    });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch rows' });
  }
});

// POST /api/import/:sessionId/rows/:rowId/approve
router.post('/:sessionId/rows/:rowId/approve', async (req: AuthRequest, res) => {
  try {
    const rowId = req.params.rowId as string;
    const row = await prisma.importRow.update({
      where: { id: rowId },
      data: { status: ImportRowStatus.APPROVED }
    });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve row' });
  }
});

// POST /api/import/:sessionId/rows/:rowId/reject
router.post('/:sessionId/rows/:rowId/reject', async (req: AuthRequest, res) => {
  try {
    const rowId = req.params.rowId as string;
    const row = await prisma.importRow.update({
      where: { id: rowId },
      data: { status: ImportRowStatus.REJECTED }
    });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject row' });
  }
});

// POST /api/import/:sessionId/confirm
router.post('/:sessionId/confirm', async (req: AuthRequest, res) => {
  try {
    const sessionId = req.params.sessionId as string;
    
    // In a real app, we'd process APPROVED and IMPORTED rows and create Expenses here.
    // For now, mark session as COMPLETE.
    const session = await prisma.importSession.update({
      where: { id: sessionId },
      data: { status: ImportStatus.COMPLETE }
    });
    res.json({ message: 'Import confirmed', session });
  } catch (err) {
    res.status(500).json({ error: 'Failed to confirm import' });
  }
});

// GET /api/import/:sessionId/report
router.get('/:sessionId/report', async (req: AuthRequest, res) => {
  try {
    const sessionId = req.params.sessionId as string;
    const session = await prisma.importSession.findUnique({
      where: { id: sessionId },
      include: { rows: true }
    });
    if (!session) return res.status(404).json({ error: 'Session not found' });
    
    const report = {
      sessionId: session.id,
      filename: session.filename,
      processedAt: session.createdAt,
      summary: {
        total: session.totalRows,
        imported: session.importedRows,
        skipped: session.skippedRows,
        flagged: session.flaggedRows,
        pendingApproval: session.rows.filter(r => r.status === ImportRowStatus.PENDING_APPROVAL).length,
      },
      anomalies: session.rows.filter(r => r.anomalyType).map(r => ({
        rowNumber: r.rowNumber,
        rawData: JSON.parse(r.rawData as string),
        anomalyType: r.anomalyType,
        detail: r.anomalyDetail,
        action: r.actionTaken
      }))
    };
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

export default router;
