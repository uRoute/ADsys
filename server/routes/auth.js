const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { authenticate, sanitizeUser, signToken } = require('../middleware/auth');

const router = express.Router();

// Demo accounts directory for effortless testing across all 4 roles
router.get('/demo-accounts', (_req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.title_ar, u.title_en,
           d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    WHERE u.is_active = 1
    ORDER BY
      CASE u.role
        WHEN 'admin' THEN 1
        WHEN 'account_manager' THEN 2
        WHEN 'team_leader' THEN 3
        ELSE 4
      END, u.id ASC
  `).all();

  res.json({
    accounts: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      titleAr: r.title_ar,
      titleEn: r.title_en,
      departmentNameAr: r.department_name_ar,
      departmentNameEn: r.department_name_en,
      departmentColor: r.department_color,
    })),
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const row = db.prepare(`
    SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    WHERE LOWER(u.email) = LOWER(?) AND u.is_active = 1
  `).get(String(email).trim());

  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = signToken(row);
  return res.json({
    token,
    user: sanitizeUser(row),
  });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.patch('/preferences', authenticate, (req, res) => {
  const { preferredLang } = req.body || {};
  if (!['ar', 'en'].includes(preferredLang)) {
    return res.status(400).json({ error: 'preferredLang must be ar or en' });
  }
  db.prepare(`UPDATE users SET preferred_lang = ? WHERE id = ?`).run(preferredLang, req.user.id);
  const updated = db.prepare(`
    SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    WHERE u.id = ?
  `).get(req.user.id);

  res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
