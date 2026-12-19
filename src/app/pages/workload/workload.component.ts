import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { User, WorkloadSnapshot } from '../../core/models';
import { TaskDrawerComponent } from '../../shared/task-drawer.component';
import { IconComponent } from '../../shared/icon.component';
import {
  slaBadgeClass,
  statusBadgeClass,
  workloadBadgeClass,
  workloadBarClass,
} from '../../shared/ui-helpers';

@Component({
  selector: 'app-workload',
  standalone: true,
  imports: [CommonModule, FormsModule, TaskDrawerComponent, IconComponent],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-zinc-900">{{ i18n.t('navWorkload') }}</h1>
          <p class="text-xs text-zinc-500 mt-0.5">
            {{ i18n.lang() === 'ar'
              ? 'متابعة السعة اليومية لكل موظف وإعادة توزيع المهام الثقيلة بضغطة واحدة'
              : 'Live capacity tracking per teammate with quick task rebalancing' }}
          </p>
        </div>

        @if (auth.isTeamLeader()) {
          <label class="h-9 inline-flex items-center gap-2 px-3 rounded-lg bg-white border border-zinc-200 text-xs font-medium cursor-pointer">
            <input type="checkbox" [(ngModel)]="showAllDepts" (ngModelChange)="load()" class="accent-zinc-900" />
            <span>{{ i18n.t('allDepartments') }}</span>
          </label>
        }
      </div>

      @if (snapshot(); as snap) {
        <!-- Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="text-xs text-zinc-500 font-medium">{{ i18n.t('activeTasks') }}</div>
            <div class="text-2xl font-bold text-zinc-900 mt-1 tabular-nums">{{ snap.summary.totalActiveTasks }}</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="flex items-center justify-between">
              <span class="text-xs text-zinc-500 font-medium">{{ i18n.t('overloadedUsers') }}</span>
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
            </div>
            <div class="text-2xl font-bold text-rose-600 mt-1 tabular-nums">{{ snap.summary.overloadedUsers }}</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="flex items-center justify-between">
              <span class="text-xs text-zinc-500 font-medium">{{ i18n.t('available') }}</span>
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            </div>
            <div class="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{{ snap.summary.availableUsers }}</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="flex items-center justify-between">
              <span class="text-xs text-zinc-500 font-medium">{{ i18n.t('unassignedTasks') }}</span>
              <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            </div>
            <div class="text-2xl font-bold text-zinc-900 mt-1 tabular-nums">{{ snap.summary.unassignedTasks }}</div>
          </div>
        </div>

        <!-- Departments -->
        <div class="space-y-5">
          @for (dept of snap.departments; track dept.id) {
            <div class="bg-white rounded-xl border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] overflow-hidden">
              <!-- Department Header -->
              <div class="px-5 py-3.5 bg-zinc-50/70 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-2.5">
                  <span class="w-2.5 h-2.5 rounded-full" [style.background]="dept.color"></span>
                  <div>
                    <h2 class="text-sm font-bold text-zinc-900">{{ i18n.pick(dept.nameAr, dept.nameEn) }}</h2>
                    <div class="text-[11px] text-zinc-500 tabular-nums">
                      TL: {{ dept.leaderName || '—' }} · {{ dept.totalActivePoints }} / {{ dept.totalCapacity }} {{ i18n.t('points') }}
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-3">
                  <div class="w-32 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      class="h-full rounded-full"
                      [class]="workloadBarClass(dept.workloadStatus)"
                      [style.width.%]="Math.min(100, dept.utilizationPct)"
                    ></div>
                  </div>
                  <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums" [class]="workloadBadgeClass(dept.workloadStatus)">
                    {{ dept.utilizationPct }}% · {{ i18n.workloadLabel(dept.workloadStatus) }}
                  </span>
                </div>
              </div>

              <div class="p-5 space-y-5">
                <!-- Unassigned Queue -->
                @if (dept.unassignedTasks.length > 0) {
                  <div class="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                    <div class="text-xs font-semibold text-amber-900">
                      {{ i18n.t('unassignedTasks') }} ({{ dept.unassignedTasks.length }})
                    </div>
                    <div class="space-y-2">
                      @for (ut of dept.unassignedTasks; track ut.id) {
                        <div class="bg-white p-2.5 rounded-lg border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
                          <div (click)="selectedTaskId.set(ut.id)" class="cursor-pointer">
                            <span class="text-xs font-mono font-semibold text-zinc-500 me-2">{{ ut.code }}</span>
                            <span class="text-xs font-semibold text-zinc-900">{{ ut.title }}</span>
                            <span class="text-[11px] text-zinc-400 ms-2 tabular-nums">({{ ut.effortPoints }} {{ i18n.t('points') }})</span>
                          </div>
                          @if (auth.canReassign()) {
                            <select
                              [ngModel]="null"
                              (ngModelChange)="assignTask(ut.id, $event)"
                              class="h-8 px-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-medium"
                            >
                              <option [ngValue]="null">{{ i18n.t('reassign') }}...</option>
                              @for (m of dept.members; track m.id) {
                                <option [ngValue]="m.id">
                                  {{ m.name }} — {{ m.utilizationPct }}% ({{ i18n.workloadLabel(m.workloadStatus || 'available') }})
                                </option>
                              }
                            </select>
                          }
                        </div>
                      }
                    </div>
                  </div>
                }

                <!-- Members Grid -->
                <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                  @for (m of dept.members; track m.id) {
                    <div
                      class="rounded-xl border p-4 flex flex-col justify-between space-y-3"
                      [class.border-rose-300]="m.workloadStatus === 'overloaded'"
                      [class.bg-rose-50/20]="m.workloadStatus === 'overloaded'"
                      [class.border-zinc-200/90]="m.workloadStatus !== 'overloaded'"
                    >
                      <div>
                        <div class="flex items-start justify-between gap-2 mb-2.5">
                          <div>
                            <div class="font-semibold text-sm text-zinc-900">{{ m.name }}</div>
                            <div class="text-[11px] text-zinc-500">{{ i18n.pick(m.titleAr, m.titleEn) || i18n.roleLabel(m.role) }}</div>
                          </div>
                          <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 tabular-nums" [class]="workloadBadgeClass(m.workloadStatus)">
                            {{ m.utilizationPct }}% · {{ i18n.workloadLabel(m.workloadStatus || 'available') }}
                          </span>
                        </div>

                        <div class="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden mb-1.5">
                          <div
                            class="h-full rounded-full transition-all"
                            [class]="workloadBarClass(m.workloadStatus)"
                            [style.width.%]="Math.min(100, m.utilizationPct || 0)"
                          ></div>
                        </div>

                        <div class="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                          <span>{{ m.activePoints }} / {{ m.dailyCapacityPoints }} {{ i18n.t('points') }}</span>
                          @if (auth.isAdmin() || (auth.isTeamLeader() && auth.user()?.departmentId === dept.id)) {
                            <button
                              (click)="bumpCapacity(m)"
                              class="text-zinc-600 hover:text-zinc-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <app-icon name="sliders" [size]="11" />
                              <span>{{ i18n.t('editCapacity') }}</span>
                            </button>
                          }
                        </div>

                        @if (m.workloadStatus === 'overloaded' && dept.availableSuggestions.length > 0) {
                          <div class="mt-2.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-800 font-medium">
                            {{ i18n.t('suggestedAvailable') }}:
                            <strong>{{ dept.availableSuggestions[0].name }}</strong> ({{ dept.availableSuggestions[0].utilizationPct }}%)
                          </div>
                        }
                      </div>

                      <!-- Active Tasks -->
                      <div class="space-y-2 pt-2.5 border-t border-zinc-100">
                        @for (t of m.tasks || []; track t.id) {
                          <div class="p-2.5 rounded-lg bg-zinc-50/70 border border-zinc-200/70 space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                              <button
                                (click)="selectedTaskId.set(t.id)"
                                class="text-xs font-medium text-zinc-900 hover:text-blue-600 text-start truncate cursor-pointer"
                              >
                                <span class="text-zinc-500 font-mono font-semibold me-1">{{ t.code }}</span>{{ t.title }}
                              </button>
                              <span class="text-[10px] font-semibold text-zinc-500 shrink-0 tabular-nums">{{ t.effortPoints }}p</span>
                            </div>

                            <div class="flex items-center justify-between gap-2">
                              <span class="px-1.5 py-0.5 rounded border text-[10px] font-medium" [class]="slaBadgeClass(t.slaStatus)">
                                {{ i18n.slaLabel(t.slaStatus) }}
                              </span>

                              @if (auth.canReassign() && dept.members.length > 1) {
                                <select
                                  [ngModel]="m.id"
                                  (ngModelChange)="assignTask(t.id, $event)"
                                  class="h-7 px-2 rounded-md border border-zinc-200 bg-white text-[10px] font-medium text-zinc-700 max-w-36"
                                >
                                  @for (peer of dept.members; track peer.id) {
                                    <option [ngValue]="peer.id">
                                      {{ peer.name }} ({{ peer.utilizationPct }}%)
                                    </option>
                                  }
                                </select>
                              }
                            </div>
                          </div>
                        } @empty {
                          <div class="text-[11px] text-zinc-400 text-center py-2">
                            {{ i18n.t('available') }}
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <app-task-drawer
      [taskId]="selectedTaskId()"
      [users]="allUsers()"
      (close)="selectedTaskId.set(null)"
      (updated)="load()"
    ></app-task-drawer>
  `,
})
export class WorkloadComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly snapshot = signal<WorkloadSnapshot | null>(null);
  readonly allUsers = signal<User[]>([]);
  readonly selectedTaskId = signal<number | null>(null);
  showAllDepts = false;

  readonly Math = Math;
  readonly statusBadgeClass = statusBadgeClass;
  readonly slaBadgeClass = slaBadgeClass;
  readonly workloadBadgeClass = workloadBadgeClass;
  readonly workloadBarClass = workloadBarClass;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    const [snap, users] = await Promise.all([
      this.api.getWorkload({ all: this.showAllDepts }),
      this.api.getUsers(),
    ]);
    this.snapshot.set(snap);
    this.allUsers.set(users);
  }

  async assignTask(taskId: number, assigneeId: number | null): Promise<void> {
    if (!assigneeId) return;
    await this.api.updateTask(taskId, { assigneeId });
    await this.load();
  }

  async bumpCapacity(m: User): Promise<void> {
    const promptMsg =
      this.i18n.lang() === 'ar'
        ? `أدخل السعة اليومية الجديدة بالنقاط لـ ${m.name} (الحالية: ${m.dailyCapacityPoints}):`
        : `Enter new daily capacity points for ${m.name} (current: ${m.dailyCapacityPoints}):`;
    const val = window.prompt(promptMsg, String(m.dailyCapacityPoints));
    if (!val) return;
    const num = Number(val);
    if (!Number.isFinite(num) || num < 1) return;
    await this.api.updateUser(m.id, { dailyCapacityPoints: Math.round(num) });
    await this.load();
  }
}
