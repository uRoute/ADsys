const express = require('express');
const { db } = require('../db');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', (_req, res) => {
  const clients = db.prepare(`
    SELECT c.*, u.name as am_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.client_id = c.id) as total_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.client_id = c.id AND t.status = 'delivered') as delivered_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.client_id = c.id AND t.status NOT IN ('draft', 'delivered')) as active_tasks
    FROM clients c
    LEFT JOIN users u ON u.id = c.account_manager_id
    ORDER BY c.id ASC
  `).all();

  const campaigns = db.prepare(`
    SELECT cp.*,
      (SELECT COUNT(*) FROM tasks t WHERE t.campaign_id = cp.id) as total_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.campaign_id = cp.id AND t.status = 'delivered') as delivered_tasks
    FROM campaigns cp
    ORDER BY cp.start_date DESC
  `).all();

  const campaignsByClient = new Map();
  for (const cp of campaigns) {
    if (!campaignsByClient.has(cp.client_id)) campaignsByClient.set(cp.client_id, []);
    campaignsByClient.get(cp.client_id).push({
      id: cp.id,
      clientId: cp.client_id,
      title: cp.title,
      startDate: cp.start_date,
      endDate: cp.end_date,
      status: cp.status,
      totalTasks: cp.total_tasks,
      deliveredTasks: cp.delivered_tasks,
    });
  }

  res.json({
    clients: clients.map((c) => ({
      id: c.id,
      name: c.name,
      industry: c.industry,
      brandKitUrl: c.brand_kit_url,
      accountManagerId: c.account_manager_id,
      accountManagerName: c.am_name,
      status: c.status,
      notes: c.notes,
      totalTasks: c.total_tasks,
      deliveredTasks: c.delivered_tasks,
      activeTasks: c.active_tasks,
      campaigns: campaignsByClient.get(c.id) || [],
    })),
  });
});

router.post('/', requireRoles('admin', 'account_manager'), (req, res) => {
  const { name, industry = '', brandKitUrl = '', accountManagerId, notes = '' } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Client name is required' });

  const amId = accountManagerId || (req.user.role === 'account_manager' ? req.user.id : null);
  const info = db.prepare(`
    INSERT INTO clients (name, industry, brand_kit_url, account_manager_id, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(String(name).trim(), String(industry).trim(), String(brandKitUrl).trim(), amId, String(notes).trim());

  const created = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(info.lastInsertRowid);
  return res.status(201).json({
    client: {
      id: created.id,
      name: created.name,
      industry: created.industry,
      brandKitUrl: created.brand_kit_url,
      accountManagerId: created.account_manager_id,
      status: created.status,
      notes: created.notes,
      campaigns: [],
    },
  });
});

router.post('/:id/campaigns', requireRoles('admin', 'account_manager'), (req, res) => {
  const clientId = Number(req.params.id);
  const client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(clientId);
  if (!client) return res.status(404).json({ error: 'Client not found' });

  const { title, startDate, endDate, status = 'active' } = req.body || {};
  if (!title || !startDate || !endDate) {
    return res.status(400).json({ error: 'title, startDate, and endDate are required' });
  }

  const info = db.prepare(`
    INSERT INTO campaigns (client_id, title, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(clientId, String(title).trim(), startDate, endDate, status);

  const created = db.prepare(`SELECT * FROM campaigns WHERE id = ?`).get(info.lastInsertRowid);
  return res.status(201).json({
    campaign: {
      id: created.id,
      clientId: created.client_id,
      title: created.title,
      startDate: created.start_date,
      endDate: created.end_date,
      status: created.status,
      totalTasks: 0,
      deliveredTasks: 0,
    },
  });
});

module.exports = router;
