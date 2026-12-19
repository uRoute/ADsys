const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { authenticate, requireRoles, sanitizeUser } = require('../middleware/auth');
const { getWorkloadSnapshot } = require('../services/workloadService');

const router = express.Router();

router.use(authenticate);

// Returns all active users enriched with live workload metrics
router.get('/', (req, res) => {
  const deptId = req.query.departmentId ? Number(req.query.departmentId) : null;
  const snapshot = getWorkloadSnapshot(deptId);
  res.json({ users: snapshot.users });
});

router.post('/', requireRoles('admin'), (req, res) => {
  const {
    name,
    email,
    password = '123456',
    role = 'member',
    departmentId = null,
    dailyCapacityPoints = 10,
    titleAr = '',
    titleEn = '',
  } = req.body || {};

  if (!name || !email || !['admin', 'account_manager', 'team_leader', 'member'].includes(role)) {
    return res.status(400).json({ error: 'Valid name, email, and role are required' });
  }

  try {
    const hash = bcrypt.hashSync(String(password), 10);
    const info = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, department_id, daily_capacity_points, title_ar, title_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(name).trim(),
      String(email).trim().toLowerCase(),
      hash,
      role,
      departmentId || null,
      Math.max(1, Number(dailyCapacityPoints) || 10),
      String(titleAr).trim(),
      String(titleEn).trim()
    );

    const created = db.prepare(`
      SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(info.lastInsertRowid);

    return res.status(201).json({ user: sanitizeUser(created) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/:id', requireRoles('admin', 'team_leader'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  // Team leaders can only update dailyCapacityPoints for their own department members
  if (req.user.role === 'team_leader') {
    if (existing.department_id !== req.user.departmentId) {
      return res.status(403).json({ error: 'Team leaders can only update members in their own department' });
    }
    const cap = Math.max(1, Number(req.body?.dailyCapacityPoints) || existing.daily_capacity_points);
    db.prepare(`UPDATE users SET daily_capacity_points = ? WHERE id = ?`).run(cap, id);
  } else {
    const {
      name,
      email,
      password,
      role,
      departmentId,
      dailyCapacityPoints,
      titleAr,
      titleEn,
      isActive,
    } = req.body || {};

    try {
      const nextHash = password && String(password).trim()
        ? bcrypt.hashSync(String(password).trim(), 10)
        : existing.password_hash;

      db.prepare(`
        UPDATE users
        SET name = ?, email = ?, password_hash = ?, role = ?, department_id = ?,
            daily_capacity_points = ?, title_ar = ?, title_en = ?, is_active = ?
        WHERE id = ?
      `).run(
        name !== undefined ? String(name).trim() : existing.name,
        email !== undefined ? String(email).trim().toLowerCase() : existing.email,
        nextHash,
        role !== undefined ? role : existing.role,
        departmentId !== undefined ? (departmentId || null) : existing.department_id,
        dailyCapacityPoints !== undefined ? Math.max(1, Number(dailyCapacityPoints)) : existing.daily_capacity_points,
        titleAr !== undefined ? String(titleAr).trim() : existing.title_ar,
        titleEn !== undefined ? String(titleEn).trim() : existing.title_en,
        isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active,
        id
      );
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  const updated = db.prepare(`
    SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    WHERE u.id = ?
  `).get(id);

  return res.json({ user: sanitizeUser(updated) });
});

router.delete('/:id', requireRoles('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({
      error: 'لا يمكنك حذف حسابك الحالي أثناء تسجيل الدخول. / You cannot delete your own active admin account.',
    });
  }

  const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  // Unassign active responsibilities cleanly
  db.prepare(`UPDATE departments SET leader_id = NULL WHERE leader_id = ?`).run(id);
  db.prepare(`UPDATE clients SET account_manager_id = NULL WHERE account_manager_id = ?`).run(id);
  db.prepare(`UPDATE tasks SET assignee_id = NULL, status = CASE WHEN status = 'assigned' THEN 'triage' ELSE status END WHERE assignee_id = ? AND status != 'delivered'`).run(id);

  // Check if user has historical audit references (created tasks, revisions, comments)
  const createdTasks = db.prepare(`SELECT COUNT(*) as c FROM tasks WHERE created_by = ?`).get(id).c;
  const revCount = db.prepare(`SELECT COUNT(*) as c FROM revisions WHERE created_by = ?`).get(id).c;
  const commentCount = db.prepare(`SELECT COUNT(*) as c FROM comments WHERE user_id = ?`).get(id).c;

  if (createdTasks === 0 && revCount === 0 && commentCount === 0) {
    db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
    return res.json({ ok: true, deletedId: id, mode: 'hard' });
  }

  // Soft-delete / deactivate to preserve historical task & revision audit trail
  const archivedEmail = `deleted_${id}_${existing.email}`;
  db.prepare(`UPDATE users SET is_active = 0, department_id = NULL, email = ? WHERE id = ?`).run(archivedEmail, id);
  return res.json({ ok: true, deletedId: id, mode: 'deactivated' });
});

module.exports = router;
