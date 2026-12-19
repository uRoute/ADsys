const jwt = require('jsonwebtoken');
const { db } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'adsys-agencyflow-dev-secret-change-in-prod';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      departmentId: user.department_id,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    departmentId: row.department_id,
    departmentNameAr: row.department_name_ar || null,
    departmentNameEn: row.department_name_en || null,
    departmentColor: row.department_color || null,
    dailyCapacityPoints: row.daily_capacity_points,
    titleAr: row.title_ar,
    titleEn: row.title_en,
    preferredLang: row.preferred_lang,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare(`
      SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ? AND u.is_active = 1
    `).get(payload.id);

    if (!user) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }
    req.user = sanitizeUser(user);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    return next();
  };
}

module.exports = {
  JWT_SECRET,
  signToken,
  sanitizeUser,
  authenticate,
  requireRoles,
};
