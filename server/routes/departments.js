const express = require('express');
const { db } = require('../db');
const { authenticate, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', (_req, res) => {
  const rows = db.prepare(`
    SELECT d.*, u.name as leader_name,
      (SELECT COUNT(*) FROM users m WHERE m.department_id = d.id AND m.is_active = 1) as member_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.department_id = d.id AND t.status NOT IN ('draft', 'delivered')) as active_task_count
    FROM departments d
    LEFT JOIN users u ON u.id = d.leader_id
    ORDER BY d.id ASC
  `).all();

  res.json({
    departments: rows.map((d) => ({
      id: d.id,
      code: d.code,
      nameAr: d.name_ar,
      nameEn: d.name_en,
      color: d.color,
      leaderId: d.leader_id,
      leaderName: d.leader_name,
      memberCount: d.member_count,
      activeTaskCount: d.active_task_count,
    })),
  });
});

router.post('/', requireRoles('admin'), (req, res) => {
  const { code, nameAr, nameEn, color = '#4f46e5', leaderId = null } = req.body || {};
  if (!code || !nameAr || !nameEn) {
    return res.status(400).json({ error: 'code, nameAr, and nameEn are required' });
  }

  try {
    const info = db.prepare(`
      INSERT INTO departments (code, name_ar, name_en, color, leader_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(String(code).trim().toUpperCase(), String(nameAr).trim(), String(nameEn).trim(), color, leaderId || null);

    const created = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(info.lastInsertRowid);
    return res.status(201).json({
      department: {
        id: created.id,
        code: created.code,
        nameAr: created.name_ar,
        nameEn: created.name_en,
        color: created.color,
        leaderId: created.leader_id,
      },
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/:id', requireRoles('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Department not found' });

  const { code, nameAr, nameEn, color, leaderId } = req.body || {};
  try {
    db.prepare(`
      UPDATE departments
      SET code = ?, name_ar = ?, name_en = ?, color = ?, leader_id = ?
      WHERE id = ?
    `).run(
      code !== undefined ? String(code).trim().toUpperCase() : existing.code,
      nameAr !== undefined ? String(nameAr).trim() : existing.name_ar,
      nameEn !== undefined ? String(nameEn).trim() : existing.name_en,
      color !== undefined ? color : existing.color,
      leaderId !== undefined ? (leaderId || null) : existing.leader_id,
      id
    );

    const updated = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(id);
    return res.json({
      department: {
        id: updated.id,
        code: updated.code,
        nameAr: updated.name_ar,
        nameEn: updated.name_en,
        color: updated.color,
        leaderId: updated.leader_id,
      },
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', requireRoles('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Department not found' });

  const taskCount = db.prepare(`SELECT COUNT(*) as c FROM tasks WHERE department_id = ?`).get(id).c;
  if (taskCount > 0) {
    return res.status(409).json({
      error: `لا يمكن حذف القسم لوجود ${taskCount} تاسك مرتبط به. انقل التاسكات لقسم آخر أولاً. / Cannot delete department with ${taskCount} linked task(s).`,
    });
  }

  db.prepare(`UPDATE users SET department_id = NULL WHERE department_id = ?`).run(id);
  db.prepare(`DELETE FROM departments WHERE id = ?`).run(id);
  return res.json({ ok: true, deletedId: id });
});

module.exports = router;
