import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import groupsRoutes from './routes/groups';
import expensesRoutes from './routes/expenses';
import balancesRoutes from './routes/balances';
import settlementsRoutes from './routes/settlements';
import importRoutes from './routes/import';
import currencyRoutes from './routes/currency';
import auditRoutes from './routes/audit';
import notificationsRoutes from './routes/notifications';

import { createServer } from 'http';
import { initSocket } from './socket';

const app = express();
const server = createServer(app);
initSocket(server);

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api', expensesRoutes);
app.use('/api', balancesRoutes);
app.use('/api', settlementsRoutes);
app.use('/api/import', importRoutes);
app.use('/api/currency', currencyRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationsRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const port = process.env.PORT || 3001;
server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
