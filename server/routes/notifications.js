const express = require('express');
const { db } = require('../db');
const { authenticate } = require('../middleware/auth');
const { runSlaScan } = require('../services/slaService');

const router = express.Router();

router.use(authenticate);

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY is_read ASC, id DESC
    LIMIT 40
  `).all(req.user.id);

  const unreadCount = rows.filter((r) => !r.is_read).length;

  res.json({
    unreadCount,
    notifications: rows.map((n) => ({
      id: n.id,
      taskId: n.task_id,
      type: n.type,
      titleAr: n.title_ar,
      titleEn: n.title_en,
      messageAr: n.message_ar,
      messageEn: n.message_en,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    })),
  });
});

router.patch('/:id/read', (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(id, req.user.id);
  res.json({ ok: true });
});

router.patch('/read-all', (req, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user.id);
  res.json({ ok: true });
});

router.post('/scan-sla', (_req, res) => {
  const result = runSlaScan();
  res.json({ ok: true, ...result });
});

module.exports = router;
