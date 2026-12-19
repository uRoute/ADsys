export type UserRole = 'admin' | 'account_manager' | 'team_leader' | 'member';
export type Lang = 'ar' | 'en';

export type TaskStatus =
  | 'draft'
  | 'triage'
  | 'assigned'
  | 'in_progress'
  | 'internal_review'
  | 'revision_requested'
  | 'am_review'
  | 'delivered';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SlaStatus = 'on_track' | 'at_risk' | 'overdue' | 'delivered';
export type WorkloadStatus = 'available' | 'busy' | 'overloaded';
export type RevisionReason = 'none' | 'client_change' | 'execution_error' | 'unclear_brief' | 'internal_qa';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  departmentId: number | null;
  departmentNameAr: string | null;
  departmentNameEn: string | null;
  departmentColor: string | null;
  dailyCapacityPoints: number;
  titleAr: string;
  titleEn: string;
  preferredLang: Lang;
  isActive?: boolean;
  // Optional live workload fields returned by /api/users & /api/workload
  activePoints?: number;
  availablePoints?: number;
  utilizationPct?: number;
  workloadStatus?: WorkloadStatus;
  activeTaskCount?: number;
  overdueCount?: number;
  atRiskCount?: number;
  tasks?: WorkloadTaskSummary[];
}

export interface DemoAccount {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  titleAr: string;
  titleEn: string;
  departmentNameAr: string | null;
  departmentNameEn: string | null;
  departmentColor: string | null;
}

export interface Department {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  leaderId: number | null;
  leaderName?: string | null;
  memberCount?: number;
  activeTaskCount?: number;
}

export interface Campaign {
  id: number;
  clientId: number;
  title: string;
  startDate: string;
  endDate: string;
  status: string;
  totalTasks: number;
  deliveredTasks: number;
}

export interface Client {
  id: number;
  name: string;
  industry: string;
  brandKitUrl: string;
  accountManagerId: number | null;
  accountManagerName?: string | null;
  status: string;
  notes: string;
  totalTasks: number;
  deliveredTasks: number;
  activeTasks: number;
  campaigns: Campaign[];
}

export interface TaskBrief {
  objective: string;
  channels?: string;
  dimensions?: string;
  referenceUrl?: string;
  tone?: string;
}

export interface TaskSla {
  slaStatus: SlaStatus;
  onTime: boolean;
  hoursRemaining: number;
  clientHoursRemaining: number;
  isClientOverdue: boolean;
}

export interface TaskBlockedBy {
  id: number;
  code: string;
  title: string;
  status: TaskStatus;
  isBlocked: boolean;
}

export interface TaskItem {
  id: number;
  code: string;
  title: string;
  taskType: string;
  brief: TaskBrief;
  status: TaskStatus;
  priority: TaskPriority;
  effortPoints: number;
  revisionCount: number;
  internalDeadline: string;
  clientDeadline: string;
  startedAt: string | null;
  deliveredAt: string | null;
  statusChangedAt: string;
  createdAt: string;
  updatedAt: string;
  clientId: number;
  clientName: string;
  clientBrandKitUrl: string;
  campaignId: number | null;
  campaignTitle: string | null;
  departmentId: number;
  departmentNameAr: string;
  departmentNameEn: string;
  departmentColor: string;
  departmentLeaderId: number | null;
  assigneeId: number | null;
  assigneeName: string | null;
  assigneeEmail: string | null;
  createdBy: number;
  creatorName: string;
  dependsOnTaskId: number | null;
  blockedBy: TaskBlockedBy | null;
  sla: TaskSla;
}

export interface RevisionEntry {
  id: number;
  taskId: number;
  versionNumber: number;
  actionType: 'submission' | 'revision_request' | 'approval';
  reasonType: RevisionReason;
  notes: string;
  checklist: string[];
  deliverableUrl: string;
  createdBy: number;
  actorName: string;
  actorRole: UserRole;
  createdAt: string;
}

export interface CommentEntry {
  id: number;
  taskId: number;
  userId: number;
  userName: string;
  userRole: UserRole;
  body: string;
  createdAt: string;
}

export interface DownstreamTask {
  id: number;
  code: string;
  title: string;
  status: TaskStatus;
  departmentNameAr: string;
  departmentNameEn: string;
}

export interface ActivityEntry {
  id: number;
  action: string;
  details: Record<string, unknown>;
  userName: string | null;
  createdAt: string;
}

export interface TaskDetailResponse {
  task: TaskItem;
  revisions: RevisionEntry[];
  comments: CommentEntry[];
  downstreamTasks: DownstreamTask[];
  activity: ActivityEntry[];
}

export interface WorkloadTaskSummary {
  id: number;
  code: string;
  title: string;
  clientName: string;
  departmentId: number;
  assigneeId: number | null;
  status: TaskStatus;
  priority: TaskPriority;
  effortPoints: number;
  internalDeadline: string;
  clientDeadline: string;
  slaStatus: SlaStatus;
}

export interface DepartmentWorkload {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  leaderId: number | null;
  leaderName: string | null;
  totalCapacity: number;
  totalActivePoints: number;
  utilizationPct: number;
  workloadStatus: WorkloadStatus;
  memberCount: number;
  overloadedMembersCount: number;
  unassignedTasks: WorkloadTaskSummary[];
  availableSuggestions: { id: number; name: string; utilizationPct: number; availablePoints: number }[];
  members: User[];
}

export interface WorkloadSnapshot {
  departments: DepartmentWorkload[];
  users: User[];
  summary: {
    totalActiveTasks: number;
    overloadedUsers: number;
    availableUsers: number;
    unassignedTasks: number;
  };
}

export interface NotificationItem {
  id: number;
  taskId: number | null;
  type: string;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReportOverview {
  kpis: {
    totalTasks: number;
    activeTasks: number;
    deliveredTasks: number;
    onTimeRate: number;
    overdueCount: number;
    atRiskCount: number;
    pendingReviewCount: number;
    avgRevisions: number;
    overloadedUsers: number;
    unassignedTasks: number;
  };
  statusCounts: Record<string, number>;
  revisionReasons: {
    client_change: number;
    execution_error: number;
    unclear_brief: number;
    internal_qa: number;
  };
  departmentPerformance: {
    departmentId: number;
    nameAr: string;
    nameEn: string;
    color: string;
    total: number;
    active: number;
    delivered: number;
    deliveredOnTime: number;
    overdue: number;
    atRisk: number;
    revisions: number;
    onTimeRate: number;
    avgRevisions: number;
  }[];
  departmentWorkload: {
    id: number;
    nameAr: string;
    nameEn: string;
    color: string;
    utilizationPct: number;
    workloadStatus: WorkloadStatus;
    totalActivePoints: number;
    totalCapacity: number;
    overloadedMembersCount: number;
    unassignedCount: number;
  }[];
  urgentTasks: {
    id: number;
    code: string;
    title: string;
    clientName: string;
    assigneeName: string | null;
    departmentNameAr: string;
    departmentNameEn: string;
    departmentColor: string;
    status: TaskStatus;
    priority: TaskPriority;
    revisionCount: number;
    internalDeadline: string;
    clientDeadline: string;
    slaStatus: SlaStatus;
    hoursRemaining: number;
  }[];
}
