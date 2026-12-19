import { Injectable, computed, signal } from '@angular/core';
import { Lang, RevisionReason, SlaStatus, TaskPriority, TaskStatus, UserRole, WorkloadStatus } from './models';

const DICT: Record<Lang, Record<string, string>> = {
  ar: {
    brandName: 'AgencyFlow',
    brandSub: 'نظام إدارة مهام الدعاية والإعلان',
    navDashboard: 'لوحة التحكم',
    navTasks: 'لوحة التاسكات',
    navWorkload: 'ضغط الشغل والسعة',
    navClients: 'العملاء والحملات',
    navReports: 'التقارير والاختناقات',
    navTeam: 'الأقسام والفريق',
    logout: 'تسجيل الخروج',
    loginTitle: 'تسجيل الدخول إلى AgencyFlow',
    loginSubtitle: 'تنظيم البريفات، توزيع ضغط الشغل، ومنع التأخير بين الأقسام',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    signIn: 'دخول',
    signingIn: 'جاري الدخول...',
    quickDemoTitle: 'دخول سريع لتجربة الأدوار (كلمة المرور: 123456)',
    notifications: 'التنبيهات',
    markAllRead: 'تحديد الكل كمقروء',
    runSlaScan: 'فحص المواعيد الآن',
    noNotifications: 'لا توجد تنبيهات جديدة حالياً',
    newTask: 'تاسك / بريف جديد',
    searchPlaceholder: 'ابحث بالكود أو العنوان أو العميل...',
    allDepartments: 'كل الأقسام',
    allClients: 'كل العملاء',
    allStatuses: 'كل الحالات',
    allSla: 'كل حالات الـ SLA',
    myTasksOnly: 'مهامي فقط',
    kanbanView: 'لوحة Kanban',
    listView: 'عرض جدول',
    activeTasks: 'تاسكات نشطة',
    overdue: 'متأخرة',
    atRisk: 'معرضة للخطر',
    onTimeRate: 'الالتزام بالمواعيد',
    pendingReview: 'بانتظار المراجعة',
    overloadedUsers: 'موظفين فوق الطاقة',
    avgRevisions: 'متوسط التعديلات',
    unassignedTasks: 'بدون توزيع (Triage)',
    departmentWorkload: 'ضغط الشغل حسب القسم',
    urgentActionQueue: 'تاسكات عاجلة ومتأخرة تحتاج متابعة',
    revisionRootCauses: 'أسباب التعديلات (Root Cause)',
    points: 'نقطة',
    capacity: 'السعة',
    available: 'متاح',
    busy: 'مضغوط',
    overloaded: 'فوق الطاقة',
    unassigned: 'غير مسند',
    reassign: 'إعادة توزيع',
    suggestedAvailable: 'مقترح (متاح الآن)',
    briefDetails: 'تفاصيل البريف الموحّد',
    objective: 'الهدف والوصف المطلوب',
    channels: 'القنوات المستهدفة',
    dimensions: 'المقاسات والمخرجات',
    tone: 'أسلوب الخطاب / التوجيه',
    referenceUrl: 'مرجع بصري / لينك',
    brandKit: 'ملف الهوية (Brand Kit)',
    handoffChain: 'تسلسل التسليم بين الأقسام (Handoff)',
    dependsOn: 'يعتمد على انتهاء',
    blocksNext: 'يفتح تلقائياً للمرحلة التالية',
    blockedNotice: 'مقفل لحين اعتماد التاسك السابق',
    revisionsHistory: 'سجل النسخ والتعديلات',
    comments: 'التعليقات والمتابعة',
    activityLog: 'السجل الزمني',
    addComment: 'اكتب تعليقاً أو متابعة...',
    send: 'إرسال',
    startWork: 'بدء التنفيذ',
    submitReview: 'رفع نسخة للمراجعة',
    approveInternal: 'اعتماد داخلي (للـ AM)',
    requestRevision: 'طلب تعديل',
    approveFinal: 'اعتماد نهائي وتسليم',
    deliverableUrl: 'رابط الملف / التسليم (Figma, Drive, Frame.io)',
    submissionNotes: 'ملاحظات النسخة المرفوعة',
    revisionReason: 'سبب التعديل (إلزامي للتحليل)',
    revisionNotes: 'تفاصيل التعديل المطلوب',
    revisionChecklist: 'قائمة التعديلات (سطر لكل بند)',
    submit: 'تأكيد',
    cancel: 'إلغاء',
    save: 'حفظ',
    close: 'إغلاق',
    client: 'العميل',
    campaign: 'الحملة',
    department: 'القسم',
    assignee: 'المسؤول عن التنفيذ',
    taskType: 'نوع التاسك',
    priority: 'الأولوية',
    effortPoints: 'نقاط الجهد',
    internalDeadline: 'الموعد الداخلي (قبل العميل بـ 24 ساعة)',
    clientDeadline: 'موعد تسليم العميل',
    hoursLeft: 'ساعة متبقية',
    hoursLate: 'ساعة تأخير',
    addClient: 'إضافة عميل جديد',
    addCampaign: 'حملة جديدة',
    addDepartment: 'إضافة قسم جديد',
    addMember: 'إضافة عضو جديد',
    clientName: 'اسم العميل',
    industry: 'المجال',
    accountManager: 'الـ Account Manager',
    campaignTitle: 'اسم الحملة',
    startDate: 'تاريخ البداية',
    endDate: 'تاريخ النهاية',
    noTasksFound: 'لا توجد تاسكات مطابقة للفلتر الحالي.',
    viewAll: 'عرض الكل',
    openTask: 'فتح التفاصيل',
    version: 'نسخة',
    workloadWarning: 'تنبيه: هذا الموظف مضغوط أو فوق طاقته الحالية!',
    editCapacity: 'تعديل السعة',
    deptPerformance: 'أداء الأقسام والالتزام بالمواعيد',
    delivered: 'تم التسليم',
    revisionsCount: 'التعديلات',
    memberName: 'الاسم',
    role: 'الصلاحية',
    dailyCapacity: 'السعة اليومية (نقاط)',
    deptNameAr: 'اسم القسم (عربي)',
    deptNameEn: 'اسم القسم (إنجليزي)',
    deptCode: 'الكود (مثلاً SEO)',
    color: 'اللون',
    edit: 'تعديل',
    delete: 'حذف',
    actions: 'إجراءات',
    editDepartment: 'تعديل القسم',
    editMember: 'تعديل بيانات العضو',
    leader: 'قائد القسم (TL)',
    titleAr: 'المسمى الوظيفي (عربي)',
    titleEn: 'المسمى الوظيفي (إنجليزي)',
    newPasswordOptional: 'كلمة مرور جديدة (اختياري)',
    confirmDeleteDept: 'هل أنت متأكد من حذف هذا القسم؟',
    confirmDeleteMember: 'هل أنت متأكد من حذف هذا العضو من الفريق؟',
  },
  en: {
    brandName: 'AgencyFlow',
    brandSub: 'Agency Task & Workflow System',
    navDashboard: 'Dashboard',
    navTasks: 'Tasks Board',
    navWorkload: 'Workload & Capacity',
    navClients: 'Clients & Campaigns',
    navReports: 'Reports & Bottlenecks',
    navTeam: 'Departments & Team',
    logout: 'Sign Out',
    loginTitle: 'Sign in to AgencyFlow',
    loginSubtitle: 'Structured briefs, balanced workloads, and zero missed handoffs',
    email: 'Email Address',
    password: 'Password',
    signIn: 'Sign In',
    signingIn: 'Signing in...',
    quickDemoTitle: 'Quick Demo Login by Role (Password: 123456)',
    notifications: 'Notifications',
    markAllRead: 'Mark all read',
    runSlaScan: 'Run SLA Check',
    noNotifications: 'You are all caught up!',
    newTask: 'New Task / Brief',
    searchPlaceholder: 'Search by code, title, or client...',
    allDepartments: 'All Departments',
    allClients: 'All Clients',
    allStatuses: 'All Statuses',
    allSla: 'All SLA States',
    myTasksOnly: 'My Tasks Only',
    kanbanView: 'Kanban',
    listView: 'Table',
    activeTasks: 'Active Tasks',
    overdue: 'Overdue',
    atRisk: 'At Risk',
    onTimeRate: 'On-Time Delivery',
    pendingReview: 'Pending Review',
    overloadedUsers: 'Overloaded Members',
    avgRevisions: 'Avg Revisions / Task',
    unassignedTasks: 'In Triage (Unassigned)',
    departmentWorkload: 'Department Workload Heatmap',
    urgentActionQueue: 'Urgent, Overdue & Revision Queue',
    revisionRootCauses: 'Revision Root-Cause Breakdown',
    points: 'pts',
    capacity: 'Capacity',
    available: 'Available',
    busy: 'Busy',
    overloaded: 'Overloaded',
    unassigned: 'Unassigned',
    reassign: 'Reassign',
    suggestedAvailable: 'Suggested (Available)',
    briefDetails: 'Structured Brief',
    objective: 'Objective & Requirements',
    channels: 'Target Channels',
    dimensions: 'Dimensions / Deliverables',
    tone: 'Tone & Direction',
    referenceUrl: 'Reference Link',
    brandKit: 'Client Brand Kit',
    handoffChain: 'Cross-Department Handoff Chain',
    dependsOn: 'Depends on',
    blocksNext: 'Automatically unlocks next stage',
    blockedNotice: 'Locked until predecessor task is delivered',
    revisionsHistory: 'Version & Revision History',
    comments: 'Comments & Discussion',
    activityLog: 'Activity Timeline',
    addComment: 'Write a comment or update...',
    send: 'Send',
    startWork: 'Start Task',
    submitReview: 'Submit for Review',
    approveInternal: 'Approve Internally (to AM)',
    requestRevision: 'Request Revision',
    approveFinal: 'Final Approve & Deliver',
    deliverableUrl: 'Deliverable URL (Figma, Drive, Frame.io)',
    submissionNotes: 'Submission Notes',
    revisionReason: 'Revision Root Cause (Required)',
    revisionNotes: 'Revision Details',
    revisionChecklist: 'Checklist Items (one per line)',
    submit: 'Confirm',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    client: 'Client',
    campaign: 'Campaign',
    department: 'Department',
    assignee: 'Assignee',
    taskType: 'Task Type',
    priority: 'Priority',
    effortPoints: 'Effort Points',
    internalDeadline: 'Internal Deadline (24h buffer)',
    clientDeadline: 'Client Deadline',
    hoursLeft: 'h left',
    hoursLate: 'h overdue',
    addClient: 'Add Client',
    addCampaign: 'Add Campaign',
    addDepartment: 'Add Department',
    addMember: 'Add Member',
    clientName: 'Client Name',
    industry: 'Industry',
    accountManager: 'Account Manager',
    campaignTitle: 'Campaign Title',
    startDate: 'Start Date',
    endDate: 'End Date',
    noTasksFound: 'No tasks match the current filters.',
    viewAll: 'View All',
    openTask: 'Open Details',
    version: 'v',
    workloadWarning: 'Warning: This teammate is currently busy or overloaded!',
    editCapacity: 'Edit Capacity',
    deptPerformance: 'Department Performance & On-Time Delivery',
    delivered: 'Delivered',
    revisionsCount: 'Revisions',
    memberName: 'Full Name',
    role: 'Role',
    dailyCapacity: 'Daily Capacity (pts)',
    deptNameAr: 'Department Name (Arabic)',
    deptNameEn: 'Department Name (English)',
    deptCode: 'Code (e.g. SEO)',
    color: 'Color',
    edit: 'Edit',
    delete: 'Delete',
    actions: 'Actions',
    editDepartment: 'Edit Department',
    editMember: 'Edit Team Member',
    leader: 'Department Leader (TL)',
    titleAr: 'Job Title (Arabic)',
    titleEn: 'Job Title (English)',
    newPasswordOptional: 'New Password (optional)',
    confirmDeleteDept: 'Are you sure you want to delete this department?',
    confirmDeleteMember: 'Are you sure you want to remove this team member?',
  },
};

