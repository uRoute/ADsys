const { db } = require('../db');
const { computeSla } = require('./slaService');

function getWorkloadStatus(utilizationPct) {
  if (utilizationPct > 90) return 'overloaded';
  if (utilizationPct >= 70) return 'busy';
  return 'available';
}

/**
 * Computes active workload across all departments and users.
 * Active tasks = status NOT IN ('draft', 'delivered').
 * Each user's active load is compared against their active capacity (daily_capacity_points).
 */
function getWorkloadSnapshot(departmentIdFilter = null) {
  const departments = db.prepare(`
    SELECT d.*, u.name as leader_name
    FROM departments d
    LEFT JOIN users u ON u.id = d.leader_id
    ORDER BY d.id ASC
  `).all();

  const users = db.prepare(`
    SELECT u.*, d.name_ar as department_name_ar, d.name_en as department_name_en, d.color as department_color
    FROM users u
    LEFT JOIN departments d ON d.id = u.department_id
    WHERE u.is_active = 1
    ORDER BY u.department_id ASC, u.role ASC, u.name ASC
  `).all();

  const activeTasks = db.prepare(`
    SELECT t.*, c.name as client_name
    FROM tasks t
    LEFT JOIN clients c ON c.id = t.client_id
    WHERE t.status NOT IN ('draft', 'delivered')
    ORDER BY t.internal_deadline ASC
  `).all();

  const tasksByAssignee = new Map();
  const unassignedByDept = new Map();

  for (const t of activeTasks) {
    const sla = computeSla(t);
    const enriched = {
      id: t.id,
      code: t.code,
      title: t.title,
      clientName: t.client_name,
      departmentId: t.department_id,
      assigneeId: t.assignee_id,
      status: t.status,
      priority: t.priority,
      effortPoints: t.effort_points,
      internalDeadline: t.internal_deadline,
      clientDeadline: t.client_deadline,
      slaStatus: sla.slaStatus,
    };

    if (t.assignee_id) {
      if (!tasksByAssignee.has(t.assignee_id)) tasksByAssignee.set(t.assignee_id, []);
      tasksByAssignee.get(t.assignee_id).push(enriched);
    } else {
      if (!unassignedByDept.has(t.department_id)) unassignedByDept.set(t.department_id, []);
      unassignedByDept.get(t.department_id).push(enriched);
    }
  }

  const userMetrics = users.map((u) => {
    const tasks = tasksByAssignee.get(u.id) || [];
    const activePoints = tasks.reduce((sum, t) => sum + Number(t.effortPoints || 0), 0);
    const capacity = Math.max(1, Number(u.daily_capacity_points || 10));
    const utilizationPct = Math.round((activePoints / capacity) * 100);
    const workloadStatus = getWorkloadStatus(utilizationPct);
    const overdueCount = tasks.filter((t) => t.slaStatus === 'overdue').length;
    const atRiskCount = tasks.filter((t) => t.slaStatus === 'at_risk').length;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      titleAr: u.title_ar,
      titleEn: u.title_en,
      departmentId: u.department_id,
      departmentNameAr: u.department_name_ar,
      departmentNameEn: u.department_name_en,
      departmentColor: u.department_color,
      dailyCapacityPoints: capacity,
      activePoints,
      availablePoints: Math.max(0, capacity - activePoints),
      utilizationPct,
      workloadStatus,
      activeTaskCount: tasks.length,
      overdueCount,
      atRiskCount,
      tasks,
    };
  });

  const deptSummaries = departments
    .filter((d) => !departmentIdFilter || d.id === Number(departmentIdFilter))
    .map((d) => {
      const members = userMetrics.filter((u) => u.departmentId === d.id);
      const executionMembers = members.filter((u) => u.role === 'member' || u.role === 'team_leader');
      const totalCapacity = executionMembers.reduce((s, m) => s + m.dailyCapacityPoints, 0);
      const totalActivePoints = executionMembers.reduce((s, m) => s + m.activePoints, 0);
      const utilizationPct = totalCapacity > 0 ? Math.round((totalActivePoints / totalCapacity) * 100) : 0;
      const unassignedTasks = unassignedByDept.get(d.id) || [];

      const availableSuggestions = executionMembers
        .filter((m) => m.workloadStatus === 'available')
        .sort((a, b) => a.utilizationPct - b.utilizationPct)
        .map((m) => ({
          id: m.id,
          name: m.name,
          utilizationPct: m.utilizationPct,
          availablePoints: m.availablePoints,
        }));

      return {
        id: d.id,
        code: d.code,
        nameAr: d.name_ar,
        nameEn: d.name_en,
        color: d.color,
        leaderId: d.leader_id,
        leaderName: d.leader_name,
        totalCapacity,
        totalActivePoints,
        utilizationPct,
        workloadStatus: getWorkloadStatus(utilizationPct),
        memberCount: executionMembers.length,
        overloadedMembersCount: executionMembers.filter((m) => m.workloadStatus === 'overloaded').length,
        unassignedTasks,
        availableSuggestions,
        members: executionMembers,
      };
    });

  return {
    departments: deptSummaries,
    users: departmentIdFilter
      ? userMetrics.filter((u) => u.departmentId === Number(departmentIdFilter))
      : userMetrics,
    summary: {
      totalActiveTasks: activeTasks.length,
      overloadedUsers: userMetrics.filter((u) => u.workloadStatus === 'overloaded').length,
      availableUsers: userMetrics.filter((u) => u.workloadStatus === 'available' && u.departmentId).length,
      unassignedTasks: activeTasks.filter((t) => !t.assignee_id).length,
    },
  };
}

module.exports = {
  getWorkloadStatus,
  getWorkloadSnapshot,
};
