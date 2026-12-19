const express = require('express');
const { db, createNotification, logActivity, nextTaskCode } = require('../db');
const { authenticate, requireRoles } = require('../middleware/auth');
const { computeSla } = require('../services/slaService');

const router = express.Router();

router.use(authenticate);

function hydrateTask(row) {
  let brief = {};
  try {
    brief = JSON.parse(row.brief_json || '{}');
  } catch {
    brief = {};
  }
  const sla = computeSla(row);
  const blockedBy = row.depends_on_task_id
    ? {
        id: row.depends_on_task_id,
        code: row.dep_code,
        title: row.dep_title,
        status: row.dep_status,
        isBlocked: row.dep_status !== 'delivered',
      }
    : null;

  return {
    id: row.id,
    code: row.code,
    title: row.title,
    taskType: row.task_type,
    brief,
    status: row.status,
    priority: row.priority,
    effortPoints: row.effort_points,
    revisionCount: row.revision_count,
    internalDeadline: row.internal_deadline,
    clientDeadline: row.client_deadline,
    startedAt: row.started_at,
    deliveredAt: row.delivered_at,
    statusChangedAt: row.status_changed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    clientId: row.client_id,
    clientName: row.client_name,
    clientBrandKitUrl: row.client_brand_kit_url,
    campaignId: row.campaign_id,
    campaignTitle: row.campaign_title,
    departmentId: row.department_id,
    departmentNameAr: row.dept_name_ar,
    departmentNameEn: row.dept_name_en,
    departmentColor: row.dept_color,
    departmentLeaderId: row.dept_leader_id,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    assigneeEmail: row.assignee_email,
    createdBy: row.created_by,
    creatorName: row.creator_name,
    dependsOnTaskId: row.depends_on_task_id,
    blockedBy,
    sla,
  };
}

const BASE_TASK_SELECT = `
  SELECT t.*,
    c.name as client_name, c.brand_kit_url as client_brand_kit_url, c.account_manager_id as client_am_id,
    cp.title as campaign_title,
    d.name_ar as dept_name_ar, d.name_en as dept_name_en, d.color as dept_color, d.leader_id as dept_leader_id,
    a.name as assignee_name, a.email as assignee_email,
    cr.name as creator_name,
    dep.code as dep_code, dep.title as dep_title, dep.status as dep_status
  FROM tasks t
  LEFT JOIN clients c ON c.id = t.client_id
  LEFT JOIN campaigns cp ON cp.id = t.campaign_id
  LEFT JOIN departments d ON d.id = t.department_id
  LEFT JOIN users a ON a.id = t.assignee_id
  LEFT JOIN users cr ON cr.id = t.created_by
  LEFT JOIN tasks dep ON dep.id = t.depends_on_task_id
`;

