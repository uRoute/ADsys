const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'adsys.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#4f46e5',
      leader_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'account_manager', 'team_leader', 'member')),
      department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
      daily_capacity_points INTEGER NOT NULL DEFAULT 10,
      title_ar TEXT NOT NULL DEFAULT '',
      title_en TEXT NOT NULL DEFAULT '',
      preferred_lang TEXT NOT NULL DEFAULT 'ar' CHECK(preferred_lang IN ('ar', 'en')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT '',
      brand_kit_url TEXT NOT NULL DEFAULT '',
      account_manager_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'archived')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('planned', 'active', 'completed', 'paused')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
      department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
      assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      depends_on_task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      task_type TEXT NOT NULL CHECK(task_type IN (
        'design_post', 'reel_video', 'copywriting', 'media_buying', 'motion_graphic', 'campaign_strategy'
      )),
      brief_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'triage' CHECK(status IN (
        'draft', 'triage', 'assigned', 'in_progress', 'internal_review', 'revision_requested', 'am_review', 'delivered'
      )),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
      effort_points INTEGER NOT NULL DEFAULT 2,
      revision_count INTEGER NOT NULL DEFAULT 0,
      internal_deadline TEXT NOT NULL,
      client_deadline TEXT NOT NULL,
      started_at TEXT,
      delivered_at TEXT,
      status_changed_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL DEFAULT 1,
      action_type TEXT NOT NULL CHECK(action_type IN ('submission', 'revision_request', 'approval')),
      reason_type TEXT NOT NULL DEFAULT 'none' CHECK(reason_type IN (
        'none', 'client_change', 'execution_error', 'unclear_brief', 'internal_qa'
      )),
      notes TEXT NOT NULL DEFAULT '',
      checklist_json TEXT NOT NULL DEFAULT '[]',
      deliverable_url TEXT NOT NULL DEFAULT '',
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN (
        'assignment', 'handoff', 'revision', 'approval', 'at_risk', 'overdue', 'escalation', 'comment'
      )),
      dedupe_key TEXT,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_dept ON tasks(department_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_client ON tasks(client_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
  `);
}

initSchema();

function createNotification({ userId, taskId = null, type, dedupeKey = null, titleAr, titleEn, messageAr, messageEn }) {
  if (!userId) return;
  try {
    db.prepare(`
      INSERT OR IGNORE INTO notifications
        (user_id, task_id, type, dedupe_key, title_ar, title_en, message_ar, message_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, taskId, type, dedupeKey, titleAr, titleEn, messageAr, messageEn);
  } catch (err) {
    console.error('Failed to insert notification:', err.message);
  }
}

function logActivity({ taskId, userId = null, action, details = {} }) {
  db.prepare(`
    INSERT INTO activity_logs (task_id, user_id, action, details_json)
    VALUES (?, ?, ?, ?)
  `).run(taskId, userId, action, JSON.stringify(details));
}

function nextTaskCode() {
  const row = db.prepare('SELECT MAX(id) as maxId FROM tasks').get();
  const nextNum = 101 + Number(row?.maxId || 0);
  return `AD-${nextNum}`;
}

module.exports = {
  db,
  dbPath,
  initSchema,
  createNotification,
  logActivity,
  nextTaskCode,
};
