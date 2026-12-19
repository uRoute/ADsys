require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { db } = require('./db');
const { runSlaScan } = require('./services/slaService');

const authRoutes = require('./routes/auth');
const departmentRoutes = require('./routes/departments');
const userRoutes = require('./routes/users');
const clientRoutes = require('./routes/clients');
const taskRoutes = require('./routes/tasks');
const workloadRoutes = require('./routes/workload');
const reportRoutes = require('./routes/reports');
const notificationRoutes = require('./routes/notifications');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  res.json({ status: 'ok', service: 'adsys-agencyflow', users: userCount, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/workload', workloadRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Run initial SLA check on boot & schedule every 15 minutes
try {
  runSlaScan();
} catch (err) {
  console.error('Initial SLA scan warning:', err.message);
}

setInterval(() => {
  try {
    runSlaScan();
  } catch (err) {
    console.error('Scheduled SLA scan error:', err.message);
  }
}, 15 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`AgencyFlow (ADsys) API running on http://localhost:${PORT}`);
});