router.get('/', (req, res) => {
  const {
    departmentId,
    assigneeId,
    clientId,
    status,
    priority,
    slaStatus,
    search,
    mine,
  } = req.query;

  const where = [];
  const params = [];

  if (departmentId) {
    where.push('t.department_id = ?');
    params.push(Number(departmentId));
  }
  if (assigneeId) {
    where.push('t.assignee_id = ?');
    params.push(Number(assigneeId));
  }
  if (clientId) {
    where.push('t.client_id = ?');
    params.push(Number(clientId));
  }
  if (status) {
    where.push('t.status = ?');
    params.push(String(status));
  }
  if (priority) {
    where.push('t.priority = ?');
    params.push(String(priority));
  }
  if (mine === 'true') {
    where.push('t.assignee_id = ?');
    params.push(req.user.id);
  }
  if (search) {
    const q = `%${String(search).trim()}%`;
    where.push('(t.title LIKE ? OR t.code LIKE ? OR c.name LIKE ?)');
    params.push(q, q, q);
  }

  const sql = `${BASE_TASK_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.internal_deadline ASC, t.id DESC`;
  const rows = db.prepare(sql).all(...params);
  let tasks = rows.map(hydrateTask);

  if (slaStatus) {
    tasks = tasks.filter((t) => t.sla.slaStatus === slaStatus);
  }

  res.json({ tasks });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  if (!row) return res.status(404).json({ error: 'Task not found' });

  const task = hydrateTask(row);

  const revisions = db.prepare(`
    SELECT r.*, u.name as actor_name, u.role as actor_role
    FROM revisions r
    LEFT JOIN users u ON u.id = r.created_by
    WHERE r.task_id = ?
    ORDER BY r.id DESC
  `).all(id).map((r) => ({
    id: r.id,
    taskId: r.task_id,
    versionNumber: r.version_number,
    actionType: r.action_type,
    reasonType: r.reason_type,
    notes: r.notes,
    checklist: JSON.parse(r.checklist_json || '[]'),
    deliverableUrl: r.deliverable_url,
    createdBy: r.created_by,
    actorName: r.actor_name,
    actorRole: r.actor_role,
    createdAt: r.created_at,
  }));

  const comments = db.prepare(`
    SELECT cm.*, u.name as user_name, u.role as user_role
    FROM comments cm
    LEFT JOIN users u ON u.id = cm.user_id
    WHERE cm.task_id = ?
    ORDER BY cm.id ASC
  `).all(id).map((c) => ({
    id: c.id,
    taskId: c.task_id,
    userId: c.user_id,
    userName: c.user_name,
    userRole: c.user_role,
    body: c.body,
    createdAt: c.created_at,
  }));

  const downstreamTasks = db.prepare(`
    SELECT t.id, t.code, t.title, t.status, d.name_ar as dept_name_ar, d.name_en as dept_name_en
    FROM tasks t
    LEFT JOIN departments d ON d.id = t.department_id
    WHERE t.depends_on_task_id = ?
  `).all(id).map((d) => ({
    id: d.id,
    code: d.code,
    title: d.title,
    status: d.status,
    departmentNameAr: d.dept_name_ar,
    departmentNameEn: d.dept_name_en,
  }));

  const activity = db.prepare(`
    SELECT al.*, u.name as user_name
    FROM activity_logs al
    LEFT JOIN users u ON u.id = al.user_id
    WHERE al.task_id = ?
    ORDER BY al.id DESC
    LIMIT 30
  `).all(id).map((a) => ({
    id: a.id,
    action: a.action,
    details: JSON.parse(a.details_json || '{}'),
    userName: a.user_name,
    createdAt: a.created_at,
  }));

  return res.json({
    task,
    revisions,
    comments,
    downstreamTasks,
    activity,
  });
});

