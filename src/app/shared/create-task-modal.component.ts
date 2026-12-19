import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import { Client, Department, TaskItem, User } from '../core/models';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-create-task-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-50 bg-zinc-950/45 flex items-center justify-center p-4 overflow-y-auto" (click)="close.emit()">
        <div class="bg-white rounded-xl shadow-xl border border-zinc-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto" (click)="$event.stopPropagation()">
          <div class="px-6 py-4 border-b border-zinc-200/80 flex items-center justify-between sticky top-0 bg-white z-10">
            <div>
              <h2 class="text-base font-bold text-zinc-900">{{ i18n.t('newTask') }}</h2>
              <p class="text-xs text-zinc-500">{{ i18n.t('briefDetails') }}</p>
            </div>
            <button
              (click)="close.emit()"
              class="w-8 h-8 rounded-lg hover:bg-zinc-100 flex items-center justify-center text-zinc-500 cursor-pointer"
            >
              <app-icon name="x" [size]="16" />
            </button>
          </div>

          <form (ngSubmit)="submit()" class="p-6 space-y-4">
            @if (error()) {
              <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {{ error() }}
              </div>
            }

            <div class="grid sm:grid-cols-2 gap-3.5">
              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-zinc-700 mb-1">
                  {{ i18n.lang() === 'ar' ? 'عنوان التاسك' : 'Task Title' }} *
                </label>
                <input
                  type="text"
                  [(ngModel)]="title"
                  name="title"
                  required
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 focus:border-zinc-900 outline-none text-sm"
                />
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('client') }} *</label>
                <select
                  [(ngModel)]="clientId"
                  name="clientId"
                  (ngModelChange)="onClientChange()"
                  required
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option [ngValue]="null">—</option>
                  @for (c of clients; track c.id) {
                    <option [ngValue]="c.id">{{ c.name }}</option>
                  }
                </select>
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('campaign') }}</label>
                <select
                  [(ngModel)]="campaignId"
                  name="campaignId"
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option [ngValue]="null">—</option>
                  @for (cp of selectedClientCampaigns(); track cp.id) {
                    <option [ngValue]="cp.id">{{ cp.title }}</option>
                  }
                </select>
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('department') }} *</label>
                <select
                  [(ngModel)]="departmentId"
                  name="departmentId"
                  (ngModelChange)="onDeptChange()"
                  required
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option [ngValue]="null">—</option>
                  @for (d of departments; track d.id) {
                    <option [ngValue]="d.id">{{ i18n.pick(d.nameAr, d.nameEn) }}</option>
                  }
                </select>
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('assignee') }}</label>
                <select
                  [(ngModel)]="assigneeId"
                  name="assigneeId"
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option [ngValue]="null">{{ i18n.t('unassigned') }} (Triage)</option>
                  @for (u of deptUsers(); track u.id) {
                    <option [ngValue]="u.id">
                      {{ u.name }} — {{ u.utilizationPct ?? 0 }}% ({{ i18n.workloadLabel(u.workloadStatus || 'available') }})
                    </option>
                  }
                </select>
                @if (selectedAssigneeWarning()) {
                  <p class="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
                    <app-icon name="alert" [size]="12" /> {{ i18n.t('workloadWarning') }}
                  </p>
                }
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('taskType') }}</label>
                <select
                  [(ngModel)]="taskType"
                  name="taskType"
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option value="design_post">{{ i18n.taskTypeLabel('design_post') }}</option>
                  <option value="reel_video">{{ i18n.taskTypeLabel('reel_video') }}</option>
                  <option value="copywriting">{{ i18n.taskTypeLabel('copywriting') }}</option>
                  <option value="media_buying">{{ i18n.taskTypeLabel('media_buying') }}</option>
                  <option value="motion_graphic">{{ i18n.taskTypeLabel('motion_graphic') }}</option>
                  <option value="campaign_strategy">{{ i18n.taskTypeLabel('campaign_strategy') }}</option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('priority') }}</label>
                  <select [(ngModel)]="priority" name="priority" class="w-full h-9 px-2.5 rounded-lg border border-zinc-300 text-xs bg-white">
                    <option value="low">{{ i18n.priorityLabel('low') }}</option>
                    <option value="medium">{{ i18n.priorityLabel('medium') }}</option>
                    <option value="high">{{ i18n.priorityLabel('high') }}</option>
                    <option value="urgent">{{ i18n.priorityLabel('urgent') }}</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('effortPoints') }}</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    [(ngModel)]="effortPoints"
                    name="effortPoints"
                    class="w-full h-9 px-2.5 rounded-lg border border-zinc-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('clientDeadline') }} *</label>
                <input
                  type="datetime-local"
                  [(ngModel)]="clientDeadline"
                  name="clientDeadline"
                  required
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-300 text-xs"
                />
              </div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('dependsOn') }}</label>
                <select
                  [(ngModel)]="dependsOnTaskId"
                  name="dependsOnTaskId"
                  class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white"
                >
                  <option [ngValue]="null">—</option>
                  @for (t of existingTasks; track t.id) {
                    <option [ngValue]="t.id">{{ t.code }} — {{ t.title }}</option>
                  }
                </select>
              </div>
            </div>

            <!-- Brief Block -->
            <div class="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
              <div class="text-xs font-semibold text-zinc-900">{{ i18n.t('briefDetails') }}</div>

              <div>
                <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('objective') }} *</label>
                <textarea
                  [(ngModel)]="objective"
                  name="objective"
                  rows="3"
                  required
                  class="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white outline-none focus:border-zinc-900"
                ></textarea>
              </div>

              <div class="grid sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('channels') }}</label>
                  <input type="text" [(ngModel)]="channels" name="channels" placeholder="Instagram, TikTok, LinkedIn" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('dimensions') }}</label>
                  <input type="text" [(ngModel)]="dimensions" name="dimensions" placeholder="1080x1350 / 9:16" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('tone') }}</label>
                  <input type="text" [(ngModel)]="tone" name="tone" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-zinc-700 mb-1">{{ i18n.t('referenceUrl') }}</label>
                  <input type="url" [(ngModel)]="referenceUrl" name="referenceUrl" placeholder="https://..." class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white" />
                </div>
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                (click)="close.emit()"
                class="h-9 px-4 rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-50 text-xs font-medium cursor-pointer"
              >
                {{ i18n.t('cancel') }}
              </button>
              <button
                type="submit"
                [disabled]="saving()"
                class="h-9 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
              >
                {{ i18n.t('submit') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class CreateTaskModalComponent implements OnChanges {
  @Input() open = false;
  @Input() clients: Client[] = [];
  @Input() departments: Department[] = [];
  @Input() users: User[] = [];
  @Input() existingTasks: TaskItem[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() created = new EventEmitter<TaskItem>();

  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);

  title = '';
  clientId: number | null = null;
  campaignId: number | null = null;
  departmentId: number | null = null;
  assigneeId: number | null = null;
  dependsOnTaskId: number | null = null;
  taskType = 'design_post';
  priority = 'medium';
  effortPoints = 3;
  clientDeadline = '';
  objective = '';
  channels = '';
  dimensions = '';
  tone = '';
  referenceUrl = '';

  readonly saving = signal(false);
  readonly error = signal('');

  ngOnChanges(): void {
    if (this.open && !this.clientDeadline) {
      const def = new Date(Date.now() + 72 * 3600000);
      this.clientDeadline = def.toISOString().slice(0, 16);
      if (!this.clientId && this.clients.length) {
        this.clientId = this.clients[0].id;
        this.onClientChange();
      }
      if (!this.departmentId && this.departments.length) {
        this.departmentId = this.departments[0].id;
      }
    }
  }

  selectedClientCampaigns() {
    const client = this.clients.find((c) => c.id === this.clientId);
    return client?.campaigns || [];
  }

  deptUsers() {
    if (!this.departmentId) return this.users;
    return this.users.filter((u) => u.departmentId === this.departmentId);
  }

  selectedAssigneeWarning(): boolean {
    if (!this.assigneeId) return false;
    const u = this.users.find((x) => x.id === this.assigneeId);
    return Boolean(u && (u.workloadStatus === 'overloaded' || u.workloadStatus === 'busy'));
  }

  onClientChange(): void {
    const cps = this.selectedClientCampaigns();
    this.campaignId = cps.length ? cps[0].id : null;
  }

  onDeptChange(): void {
    this.assigneeId = null;
  }

  async submit(): Promise<void> {
    this.error.set('');
    if (!this.title.trim() || !this.clientId || !this.departmentId || !this.objective.trim() || !this.clientDeadline) {
      this.error.set(
        this.i18n.lang() === 'ar'
          ? 'يرجى استكمال الحقول الإلزامية وتفاصيل البريف الموحّد.'
          : 'Please complete all required fields and the structured brief objective.'
      );
      return;
    }

    this.saving.set(true);
    try {
      const res = await this.api.createTask({
        title: this.title,
        clientId: this.clientId,
        campaignId: this.campaignId,
        departmentId: this.departmentId,
        assigneeId: this.assigneeId,
        dependsOnTaskId: this.dependsOnTaskId,
        taskType: this.taskType,
        priority: this.priority,
        effortPoints: this.effortPoints,
        clientDeadline: new Date(this.clientDeadline).toISOString(),
        brief: {
          objective: this.objective,
          channels: this.channels,
          dimensions: this.dimensions,
          tone: this.tone,
          referenceUrl: this.referenceUrl,
        },
      });
      this.title = '';
      this.objective = '';
      this.channels = '';
      this.dimensions = '';
      this.tone = '';
      this.referenceUrl = '';
      this.dependsOnTaskId = null;
      this.created.emit(res.task);
    } catch (err: any) {
      this.error.set(err?.error?.error || 'Failed to create task');
    } finally {
      this.saving.set(false);
    }
  }
}
