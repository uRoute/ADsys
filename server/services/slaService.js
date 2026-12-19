const { db, createNotification } = require('../db');

function parseDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Computes live SLA health for a task:
 * - delivered (plus onTime boolean)
 * - overdue (past internal_deadline or client_deadline)
 * - at_risk (< 24h left to internal_deadline, OR not started after 50% of time window elapsed)
 * - on_track
 */
function computeSla(task, now = new Date()) {
  const internalDl = parseDate(task.internal_deadline);
  const clientDl = parseDate(task.client_deadline);
  const createdAt = parseDate(task.created_at) || now;

  if (task.status === 'delivered') {
    const deliveredAt = parseDate(task.delivered_at) || now;
    const onTime = clientDl ? deliveredAt.getTime() <= clientDl.getTime() : true;
    return {
      slaStatus: 'delivered',
      onTime,
      hoursRemaining: 0,
      clientHoursRemaining: 0,
      isClientOverdue: !onTime,
    };
  }

  const hoursRemaining = internalDl
    ? Math.round(((internalDl.getTime() - now.getTime()) / 3600000) * 10) / 10
    : 999;
  const clientHoursRemaining = clientDl
    ? Math.round(((clientDl.getTime() - now.getTime()) / 3600000) * 10) / 10
    : 999;

  if (hoursRemaining < 0 || clientHoursRemaining < 0) {
    return {
      slaStatus: 'overdue',
      onTime: false,
      hoursRemaining,
      clientHoursRemaining,
      isClientOverdue: clientHoursRemaining < 0,
    };
  }

  const totalWindowMs = internalDl ? Math.max(internalDl.getTime() - createdAt.getTime(), 3600000) : 1;
  const elapsedRatio = (now.getTime() - createdAt.getTime()) / totalWindowMs;
  const notStarted = ['draft', 'triage', 'assigned'].includes(task.status);

  if (hoursRemaining <= 24 || (notStarted && elapsedRatio >= 0.5)) {
    return {
      slaStatus: 'at_risk',
      onTime: true,
      hoursRemaining,
      clientHoursRemaining,
      isClientOverdue: false,
    };
  }

  return {
    slaStatus: 'on_track',
    onTime: true,
    hoursRemaining,
    clientHoursRemaining,
    isClientOverdue: false,
  };
}

/**
 * Scans all active tasks and emits deduplicated SLA notifications:
 * - at_risk -> assignee & department leader
 * - overdue -> assignee, department leader, and escalation to Account Manager + Admins
 */
function runSlaScan() {
  const now = new Date();
  const dayBucket = now.toISOString().slice(0, 10);

  const tasks = db.prepare(`
    SELECT t.*, d.leader_id as dept_leader_id, c.account_manager_id as client_am_id
    FROM tasks t
    LEFT JOIN departments d ON d.id = t.department_id
    LEFT JOIN clients c ON c.id = t.client_id
    WHERE t.status NOT IN ('delivered', 'draft')
  `).all();

  const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin' AND is_active = 1`).all();

  let generated = 0;

  for (const task of tasks) {
    const sla = computeSla(task, now);
    if (sla.slaStatus === 'at_risk') {
      const recipients = new Set([task.assignee_id, task.dept_leader_id].filter(Boolean));
      for (const userId of recipients) {
        createNotification({
          userId,
          taskId: task.id,
          type: 'at_risk',
          dedupeKey: `at_risk:${task.id}:${dayBucket}`,
          titleAr: `تنبيه: تاسك معرض للخطر (${task.code})`,
          titleEn: `At-Risk Alert (${task.code})`,
          messageAr: `التاسك "${task.title}" متبقي له ${Math.max(0, Math.round(sla.hoursRemaining))} ساعة على الموعد الداخلي.`,
          messageEn: `Task "${task.title}" has ${Math.max(0, Math.round(sla.hoursRemaining))}h left before internal deadline.`,
        });
        generated++;
      }
    } else if (sla.slaStatus === 'overdue') {
      const directRecipients = new Set([task.assignee_id, task.dept_leader_id].filter(Boolean));
      for (const userId of directRecipients) {
        createNotification({
          userId,
          taskId: task.id,
          type: 'overdue',
          dedupeKey: `overdue:${task.id}:${dayBucket}`,
          titleAr: `تأخير عن الموعد (${task.code})`,
          titleEn: `Overdue Task (${task.code})`,
          messageAr: `تجاوز التاسك "${task.title}" الموعد الداخلي بـ ${Math.abs(Math.round(sla.hoursRemaining))} ساعة.`,
          messageEn: `Task "${task.title}" is overdue by ${Math.abs(Math.round(sla.hoursRemaining))}h.`,
        });
        generated++;
      }

      // Escalate to Account Manager & Admins when overdue by > 4h or past client deadline
      if (sla.hoursRemaining <= -4 || sla.isClientOverdue) {
        const escalationRecipients = new Set([
          task.client_am_id,
          task.created_by,
          ...admins.map((a) => a.id),
        ].filter(Boolean));

        for (const userId of escalationRecipients) {
          createNotification({
            userId,
            taskId: task.id,
            type: 'escalation',
            dedupeKey: `escalation:${task.id}:${dayBucket}`,
            titleAr: `تصعيد إداري: تأخير حرج (${task.code})`,
            titleEn: `SLA Escalation (${task.code})`,
            messageAr: `التاسك "${task.title}" متأخر ويحتاج تدخل فوري أو إعادة توزيع قبل موعد العميل.`,
            messageEn: `Task "${task.title}" requires urgent intervention or reassignment before client deadline.`,
          });
          generated++;
        }
      }
    }
  }

  return { scanned: tasks.length, alertsChecked: generated };
}

module.exports = {
  computeSla,
  runSlaScan,
};
