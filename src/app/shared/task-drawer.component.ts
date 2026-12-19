import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { I18nService } from '../core/i18n.service';
import { RevisionReason, TaskDetailResponse, User } from '../core/models';
import { IconComponent } from './icon.component';
import { formatShortDate, priorityBadgeClass, slaBadgeClass, statusBadgeClass } from './ui-helpers';

@Component({
  selector: 'app-task-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    @if (taskId) {
      <div class="fixed inset-0 z-50 bg-zinc-950/40 flex justify-end" (click)="close.emit()">
        <div
          class="bg-white w-full max-w-2xl h-full overflow-y-auto shadow-2xl border-s border-zinc-200 flex flex-col"
          (click)="$event.stopPropagation()"
        >
          @if (loading()) {
            <div class="p-10 text-center text-xs text-zinc-500">Loading...</div>
          } @else if (detail(); as d) {
            <!-- Header -->
            <div class="px-6 py-4 border-b border-zinc-200 sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span class="text-xs font-semibold text-zinc-500 font-mono">{{ d.task.code }}</span>
                    <span class="text-[11px] font-medium px-2 py-0.5 rounded-md border" [class]="statusBadgeClass(d.task.status)">
                      {{ i18n.statusLabel(d.task.status) }}
                    </span>
                    <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded" [class]="priorityBadgeClass(d.task.priority)">
                      {{ i18n.priorityLabel(d.task.priority) }}
                    </span>
                    <span class="text-[11px] font-medium px-2 py-0.5 rounded-md border" [class]="slaBadgeClass(d.task.sla.slaStatus)">
                      {{ i18n.slaLabel(d.task.sla.slaStatus) }}
                    </span>
                  </div>
                  <h2 class="text-base font-bold text-zinc-900 leading-snug">{{ d.task.title }}</h2>
                  <div class="text-xs text-zinc-500 mt-1 flex flex-wrap items-center gap-2">
                    <span>{{ d.task.clientName }}</span>
                    @if (d.task.campaignTitle) {
                      <span class="text-zinc-300">·</span>
                      <span>{{ d.task.campaignTitle }}</span>
                    }
                    <span class="text-zinc-300">·</span>
                    <span>{{ i18n.pick(d.task.departmentNameAr, d.task.departmentNameEn) }}</span>
                    <span class="text-zinc-300">·</span>
                    <span class="tabular-nums">{{ d.task.effortPoints }} {{ i18n.t('points') }}</span>
                  </div>
                </div>
                <button
                  (click)="close.emit()"
                  class="w-8 h-8 rounded-lg hover:bg-zinc-100 flex items-center justify-center text-zinc-500 shrink-0 cursor-pointer"
                >
                  <app-icon name="x" [size]="16" />
                </button>
              </div>
            </div>

            <div class="p-6 space-y-5 flex-1">
              @if (actionError()) {
                <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {{ actionError() }}
                </div>
              }

              <!-- Workflow Action Bar -->
              @if (d.task.status !== 'delivered') {
                <div class="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/90 space-y-3">
                  <div class="flex flex-wrap items-center gap-2">
                    @if (canStart(d)) {
                      <button
                        (click)="runSimpleTransition('start')"
                        [disabled]="submitting() || d.task.blockedBy?.isBlocked"
                        class="h-8 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <app-icon name="play" [size]="13" />
                        <span>{{ i18n.t('startWork') }}</span>
                      </button>
                    }

                    @if (canSubmitReview(d)) {
                      <button
                        (click)="activeActionPanel.set(activeActionPanel() === 'submit' ? null : 'submit')"
                        class="h-8 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <app-icon name="upload" [size]="13" />
                        <span>{{ i18n.t('submitReview') }}</span>
                      </button>
                    }

                    @if (canApproveInternal(d)) {
                      <button
                        (click)="runSimpleTransition('approve_internal')"
                        [disabled]="submitting()"
                        class="h-8 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <app-icon name="check" [size]="13" />
                        <span>{{ i18n.t('approveInternal') }}</span>
                      </button>
                    }

                    @if (canRequestRevision(d)) {
                      <button
                        (click)="activeActionPanel.set(activeActionPanel() === 'revision' ? null : 'revision')"
                        class="h-8 px-3.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <app-icon name="refresh" [size]="13" />
                        <span>{{ i18n.t('requestRevision') }}</span>
                      </button>
                    }

                    @if (canApproveFinal(d)) {
                      <button
                        (click)="runSimpleTransition('approve_final')"
                        [disabled]="submitting()"
                        class="h-8 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <app-icon name="check" [size]="13" />
                        <span>{{ i18n.t('approveFinal') }}</span>
                      </button>
                    }
                  </div>

                  @if (d.task.blockedBy?.isBlocked) {
                    <div class="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg flex items-center gap-2">
                      <app-icon name="lock" [size]="14" />
                      <span>{{ i18n.t('blockedNotice') }}: {{ d.task.blockedBy?.code }} — {{ d.task.blockedBy?.title }}</span>
                    </div>
                  }

                  @if (activeActionPanel() === 'submit') {
                    <div class="p-3.5 rounded-lg bg-white border border-zinc-200 space-y-2.5">
                      <input
                        type="url"
                        [(ngModel)]="deliverableUrl"
                        [placeholder]="i18n.t('deliverableUrl')"
                        class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs"
                      />
                      <textarea
                        [(ngModel)]="submissionNotes"
                        rows="2"
                        [placeholder]="i18n.t('submissionNotes')"
                        class="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs"
                      ></textarea>
                      <div class="flex justify-end gap-2">
                        <button (click)="activeActionPanel.set(null)" class="px-3 py-1.5 text-xs font-medium text-zinc-600 cursor-pointer">
                          {{ i18n.t('cancel') }}
                        </button>
                        <button
                          (click)="submitDeliverable()"
                          [disabled]="submitting()"
                          class="px-4 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
                        >
                          {{ i18n.t('submit') }}
                        </button>
                      </div>
                    </div>
                  }

                  @if (activeActionPanel() === 'revision') {
                    <div class="p-3.5 rounded-lg bg-white border border-rose-200 space-y-2.5">
                      <div>
                        <label class="block text-[11px] font-medium text-zinc-700 mb-1">{{ i18n.t('revisionReason') }}</label>
                        <select [(ngModel)]="revisionReason" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
                          <option value="internal_qa">{{ i18n.reasonLabel('internal_qa') }}</option>
                          <option value="client_change">{{ i18n.reasonLabel('client_change') }}</option>
                          <option value="execution_error">{{ i18n.reasonLabel('execution_error') }}</option>
                          <option value="unclear_brief">{{ i18n.reasonLabel('unclear_brief') }}</option>
                        </select>
                      </div>
                      <textarea
                        [(ngModel)]="revisionNotes"
                        rows="2"
                        [placeholder]="i18n.t('revisionNotes')"
                        class="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs"
                      ></textarea>
                      <textarea
                        [(ngModel)]="revisionChecklistRaw"
                        rows="3"
                        [placeholder]="i18n.t('revisionChecklist')"
                        class="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs"
                      ></textarea>
                      <div class="flex justify-end gap-2">
                        <button (click)="activeActionPanel.set(null)" class="px-3 py-1.5 text-xs font-medium text-zinc-600 cursor-pointer">
                          {{ i18n.t('cancel') }}
                        </button>
                        <button
                          (click)="submitRevisionRequest()"
                          [disabled]="submitting()"
                          class="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                        >
                          {{ i18n.t('submit') }}
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }

              <!-- Deadlines & Assignee -->
              <div class="grid sm:grid-cols-2 gap-3">
                <div class="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                  <div class="text-[11px] font-medium text-zinc-500 mb-0.5">{{ i18n.t('internalDeadline') }}</div>
                  <div class="text-xs font-semibold text-zinc-900 tabular-nums">{{ formatShortDate(d.task.internalDeadline, i18n.lang()) }}</div>
                  <div class="text-[11px] font-medium text-zinc-500 mt-2.5 mb-0.5">{{ i18n.t('clientDeadline') }}</div>
                  <div class="text-xs font-semibold text-zinc-900 tabular-nums">{{ formatShortDate(d.task.clientDeadline, i18n.lang()) }}</div>
                </div>

                <div class="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                  <div class="text-[11px] font-medium text-zinc-500 mb-1.5">{{ i18n.t('assignee') }}</div>
                  @if (auth.canReassign() && users.length > 0 && d.task.status !== 'delivered') {
                    <select
                      [ngModel]="d.task.assigneeId"
                      (ngModelChange)="reassign($event)"
                      class="w-full h-9 px-2.5 rounded-lg border border-zinc-300 bg-white text-xs font-medium text-zinc-800"
                    >
                      <option [ngValue]="null">{{ i18n.t('unassigned') }}</option>
                      @for (u of usersForDept(d.task.departmentId); track u.id) {
                        <option [ngValue]="u.id">
                          {{ u.name }} ({{ u.utilizationPct ?? 0 }}% · {{ i18n.workloadLabel(u.workloadStatus || 'available') }})
                        </option>
                      }
                    </select>
                  } @else {
                    <div class="text-xs font-semibold text-zinc-900">{{ d.task.assigneeName || i18n.t('unassigned') }}</div>
                  }
                  @if (d.task.clientBrandKitUrl) {
                    <a
                      [href]="d.task.clientBrandKitUrl"
                      target="_blank"
                      rel="noopener"
                      class="inline-flex items-center gap-1 mt-2.5 text-[11px] font-medium text-blue-600 hover:underline"
                    >
                      <span>{{ i18n.t('brandKit') }}</span>
                      <app-icon name="external" [size]="11" />
                    </a>
                  }
                </div>
              </div>

              <!-- Cross-Department Handoff -->
              @if (d.task.blockedBy || d.downstreamTasks.length > 0) {
                <div class="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
                  <div class="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                    <app-icon name="link" [size]="14" />
                    <span>{{ i18n.t('handoffChain') }}</span>
                  </div>
                  @if (d.task.blockedBy; as prev) {
                    <div class="text-xs text-zinc-700 flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-zinc-200/80">
                      <span>{{ i18n.t('dependsOn') }}: <strong class="font-mono">{{ prev.code }}</strong> — {{ prev.title }}</span>
                      <span class="px-2 py-0.5 rounded text-[11px] font-medium border" [class]="statusBadgeClass(prev.status)">
                        {{ i18n.statusLabel(prev.status) }}
                      </span>
                    </div>
                  }
                  @for (next of d.downstreamTasks; track next.id) {
                    <div class="text-xs text-zinc-700 flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-zinc-200/80">
                      <span>{{ i18n.t('blocksNext') }}: <strong class="font-mono">{{ next.code }}</strong> ({{ i18n.pick(next.departmentNameAr, next.departmentNameEn) }})</span>
                      <span class="px-2 py-0.5 rounded text-[11px] font-medium border" [class]="statusBadgeClass(next.status)">
                        {{ i18n.statusLabel(next.status) }}
                      </span>
                    </div>
                  }
                </div>
              }

              <!-- Brief -->
              <div class="p-4 rounded-xl border border-zinc-200/90 bg-white space-y-2.5">
                <div class="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <app-icon name="file" [size]="14" />
                  <span>{{ i18n.t('briefDetails') }}</span>
                </div>
                <p class="text-sm text-zinc-700 leading-relaxed">{{ d.task.brief.objective }}</p>
                <div class="grid sm:grid-cols-2 gap-2 pt-2.5 border-t border-zinc-100 text-xs">
                  @if (d.task.brief.channels) {
                    <div><span class="text-zinc-400">{{ i18n.t('channels') }}:</span> <strong class="font-medium text-zinc-800">{{ d.task.brief.channels }}</strong></div>
                  }
                  @if (d.task.brief.dimensions) {
                    <div><span class="text-zinc-400">{{ i18n.t('dimensions') }}:</span> <strong class="font-medium text-zinc-800">{{ d.task.brief.dimensions }}</strong></div>
                  }
                  @if (d.task.brief.tone) {
                    <div><span class="text-zinc-400">{{ i18n.t('tone') }}:</span> <strong class="font-medium text-zinc-800">{{ d.task.brief.tone }}</strong></div>
                  }
                  @if (d.task.brief.referenceUrl) {
                    <div>
                      <a [href]="d.task.brief.referenceUrl" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-blue-600 font-medium hover:underline">
                        <span>{{ i18n.t('referenceUrl') }}</span>
                        <app-icon name="external" [size]="11" />
                      </a>
                    </div>
                  }
                </div>
              </div>

              <!-- Revisions -->
              <div class="space-y-2.5">
                <h3 class="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <app-icon name="refresh" [size]="14" />
                  <span>{{ i18n.t('revisionsHistory') }} ({{ d.task.revisionCount }})</span>
                </h3>
                <div class="space-y-2">
                  @for (rev of d.revisions; track rev.id) {
                    <div
                      class="p-3.5 rounded-xl border text-xs"
                      [class.bg-rose-50/40]="rev.actionType === 'revision_request'"
                      [class.border-rose-200/80]="rev.actionType === 'revision_request'"
                      [class.bg-emerald-50/40]="rev.actionType === 'approval'"
                      [class.border-emerald-200/80]="rev.actionType === 'approval'"
                      [class.bg-zinc-50]="rev.actionType === 'submission'"
                      [class.border-zinc-200/80]="rev.actionType === 'submission'"
                    >
                      <div class="flex items-center justify-between gap-2 mb-1">
                        <div class="flex items-center gap-2 font-semibold">
                          <span class="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-zinc-700 font-mono text-[11px]">
                            v{{ rev.versionNumber }}
                          </span>
                          <span class="text-zinc-900">{{ rev.actorName }}</span>
                          @if (rev.actionType === 'revision_request') {
                            <span class="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-medium">
                              {{ i18n.reasonLabel(rev.reasonType) }}
                            </span>
                          }
                        </div>
                        <span class="text-[11px] text-zinc-400 tabular-nums">{{ formatShortDate(rev.createdAt, i18n.lang()) }}</span>
                      </div>

                      @if (rev.notes) {
                        <p class="text-zinc-700 leading-relaxed">{{ rev.notes }}</p>
                      }

                      @if (rev.deliverableUrl) {
                        <a [href]="rev.deliverableUrl" target="_blank" rel="noopener" class="inline-flex items-center gap-1 mt-1.5 text-blue-600 font-medium hover:underline">
                          <span>{{ rev.deliverableUrl }}</span>
                          <app-icon name="external" [size]="11" />
                        </a>
                      }

                      @if (rev.checklist.length > 0) {
                        <ul class="mt-2 space-y-1 text-zinc-700">
                          @for (item of rev.checklist; track $index) {
                            <li class="flex items-center gap-2">
                              <span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                              <span>{{ item }}</span>
                            </li>
                          }
                        </ul>
                      }
                    </div>
                  } @empty {
                    <div class="text-xs text-zinc-400 py-2">—</div>
                  }
                </div>
              </div>

              <!-- Comments -->
              <div class="space-y-3 pt-3 border-t border-zinc-100">
                <h3 class="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <app-icon name="message" [size]="14" />
                  <span>{{ i18n.t('comments') }}</span>
                </h3>
                <div class="space-y-2">
                  @for (c of d.comments; track c.id) {
                    <div class="p-3 rounded-xl bg-zinc-50 border border-zinc-100 text-xs">
                      <div class="flex items-center justify-between mb-1">
                        <span class="font-semibold text-zinc-900">{{ c.userName }}</span>
                        <span class="text-[10px] text-zinc-400 tabular-nums">{{ formatShortDate(c.createdAt, i18n.lang()) }}</span>
                      </div>
                      <p class="text-zinc-700">{{ c.body }}</p>
                    </div>
                  }
                </div>

                <div class="flex gap-2">
                  <input
                    type="text"
                    [(ngModel)]="commentBody"
                    (keyup.enter)="postComment()"
                    [placeholder]="i18n.t('addComment')"
                    class="flex-1 h-9 px-3 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
                  />
                  <button
                    (click)="postComment()"
                    class="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <app-icon name="send" [size]="13" />
                    <span>{{ i18n.t('send') }}</span>
                  </button>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class TaskDrawerComponent implements OnChanges {
  @Input() taskId: number | null = null;
  @Input() users: User[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() updated = new EventEmitter<void>();

  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly actionError = signal('');
  readonly detail = signal<TaskDetailResponse | null>(null);
  readonly activeActionPanel = signal<'submit' | 'revision' | null>(null);

  deliverableUrl = '';
  submissionNotes = '';
  revisionReason: RevisionReason = 'internal_qa';
  revisionNotes = '';
  revisionChecklistRaw = '';
  commentBody = '';

  readonly statusBadgeClass = statusBadgeClass;
  readonly priorityBadgeClass = priorityBadgeClass;
  readonly slaBadgeClass = slaBadgeClass;
  readonly formatShortDate = formatShortDate;

  ngOnChanges(): void {
    if (this.taskId) {
      this.activeActionPanel.set(null);
      this.actionError.set('');
      this.loadDetail();
    } else {
      this.detail.set(null);
    }
  }

  async loadDetail(): Promise<void> {
    if (!this.taskId) return;
    this.loading.set(true);
    try {
      this.detail.set(await this.api.getTaskDetail(this.taskId));
    } finally {
      this.loading.set(false);
    }
  }

  usersForDept(deptId: number): User[] {
    const filtered = this.users.filter((u) => u.departmentId === deptId);
    return filtered.length ? filtered : this.users;
  }

  canStart(d: TaskDetailResponse): boolean {
    const u = this.auth.user();
    if (!u) return false;
    const validStatus = ['assigned', 'revision_requested', 'triage'].includes(d.task.status);
    return validStatus && (d.task.assigneeId === u.id || ['admin', 'team_leader'].includes(u.role));
  }

  canSubmitReview(d: TaskDetailResponse): boolean {
    const u = this.auth.user();
    if (!u) return false;
    const validStatus = ['in_progress', 'revision_requested'].includes(d.task.status);
    return validStatus && (d.task.assigneeId === u.id || ['admin', 'team_leader'].includes(u.role));
  }

  canApproveInternal(d: TaskDetailResponse): boolean {
    const u = this.auth.user();
    if (!u) return false;
    return d.task.status === 'internal_review' && ['admin', 'team_leader'].includes(u.role);
  }

  canRequestRevision(d: TaskDetailResponse): boolean {
    const u = this.auth.user();
    if (!u) return false;
    return ['internal_review', 'am_review'].includes(d.task.status) && ['admin', 'account_manager', 'team_leader'].includes(u.role);
  }

  canApproveFinal(d: TaskDetailResponse): boolean {
    const u = this.auth.user();
    if (!u) return false;
    return ['am_review', 'internal_review'].includes(d.task.status) && ['admin', 'account_manager'].includes(u.role);
  }

  async runSimpleTransition(action: 'start' | 'approve_internal' | 'approve_final'): Promise<void> {
    if (!this.taskId) return;
    this.actionError.set('');
    this.submitting.set(true);
    try {
      await this.api.transitionTask(this.taskId, { action });
      await this.loadDetail();
      this.updated.emit();
    } catch (err: any) {
      this.actionError.set(err?.error?.error || 'Action failed');
    } finally {
      this.submitting.set(false);
    }
  }

  async submitDeliverable(): Promise<void> {
    if (!this.taskId) return;
    this.actionError.set('');
    this.submitting.set(true);
    try {
      await this.api.transitionTask(this.taskId, {
        action: 'submit_internal_review',
        deliverableUrl: this.deliverableUrl,
        notes: this.submissionNotes,
      });
      this.deliverableUrl = '';
      this.submissionNotes = '';
      this.activeActionPanel.set(null);
      await this.loadDetail();
      this.updated.emit();
    } catch (err: any) {
      this.actionError.set(err?.error?.error || 'Submission failed');
    } finally {
      this.submitting.set(false);
    }
  }

  async submitRevisionRequest(): Promise<void> {
    if (!this.taskId) return;
    this.actionError.set('');
    if (!this.revisionNotes.trim()) {
      this.actionError.set(this.i18n.lang() === 'ar' ? 'يرجى كتابة ملاحظات التعديل' : 'Revision notes are required');
      return;
    }
    this.submitting.set(true);
    try {
      const checklist = this.revisionChecklistRaw
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await this.api.transitionTask(this.taskId, {
        action: 'request_revision',
        reasonType: this.revisionReason,
        notes: this.revisionNotes,
        checklist,
      });
      this.revisionNotes = '';
      this.revisionChecklistRaw = '';
      this.activeActionPanel.set(null);
      await this.loadDetail();
      this.updated.emit();
    } catch (err: any) {
      this.actionError.set(err?.error?.error || 'Revision request failed');
    } finally {
      this.submitting.set(false);
    }
  }

  async reassign(newAssigneeId: number | null): Promise<void> {
    if (!this.taskId) return;
    try {
      await this.api.updateTask(this.taskId, { assigneeId: newAssigneeId });
      await this.loadDetail();
      this.updated.emit();
    } catch (err: any) {
      this.actionError.set(err?.error?.error || 'Reassignment failed');
    }
  }

  async postComment(): Promise<void> {
    if (!this.taskId || !this.commentBody.trim()) return;
    await this.api.addComment(this.taskId, this.commentBody);
    this.commentBody = '';
    await this.loadDetail();
  }
}