router.post('/', requireRoles('admin', 'account_manager', 'team_leader'), (req, res) => {
  const {
    title,
    clientId,
    campaignId = null,
    departmentId,
    assigneeId = null,
    dependsOnTaskId = null,
    taskType = 'design_post',
    brief = {},
    priority = 'medium',
    effortPoints = 2,
    clientDeadline,
    internalDeadline,
  } = req.body || {};

  if (!title || !clientId || !departmentId || !clientDeadline) {
    return res.status(400).json({ error: 'title, clientId, departmentId, and clientDeadline are required' });
  }

  // Enforce structured brief completeness (at least objective / summary)
  if (!brief || !String(brief.objective || '').trim()) {
    return res.status(400).json({
      error: 'Structured brief is required: please provide an objective/description before routing the task.',
    });
  }

  const clientDlDate = new Date(clientDeadline);
  if (Number.isNaN(clientDlDate.getTime())) {
    return res.status(400).json({ error: 'Invalid clientDeadline' });
  }

  // Auto-calculate internal deadline as 24h buffer before client deadline if omitted
  const internalDlIso = internalDeadline
    ? new Date(internalDeadline).toISOString()
    : new Date(clientDlDate.getTime() - 24 * 3600000).toISOString();

  const code = nextTaskCode();
  const initialStatus = assigneeId ? 'assigned' : 'triage';

  const info = db.prepare(`
    INSERT INTO tasks (
      code, client_id, campaign_id, department_id, assignee_id, created_by,
      depends_on_task_id, title, task_type, brief_json, status, priority,
      effort_points, internal_deadline, client_deadline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    code,
    Number(clientId),
    campaignId ? Number(campaignId) : null,
    Number(departmentId),
    assigneeId ? Number(assigneeId) : null,
    req.user.id,
    dependsOnTaskId ? Number(dependsOnTaskId) : null,
    String(title).trim(),
    taskType,
    JSON.stringify(brief),
    initialStatus,
    priority,
    Math.max(1, Number(effortPoints) || 2),
    internalDlIso,
    clientDlDate.toISOString()
  );

  const taskId = Number(info.lastInsertRowid);
  logActivity({
    taskId,
    userId: req.user.id,
    action: 'task_created',
    details: { code, initialStatus, assigneeId, departmentId },
  });

  // Notify assignee or department leader
  const dept = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(Number(departmentId));
  if (assigneeId) {
    createNotification({
      userId: Number(assigneeId),
      taskId,
      type: 'assignment',
      titleAr: `تاسك جديد مسند إليك (${code})`,
      titleEn: `New Task Assigned (${code})`,
      messageAr: `تم إسناد التاسك "${title}" إليك بواسطة ${req.user.name}.`,
      messageEn: `Task "${title}" was assigned to you by ${req.user.name}.`,
    });
  } else if (dept?.leader_id && dept.leader_id !== req.user.id) {
    createNotification({
      userId: dept.leader_id,
      taskId,
      type: 'assignment',
      titleAr: `تاسك جديد في انتظار التوزيع (${code})`,
      titleEn: `New Task in Triage (${code})`,
      messageAr: `أضاف ${req.user.name} تاسك جديد "${title}" لقسم ${dept.name_ar} في انتظار التوزيع.`,
      messageEn: `${req.user.name} created "${title}" for ${dept.name_en} awaiting assignment.`,
    });
  }

  const createdRow = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(taskId);
  return res.status(201).json({ task: hydrateTask(createdRow) });
});

router.patch('/:id', requireRoles('admin', 'account_manager', 'team_leader'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const {
    title,
    departmentId,
    assigneeId,
    priority,
    effortPoints,
    internalDeadline,
    clientDeadline,
    brief,
    dependsOnTaskId,
  } = req.body || {};

  const nextAssigneeId = assigneeId !== undefined ? (assigneeId ? Number(assigneeId) : null) : existing.assignee_id;
  let nextStatus = existing.status;
  if (existing.status === 'triage' && nextAssigneeId) {
    nextStatus = 'assigned';
  }

  db.prepare(`
    UPDATE tasks
    SET title = ?, department_id = ?, assignee_id = ?, priority = ?, effort_points = ?,
        internal_deadline = ?, client_deadline = ?, brief_json = ?, depends_on_task_id = ?,
        status = ?, updated_at = datetime('now'),
        status_changed_at = CASE WHEN status != ? THEN datetime('now') ELSE status_changed_at END
    WHERE id = ?
  `).run(
    title !== undefined ? String(title).trim() : existing.title,
    departmentId !== undefined ? Number(departmentId) : existing.department_id,
    nextAssigneeId,
    priority !== undefined ? priority : existing.priority,
    effortPoints !== undefined ? Math.max(1, Number(effortPoints)) : existing.effort_points,
    internalDeadline !== undefined ? new Date(internalDeadline).toISOString() : existing.internal_deadline,
    clientDeadline !== undefined ? new Date(clientDeadline).toISOString() : existing.client_deadline,
    brief !== undefined ? JSON.stringify(brief) : existing.brief_json,
    dependsOnTaskId !== undefined ? (dependsOnTaskId ? Number(dependsOnTaskId) : null) : existing.depends_on_task_id,
    nextStatus,
    nextStatus,
    id
  );

  if (assigneeId !== undefined && Number(assigneeId || 0) !== Number(existing.assignee_id || 0)) {
    logActivity({
      taskId: id,
      userId: req.user.id,
      action: 'task_reassigned',
      details: { fromAssigneeId: existing.assignee_id, toAssigneeId: nextAssigneeId },
    });
    if (nextAssigneeId && nextAssigneeId !== req.user.id) {
      createNotification({
        userId: nextAssigneeId,
        taskId: id,
        type: 'assignment',
        titleAr: `تم إسناد تاسك إليك (${existing.code})`,
        titleEn: `Task Assigned to You (${existing.code})`,
        messageAr: `قام ${req.user.name} بإسناد التاسك "${existing.title}" إليك.`,
        messageEn: `${req.user.name} assigned "${existing.title}" to you.`,
      });
    }
  } else {
    logActivity({
      taskId: id,
      userId: req.user.id,
      action: 'task_updated',
      details: { priority, effortPoints },
    });
  }

  const updated = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  return res.json({ task: hydrateTask(updated) });
});

/**
 * Structured workflow transitions:
 * - start: assigned / revision_requested -> in_progress (assignee, TL, admin)
 * - submit_internal_review: in_progress / revision_requested -> internal_review (records version v# + deliverableUrl)
 * - approve_internal: internal_review -> am_review (TL, admin)
 * - request_revision: internal_review / am_review -> revision_requested (TL, AM, admin; requires reasonType & notes)
 * - approve_final: am_review / internal_review -> delivered (AM, admin; unlocks dependent cross-department tasks!)
 */
router.post('/:id/transition', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const { action, deliverableUrl = '', notes = '', reasonType = 'none', checklist = [] } = req.body || {};
  const role = req.user.role;
  const isAssignee = existing.assignee_id === req.user.id;

  // Check dependency lock before starting
  if (action === 'start') {
    if (!isAssignee && !['admin', 'team_leader'].includes(role)) {
      return res.status(403).json({ error: 'Only the assignee, team leader, or admin can start this task' });
    }
    if (existing.depends_on_task_id && existing.dep_status !== 'delivered') {
      return res.status(400).json({
        error: `Cannot start yet: waiting for dependent task ${existing.dep_code} to be delivered first.`,
      });
    }
    db.prepare(`
      UPDATE tasks
      SET status = 'in_progress',
          started_at = COALESCE(started_at, datetime('now')),
          status_changed_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(id);
    logActivity({ taskId: id, userId: req.user.id, action: 'started_work' });
  } else if (action === 'submit_internal_review') {
    if (!isAssignee && !['admin', 'team_leader'].includes(role)) {
      return res.status(403).json({ error: 'Only the assignee, team leader, or admin can submit work' });
    }
    const maxVer = db.prepare(`SELECT MAX(version_number) as v FROM revisions WHERE task_id = ? AND action_type = 'submission'`).get(id);
    const nextVersion = Number(maxVer?.v || 0) + 1;

    db.prepare(`
      INSERT INTO revisions (task_id, version_number, action_type, reason_type, notes, deliverable_url, created_by)
      VALUES (?, ?, 'submission', 'none', ?, ?, ?)
    `).run(id, nextVersion, String(notes || '').trim(), String(deliverableUrl || '').trim(), req.user.id);

    db.prepare(`
      UPDATE tasks
      SET status = 'internal_review', status_changed_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    logActivity({ taskId: id, userId: req.user.id, action: 'submitted_for_review', details: { version: nextVersion } });

    if (existing.dept_leader_id && existing.dept_leader_id !== req.user.id) {
      createNotification({
        userId: existing.dept_leader_id,
        taskId: id,
        type: 'approval',
        titleAr: `نسخة جاهزة للمراجعة الداخلية (${existing.code} - v${nextVersion})`,
        titleEn: `Ready for Internal Review (${existing.code} - v${nextVersion})`,
        messageAr: `رفع ${req.user.name} النسخة v${nextVersion} من "${existing.title}" للمراجعة.`,
        messageEn: `${req.user.name} submitted v${nextVersion} of "${existing.title}" for review.`,
      });
    }
  } else if (action === 'approve_internal') {
    if (!['admin', 'team_leader'].includes(role)) {
      return res.status(403).json({ error: 'Only team leaders or admins can approve internally' });
    }
    const maxVer = db.prepare(`SELECT MAX(version_number) as v FROM revisions WHERE task_id = ?`).get(id);
    const ver = Math.max(1, Number(maxVer?.v || 1));

    db.prepare(`
      INSERT INTO revisions (task_id, version_number, action_type, reason_type, notes, created_by)
      VALUES (?, ?, 'approval', 'none', ?, ?)
    `).run(id, ver, String(notes || 'Approved internally by Team Leader').trim(), req.user.id);

    db.prepare(`
      UPDATE tasks
      SET status = 'am_review', status_changed_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    logActivity({ taskId: id, userId: req.user.id, action: 'approved_internally', details: { version: ver } });

    const amId = existing.client_am_id || existing.created_by;
    if (amId && amId !== req.user.id) {
      createNotification({
        userId: amId,
        taskId: id,
        type: 'approval',
        titleAr: `معتمد داخلياً وجاهز لمراجعة العميل (${existing.code})`,
        titleEn: `Internally Approved for AM Review (${existing.code})`,
        messageAr: `اعتمد ${req.user.name} التاسك "${existing.title}" وأصبح جاهزاً للعرض على العميل.`,
        messageEn: `${req.user.name} approved "${existing.title}" internally for client review.`,
      });
    }
  } else if (action === 'request_revision') {
    if (!['admin', 'account_manager', 'team_leader'].includes(role)) {
      return res.status(403).json({ error: 'Only managers or team leaders can request revisions' });
    }
    if (!String(notes || '').trim()) {
      return res.status(400).json({ error: 'Revision notes are required' });
    }
    const validReasons = ['client_change', 'execution_error', 'unclear_brief', 'internal_qa'];
    const safeReason = validReasons.includes(reasonType) ? reasonType : 'internal_qa';
    const maxVer = db.prepare(`SELECT MAX(version_number) as v FROM revisions WHERE task_id = ?`).get(id);
    const ver = Math.max(1, Number(maxVer?.v || 1));
    const cleanChecklist = Array.isArray(checklist)
      ? checklist.map((item) => String(item).trim()).filter(Boolean)
      : [];

    db.prepare(`
      INSERT INTO revisions (task_id, version_number, action_type, reason_type, notes, checklist_json, created_by)
      VALUES (?, ?, 'revision_request', ?, ?, ?, ?)
    `).run(id, ver, safeReason, String(notes).trim(), JSON.stringify(cleanChecklist), req.user.id);

    db.prepare(`
      UPDATE tasks
      SET status = 'revision_requested',
          revision_count = revision_count + 1,
          status_changed_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    logActivity({
      taskId: id,
      userId: req.user.id,
      action: 'revision_requested',
      details: { reasonType: safeReason, checklistCount: cleanChecklist.length },
    });

    const recipients = new Set([existing.assignee_id, existing.dept_leader_id].filter((uid) => uid && uid !== req.user.id));
    for (const userId of recipients) {
      createNotification({
        userId,
        taskId: id,
        type: 'revision',
        titleAr: `طلب تعديل جديد (${existing.code})`,
        titleEn: `Revision Requested (${existing.code})`,
        messageAr: `طلب ${req.user.name} تعديل على "${existing.title}": ${String(notes).slice(0, 120)}`,
        messageEn: `${req.user.name} requested a revision on "${existing.title}": ${String(notes).slice(0, 120)}`,
      });
    }
  } else if (action === 'approve_final') {
    if (!['admin', 'account_manager'].includes(role)) {
      return res.status(403).json({ error: 'Only Account Managers or Admins can grant final delivery approval' });
    }
    const maxVer = db.prepare(`SELECT MAX(version_number) as v FROM revisions WHERE task_id = ?`).get(id);
    const ver = Math.max(1, Number(maxVer?.v || 1));

    db.prepare(`
      INSERT INTO revisions (task_id, version_number, action_type, reason_type, notes, created_by)
      VALUES (?, ?, 'approval', 'none', ?, ?)
    `).run(id, ver, String(notes || 'Final client delivery approved').trim(), req.user.id);

    db.prepare(`
      UPDATE tasks
      SET status = 'delivered',
          delivered_at = datetime('now'),
          status_changed_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    logActivity({ taskId: id, userId: req.user.id, action: 'delivered_final' });

    // Trigger Cross-Department Handoff: notify downstream dependent tasks!
    const downstream = db.prepare(`
      SELECT t.*, d.leader_id as next_leader_id, d.name_ar as next_dept_ar, d.name_en as next_dept_en
      FROM tasks t
      LEFT JOIN departments d ON d.id = t.department_id
      WHERE t.depends_on_task_id = ? AND t.status != 'delivered'
    `).all(id);

    for (const nextTask of downstream) {
      const handoffTargets = new Set([nextTask.assignee_id, nextTask.next_leader_id].filter(Boolean));
      for (const uid of handoffTargets) {
        createNotification({
          userId: uid,
          taskId: nextTask.id,
          type: 'handoff',
          titleAr: `استلام مرحلي جاهز للتنفيذ (${nextTask.code})`,
          titleEn: `Cross-Department Handoff Ready (${nextTask.code})`,
          messageAr: `اكتمل التاسك السابق (${existing.code}) وأصبح "${nextTask.title}" جاهزاً للبدء في قسم ${nextTask.next_dept_ar}.`,
          messageEn: `Predecessor task (${existing.code}) is delivered. "${nextTask.title}" is now unlocked for ${nextTask.next_dept_en}.`,
        });
      }
      logActivity({
        taskId: nextTask.id,
        userId: req.user.id,
        action: 'handoff_unlocked',
        details: { fromTaskCode: existing.code },
      });
    }
  } else {
    return res.status(400).json({ error: `Unsupported transition action: ${action}` });
  }

  const updated = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  return res.json({ task: hydrateTask(updated) });
});

router.post('/:id/comments', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`${BASE_TASK_SELECT} WHERE t.id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ error: 'Comment body is required' });

  const info = db.prepare(`INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)`).run(id, req.user.id, body);
  const recipients = new Set(
    [existing.assignee_id, existing.dept_leader_id, existing.created_by].filter((uid) => uid && uid !== req.user.id)
  );
  for (const userId of recipients) {
    createNotification({
      userId,
      taskId: id,
      type: 'comment',
      titleAr: `تعليق جديد على ${existing.code}`,
      titleEn: `New Comment on ${existing.code}`,
      messageAr: `${req.user.name}: ${body.slice(0, 120)}`,
      messageEn: `${req.user.name}: ${body.slice(0, 120)}`,
    });
  }

  const created = db.prepare(`
    SELECT cm.*, u.name as user_name, u.role as user_role
    FROM comments cm LEFT JOIN users u ON u.id = cm.user_id WHERE cm.id = ?
  `).get(info.lastInsertRowid);

  return res.status(201).json({
    comment: {
      id: created.id,
      taskId: created.task_id,
      userId: created.user_id,
      userName: created.user_name,
      userRole: created.user_role,
      body: created.body,
      createdAt: created.created_at,
    },
  });
});

module.exports = router;
