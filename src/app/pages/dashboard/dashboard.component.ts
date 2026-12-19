import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { ReportOverview, User } from '../../core/models';
import { TaskDrawerComponent } from '../../shared/task-drawer.component';
import { IconComponent } from '../../shared/icon.component';
import {
  formatShortDate,
  priorityBadgeClass,
  slaBadgeClass,
  statusBadgeClass,
  workloadBadgeClass,
  workloadBarClass,
} from '../../shared/ui-helpers';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, TaskDrawerComponent, IconComponent],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-zinc-900">
            {{ i18n.lang() === 'ar' ? 'مرحباً، ' : 'Welcome back, ' }}{{ auth.user()?.name }}
          </h1>
          <p class="text-xs text-zinc-500 mt-0.5">
            {{ i18n.lang() === 'ar' ? 'نظرة عامة على المهام النشطة، ضغط الأقسام، ومواعيد التسليم' : 'Live overview of active tasks, team workload, and delivery deadlines' }}
          </p>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/workload"
            class="h-9 px-3.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 transition"
          >
            <app-icon name="workload" [size]="14" />
            <span>{{ i18n.t('navWorkload') }}</span>
          </a>
          <a
            routerLink="/tasks"
            class="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition"
          >
            <app-icon name="tasks" [size]="14" />
            <span>{{ i18n.t('navTasks') }}</span>
          </a>
        </div>
      </div>

      @if (overview(); as data) {
        <!-- KPI Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('activeTasks') }}</div>
            <div class="text-2xl font-bold text-zinc-900 mt-1.5 tabular-nums">{{ data.kpis.activeTasks }}</div>
            <div class="text-[11px] text-zinc-400 mt-1 tabular-nums">{{ i18n.t('pendingReview') }}: {{ data.kpis.pendingReviewCount }}</div>
          </div>

          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-zinc-500">{{ i18n.t('overdue') }}</span>
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
            </div>
            <div class="text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">{{ data.kpis.overdueCount }}</div>
            <div class="text-[11px] text-zinc-400 mt-1 tabular-nums">{{ i18n.t('atRisk') }}: {{ data.kpis.atRiskCount }}</div>
          </div>

          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-zinc-500">{{ i18n.t('overloadedUsers') }}</span>
              <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            </div>
            <div class="text-2xl font-bold text-zinc-900 mt-1.5 tabular-nums">{{ data.kpis.overloadedUsers }}</div>
            <div class="text-[11px] text-zinc-400 mt-1 tabular-nums">{{ i18n.t('unassignedTasks') }}: {{ data.kpis.unassignedTasks }}</div>
          </div>

          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-zinc-500">{{ i18n.t('onTimeRate') }}</span>
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            </div>
            <div class="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">{{ data.kpis.onTimeRate }}%</div>
            <div class="text-[11px] text-zinc-400 mt-1 tabular-nums">{{ i18n.t('delivered') }}: {{ data.kpis.deliveredTasks }}</div>
          </div>

          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] col-span-2 lg:col-span-1">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('avgRevisions') }}</div>
            <div class="text-2xl font-bold text-zinc-900 mt-1.5 tabular-nums">{{ data.kpis.avgRevisions }}</div>
            <div class="text-[11px] text-zinc-400 mt-1">{{ i18n.t('revisionsCount') }}</div>
          </div>
        </div>

        <!-- Main Grid -->
        <div class="grid lg:grid-cols-3 gap-5">
          <!-- Urgent Queue -->
          <div class="lg:col-span-2 bg-white rounded-xl border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] overflow-hidden">
            <div class="px-5 py-3.5 border-b border-zinc-100 flex items-center justify-between">
              <h2 class="font-semibold text-sm text-zinc-900">{{ i18n.t('urgentActionQueue') }}</h2>
              <a routerLink="/tasks" class="text-xs font-medium text-zinc-500 hover:text-zinc-900">{{ i18n.t('viewAll') }}</a>
            </div>

            <div class="divide-y divide-zinc-100">
              @for (t of data.urgentTasks; track t.id) {
                <div
                  (click)="selectedTaskId.set(t.id)"
                  class="px-5 py-3.5 hover:bg-zinc-50/80 transition cursor-pointer flex flex-wrap items-center justify-between gap-3"
                >
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                      <span class="text-[11px] font-semibold text-zinc-500 font-mono">{{ t.code }}</span>
                      <span class="text-[11px] font-medium px-2 py-0.5 rounded-md border" [class]="statusBadgeClass(t.status)">
                        {{ i18n.statusLabel(t.status) }}
                      </span>
                      <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded" [class]="priorityBadgeClass(t.priority)">
                        {{ i18n.priorityLabel(t.priority) }}
                      </span>
                      @if (t.revisionCount > 0) {
                        <span class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/70 tabular-nums">
                          {{ t.revisionCount }} {{ i18n.t('revisionsCount') }}
                        </span>
                      }
                    </div>
                    <div class="text-sm font-semibold text-zinc-900 truncate">{{ t.title }}</div>
                    <div class="text-xs text-zinc-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{{ t.clientName }}</span>
                      <span class="text-zinc-300">·</span>
                      <span>{{ i18n.pick(t.departmentNameAr, t.departmentNameEn) }}</span>
                      <span class="text-zinc-300">·</span>
                      <span>{{ t.assigneeName || i18n.t('unassigned') }}</span>
                    </div>
                  </div>

                  <div class="text-end shrink-0">
                    <span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums" [class]="slaBadgeClass(t.slaStatus)">
                      @if (t.hoursRemaining < 0) {
                        {{ -t.hoursRemaining }} {{ i18n.t('hoursLate') }}
                      } @else {
                        {{ t.hoursRemaining }} {{ i18n.t('hoursLeft') }}
                      }
                    </span>
                    <div class="text-[11px] text-zinc-400 mt-1 tabular-nums">{{ formatShortDate(t.internalDeadline, i18n.lang()) }}</div>
                  </div>
                </div>
              } @empty {
                <div class="p-8 text-center text-xs text-zinc-400">{{ i18n.t('noNotifications') }}</div>
              }
            </div>
          </div>

          <!-- Right Column -->
          <div class="space-y-5">
            <!-- Department Workload -->
            <div class="bg-white rounded-xl border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="font-semibold text-sm text-zinc-900">{{ i18n.t('departmentWorkload') }}</h2>
                <a routerLink="/workload" class="text-xs font-medium text-zinc-500 hover:text-zinc-900">{{ i18n.t('viewAll') }}</a>
              </div>

              <div class="space-y-3.5">
                @for (d of data.departmentWorkload; track d.id) {
                  <div>
                    <div class="flex items-center justify-between text-xs mb-1.5">
                      <span class="font-medium text-zinc-800 flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full" [style.background]="d.color"></span>
                        {{ i18n.pick(d.nameAr, d.nameEn) }}
                      </span>
                      <span class="text-[11px] font-semibold text-zinc-600 tabular-nums">
                        {{ d.utilizationPct }}% · {{ d.totalActivePoints }}/{{ d.totalCapacity }}
                      </span>
                    </div>
                    <div class="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        class="h-full rounded-full transition-all duration-300"
                        [class]="workloadBarClass(d.workloadStatus)"
                        [style.width.%]="Math.min(100, d.utilizationPct)"
                      ></div>
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Revision Root Causes -->
            <div class="bg-white rounded-xl border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] p-5 space-y-3">
              <h2 class="font-semibold text-sm text-zinc-900">{{ i18n.t('revisionRootCauses') }}</h2>
              <div class="grid grid-cols-2 gap-2.5">
                <div class="p-3 rounded-lg bg-zinc-50 border border-zinc-200/70">
                  <div class="text-[11px] font-medium text-zinc-500">{{ i18n.reasonLabel('client_change') }}</div>
                  <div class="text-xl font-bold text-zinc-900 mt-1 tabular-nums">{{ data.revisionReasons.client_change }}</div>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 border border-zinc-200/70">
                  <div class="text-[11px] font-medium text-zinc-500">{{ i18n.reasonLabel('execution_error') }}</div>
                  <div class="text-xl font-bold text-rose-600 mt-1 tabular-nums">{{ data.revisionReasons.execution_error }}</div>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 border border-zinc-200/70">
                  <div class="text-[11px] font-medium text-zinc-500">{{ i18n.reasonLabel('unclear_brief') }}</div>
                  <div class="text-xl font-bold text-amber-700 mt-1 tabular-nums">{{ data.revisionReasons.unclear_brief }}</div>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 border border-zinc-200/70">
                  <div class="text-[11px] font-medium text-zinc-500">{{ i18n.reasonLabel('internal_qa') }}</div>
                  <div class="text-xl font-bold text-zinc-900 mt-1 tabular-nums">{{ data.revisionReasons.internal_qa }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>

    <app-task-drawer
      [taskId]="selectedTaskId()"
      [users]="users()"
      (close)="selectedTaskId.set(null)"
      (updated)="load()"
    ></app-task-drawer>
  `,
})
export class DashboardComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly overview = signal<ReportOverview | null>(null);
  readonly users = signal<User[]>([]);
  readonly selectedTaskId = signal<number | null>(null);

  readonly Math = Math;
  readonly statusBadgeClass = statusBadgeClass;
  readonly priorityBadgeClass = priorityBadgeClass;
  readonly slaBadgeClass = slaBadgeClass;
  readonly workloadBadgeClass = workloadBadgeClass;
  readonly workloadBarClass = workloadBarClass;
  readonly formatShortDate = formatShortDate;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    const [ov, us] = await Promise.all([this.api.getReportOverview(), this.api.getUsers()]);
    this.overview.set(ov);
    this.users.set(us);
  }
}