const ROLE_LABELS: Record<Lang, Record<UserRole, string>> = {
  ar: {
    admin: 'إدارة / عمليات',
    account_manager: 'Account Manager',
    team_leader: 'قائد فريق (TL)',
    member: 'فريق التنفيذ',
  },
  en: {
    admin: 'Admin / Ops',
    account_manager: 'Account Manager',
    team_leader: 'Team Leader',
    member: 'Execution Member',
  },
};

const STATUS_LABELS: Record<Lang, Record<TaskStatus, string>> = {
  ar: {
    draft: 'مسودة',
    triage: 'في انتظار التوزيع',
    assigned: 'تم الإسناد',
    in_progress: 'جاري التنفيذ',
    internal_review: 'مراجعة داخلية (TL)',
    revision_requested: 'مطلوب تعديل',
    am_review: 'مراجعة الـ AM / العميل',
    delivered: 'تم التسليم',
  },
  en: {
    draft: 'Draft',
    triage: 'Triage Queue',
    assigned: 'Assigned',
    in_progress: 'In Progress',
    internal_review: 'Internal Review',
    revision_requested: 'Revision Needed',
    am_review: 'AM / Client Review',
    delivered: 'Delivered',
  },
};

const PRIORITY_LABELS: Record<Lang, Record<TaskPriority, string>> = {
  ar: { low: 'منخفضة', medium: 'متوسطة', high: 'عالية', urgent: 'عاجل جداً' },
  en: { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' },
};

const SLA_LABELS: Record<Lang, Record<SlaStatus, string>> = {
  ar: { on_track: 'في الموعد', at_risk: 'معرض للخطر', overdue: 'متأخر', delivered: 'مُسلّم' },
  en: { on_track: 'On Track', at_risk: 'At Risk', overdue: 'Overdue', delivered: 'Delivered' },
};

const WORKLOAD_LABELS: Record<Lang, Record<WorkloadStatus, string>> = {
  ar: { available: 'متاح', busy: 'مضغوط', overloaded: 'فوق الطاقة' },
  en: { available: 'Available', busy: 'Busy', overloaded: 'Overloaded' },
};

const REASON_LABELS: Record<Lang, Record<RevisionReason, string>> = {
  ar: {
    none: '—',
    client_change: 'تعديل من العميل',
    execution_error: 'خطأ تنفيذ',
    unclear_brief: 'بريف غير مكتمل',
    internal_qa: 'مراجعة جودة داخلية',
  },
  en: {
    none: '—',
    client_change: 'Client Change',
    execution_error: 'Execution Error',
    unclear_brief: 'Unclear Brief',
    internal_qa: 'Internal QA',
  },
};

const TASK_TYPE_LABELS: Record<Lang, Record<string, string>> = {
  ar: {
    design_post: 'تصميم سوشيال / بوست',
    reel_video: 'ريل / مونتاج فيديو',
    copywriting: 'كتابة محتوى / سكريبت',
    media_buying: 'حملة إعلانات (Media Buying)',
    motion_graphic: 'موشن جرافيك',
    campaign_strategy: 'استراتيجية / موديريشن',
  },
  en: {
    design_post: 'Graphic Design / Post',
    reel_video: 'Reel / Video Edit',
    copywriting: 'Copywriting / Script',
    media_buying: 'Media Buying Campaign',
    motion_graphic: 'Motion Graphic',
    campaign_strategy: 'Strategy / Moderation',
  },
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>((localStorage.getItem('adsys_lang') as Lang) || 'ar');
  readonly isRtl = computed(() => this.lang() === 'ar');

  constructor() {
    this.applyDocumentLang(this.lang());
  }

  setLang(next: Lang): void {
    this.lang.set(next);
    localStorage.setItem('adsys_lang', next);
    this.applyDocumentLang(next);
  }

  toggleLang(): Lang {
    const next: Lang = this.lang() === 'ar' ? 'en' : 'ar';
    this.setLang(next);
    return next;
  }

  private applyDocumentLang(l: Lang): void {
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  }

  t(key: string): string {
    return DICT[this.lang()][key] ?? key;
  }

  roleLabel(role: UserRole): string {
    return ROLE_LABELS[this.lang()][role] ?? role;
  }

  statusLabel(status: TaskStatus): string {
    return STATUS_LABELS[this.lang()][status] ?? status;
  }

  priorityLabel(priority: TaskPriority): string {
    return PRIORITY_LABELS[this.lang()][priority] ?? priority;
  }

  slaLabel(sla: SlaStatus): string {
    return SLA_LABELS[this.lang()][sla] ?? sla;
  }

  workloadLabel(ws: WorkloadStatus): string {
    return WORKLOAD_LABELS[this.lang()][ws] ?? ws;
  }

  reasonLabel(r: RevisionReason): string {
    return REASON_LABELS[this.lang()][r] ?? r;
  }

  taskTypeLabel(tt: string): string {
    return TASK_TYPE_LABELS[this.lang()][tt] ?? tt;
  }

  pick(ar?: string | null, en?: string | null): string {
    return this.lang() === 'ar' ? ar || en || '' : en || ar || '';
  }
}
