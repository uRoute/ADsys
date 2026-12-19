import { SlaStatus, TaskPriority, TaskStatus, WorkloadStatus } from '../core/models';

export function statusBadgeClass(status: TaskStatus): string {
  switch (status) {
    case 'triage':
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    case 'assigned':
      return 'bg-sky-50 text-sky-700 border-sky-200/80';
    case 'in_progress':
      return 'bg-blue-50 text-blue-700 border-blue-200/80';
    case 'internal_review':
      return 'bg-violet-50 text-violet-700 border-violet-200/80';
    case 'revision_requested':
      return 'bg-rose-50 text-rose-700 border-rose-200/80';
    case 'am_review':
      return 'bg-amber-50 text-amber-800 border-amber-200/80';
    case 'delivered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    default:
      return 'bg-zinc-100 text-zinc-600 border-zinc-200';
  }
}

export function priorityBadgeClass(priority: TaskPriority): string {
  switch (priority) {
    case 'urgent':
      return 'bg-rose-600 text-white';
    case 'high':
      return 'bg-amber-600 text-white';
    case 'medium':
      return 'bg-zinc-700 text-white';
    default:
      return 'bg-zinc-200 text-zinc-700';
  }
}

export function slaBadgeClass(sla: SlaStatus): string {
  switch (sla) {
    case 'overdue':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'at_risk':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'delivered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-zinc-50 text-zinc-600 border-zinc-200';
  }
}

export function workloadBarClass(ws?: WorkloadStatus): string {
  switch (ws) {
    case 'overloaded':
      return 'bg-rose-600';
    case 'busy':
      return 'bg-amber-500';
    default:
      return 'bg-emerald-600';
  }
}

export function workloadBadgeClass(ws?: WorkloadStatus): string {
  switch (ws) {
    case 'overloaded':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'busy':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export function formatShortDate(iso: string | null | undefined, lang: 'ar' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
