const express = require('express');
const { db } = require('../db');
const { authenticate } = require('../middleware/auth');
const { computeSla } = require('../services/slaService');
const { getWorkloadSnapshot } = require('../services/workloadService');

const router = express.Router();

router.use(authenticate);

router.get('/overview', (_req, res) => {
  const tasks = db.prepare(`
    SELECT t.*, d.name_ar as dept_name_ar, d.name_en as dept_name_en, d.color as dept_color,
           c.name as client_name, u.name as assignee_name
    FROM tasks t
    LEFT JOIN departments d ON d.id = t.department_id
    LEFT JOIN clients c ON c.id = t.client_id
    LEFT JOIN users u ON u.id = t.assignee_id
  `).all();

  let activeCount = 0;
  let deliveredCount = 0;
  let deliveredOnTime = 0;
  let overdueCount = 0;
  let atRiskCount = 0;
  let pendingReviewCount = 0;
  let totalRevisions = 0;

  const statusCounts = {};
  const deptPerfMap = new Map();
  const urgentTasks = [];

  for (const t of tasks) {
    const sla = computeSla(t);
    statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
    totalRevisions += Number(t.revision_count || 0);

    if (!deptPerfMap.has(t.department_id)) {
      deptPerfMap.set(t.department_id, {
        departmentId: t.department_id,
        nameAr: t.dept_name_ar,
        nameEn: t.dept_name_en,
        color: t.dept_color,
        total: 0,
        active: 0,
        delivered: 0,
        deliveredOnTime: 0,
        overdue: 0,
        atRisk: 0,
        revisions: 0,
      });
    }
    const dp = deptPerfMap.get(t.department_id);
    dp.total++;
    dp.revisions += Number(t.revision_count || 0);

    if (t.status === 'delivered') {
      deliveredCount++;
      dp.delivered++;
      if (sla.onTime) {
        deliveredOnTime++;
        dp.deliveredOnTime++;
      }
    } else if (t.status !== 'draft') {
      activeCount++;
      dp.active++;
      if (t.status === 'internal_review' || t.status === 'am_review') {
        pendingReviewCount++;
      }
      if (sla.slaStatus === 'overdue') {
        overdueCount++;
        dp.overdue++;
      } else if (sla.slaStatus === 'at_risk') {
        atRiskCount++;
        dp.atRisk++;
      }

      if (sla.slaStatus === 'overdue' || sla.slaStatus === 'at_risk' || t.status === 'revision_requested') {
        urgentTasks.push({
          id: t.id,
          code: t.code,
          title: t.title,
          clientName: t.client_name,
          assigneeName: t.assignee_name,
          departmentNameAr: t.dept_name_ar,
          departmentNameEn: t.dept_name_en,
          departmentColor: t.dept_color,
          status: t.status,
          priority: t.priority,
          revisionCount: t.revision_count,
          internalDeadline: t.internal_deadline,
          clientDeadline: t.client_deadline,
          slaStatus: sla.slaStatus,
          hoursRemaining: sla.hoursRemaining,
        });
      }
    }
  }

  urgentTasks.sort((a, b) => a.hoursRemaining - b.hoursRemaining);

  // Revision root-cause breakdown
  const reasonRows = db.prepare(`
    SELECT reason_type, COUNT(*) as count
    FROM revisions
    WHERE action_type = 'revision_request'
    GROUP BY reason_type
  `).all();

  const revisionReasons = {
    client_change: 0,
    execution_error: 0,
    unclear_brief: 0,
    internal_qa: 0,
  };
  for (const r of reasonRows) {
    if (revisionReasons[r.reason_type] !== undefined) {
      revisionReasons[r.reason_type] = r.count;
    }
  }

  const workload = getWorkloadSnapshot();

  const onTimeRate = deliveredCount > 0 ? Math.round((deliveredOnTime / deliveredCount) * 100) : 100;
  const avgRevisions = tasks.length > 0 ? Math.round((totalRevisions / tasks.length) * 100) / 100 : 0;

  const departmentPerformance = Array.from(deptPerfMap.values()).map((dp) => ({
    ...dp,
    onTimeRate: dp.delivered > 0 ? Math.round((dp.deliveredOnTime / dp.delivered) * 100) : 100,
    avgRevisions: dp.total > 0 ? Math.round((dp.revisions / dp.total) * 100) / 100 : 0,
  }));

  res.json({
    kpis: {
      totalTasks: tasks.length,
      activeTasks: activeCount,
      deliveredTasks: deliveredCount,
      onTimeRate,
      overdueCount,
      atRiskCount,
      pendingReviewCount,
      avgRevisions,
      overloadedUsers: workload.summary.overloadedUsers,
      unassignedTasks: workload.summary.unassignedTasks,
    },
    statusCounts,
    revisionReasons,
    departmentPerformance,
    departmentWorkload: workload.departments.map((d) => ({
      id: d.id,
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      color: d.color,
      utilizationPct: d.utilizationPct,
      workloadStatus: d.workloadStatus,
      totalActivePoints: d.totalActivePoints,
      totalCapacity: d.totalCapacity,
      overloadedMembersCount: d.overloadedMembersCount,
      unassignedCount: d.unassignedTasks.length,
    })),
    urgentTasks: urgentTasks.slice(0, 12),
  });
});

module.exports = router;
