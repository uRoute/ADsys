import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { Client, Department, TaskItem, TaskStatus, User } from '../../core/models';
import { CreateTaskModalComponent } from '../../shared/create-task-modal.component';
import { TaskDrawerComponent } from '../../shared/task-drawer.component';
import { IconComponent } from '../../shared/icon.component';
import { formatShortDate, priorityBadgeClass, slaBadgeClass, statusBadgeClass } from '../../shared/ui-helpers';

const KANBAN_COLUMNS: TaskStatus[] = [
  'triage',
  'assigned',
  'in_progress',
  'internal_review',
  'revision_requested',
  'am_review',
  'delivered',
];

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, CreateTaskModalComponent, TaskDrawerComponent, IconComponent],
  template: `
    <div class="space-y-4">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-zinc-900">{{ i18n.t('navTasks') }}</h1>
          <p class="text-xs text-zinc-500 mt-0.5 tabular-nums">
            {{ tasks().length }} {{ i18n.lang() === 'ar' ? 'تاسك' : 'tasks' }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- View Switcher -->
          <div class="inline-flex rounded-lg bg-zinc-200/70 p-0.5">
            <button
              (click)="viewMode.set('kanban')"
              class="px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer"
              [class.bg-white]="viewMode() === 'kanban'"
              [class.shadow-xs]="viewMode() === 'kanban'"
              [class.text-zinc-900]="viewMode() === 'kanban'"
              [class.text-zinc-600]="viewMode() !== 'kanban'"
            >
              {{ i18n.t('kanbanView') }}
            </button>
            <button
              (click)="viewMode.set('list')"
              class="px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer"
              [class.bg-white]="viewMode() === 'list'"
              [class.shadow-xs]="viewMode() === 'list'"
              [class.text-zinc-900]="viewMode() === 'list'"
              [class.text-zinc-600]="viewMode() !== 'list'"
            >
              {{ i18n.t('listView') }}
            </button>
          </div>

          @if (auth.canCreateTasks()) {
            <button
              (click)="createModalOpen.set(true)"
              class="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <app-icon name="plus" [size]="14" />
              <span>{{ i18n.t('newTask') }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Filters -->
      <div class="bg-white rounded-xl p-3 border border-zinc-200/90 flex flex-wrap items-center gap-2">
        <div class="relative flex-1 min-w-52">
          <span class="absolute top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" [class.right-3]="i18n.isRtl()" [class.left-3]="!i18n.isRtl()">
            <app-icon name="search" [size]="14" />
          </span>
          <input
            type="text"
            [(ngModel)]="search"
            (ngModelChange)="loadTasks()"
            [placeholder]="i18n.t('searchPlaceholder')"
            class="w-full h-9 rounded-lg border border-zinc-200 text-xs outline-none focus:border-zinc-900 ps-9 pe-3"
          />
        </div>

        <select
          [(ngModel)]="filterDept"
          (ngModelChange)="loadTasks()"
          class="h-9 px-3 rounded-lg border border-zinc-200 text-xs bg-white font-medium text-zinc-700"
        >
          <option value="">{{ i18n.t('allDepartments') }}</option>
          @for (d of departments(); track d.id) {
            <option [value]="d.id">{{ i18n.pick(d.nameAr, d.nameEn) }}</option>
          }
        </select>

        <select
          [(ngModel)]="filterClient"
          (ngModelChange)="loadTasks()"
          class="h-9 px-3 rounded-lg border border-zinc-200 text-xs bg-white font-medium text-zinc-700"
        >
          <option value="">{{ i18n.t('allClients') }}</option>
          @for (c of clients(); track c.id) {
            <option [value]="c.id">{{ c.name }}</option>
          }
        </select>

        <select
          [(ngModel)]="filterSla"
          (ngModelChange)="loadTasks()"
          class="h-9 px-3 rounded-lg border border-zinc-200 text-xs bg-white font-medium text-zinc-700"
        >
          <option value="">{{ i18n.t('allSla') }}</option>
          <option value="overdue">{{ i18n.slaLabel('overdue') }}</option>
          <option value="at_risk">{{ i18n.slaLabel('at_risk') }}</option>
          <option value="on_track">{{ i18n.slaLabel('on_track') }}</option>
          <option value="delivered">{{ i18n.slaLabel('delivered') }}</option>
        </select>

        <label class="h-9 inline-flex items-center gap-2 px-3 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer select-none">
          <input type="checkbox" [(ngModel)]="mineOnly" (ngModelChange)="loadTasks()" class="accent-zinc-900" />
          <span>{{ i18n.t('myTasksOnly') }}</span>
        </label>
      </div>

      <!-- KANBAN VIEW -->
      @if (viewMode() === 'kanban') {
        <div class="flex gap-3.5 overflow-x-auto pb-4">
          @for (col of columns; track col) {
            <div class="w-72 shrink-0 bg-zinc-100/75 rounded-xl p-2.5 border border-zinc-200/80 flex flex-col max-h-[72vh]">
              <div class="flex items-center justify-between px-1.5 pb-2 mb-2 border-b border-zinc-200/80">
                <span class="text-xs font-semibold text-zinc-700">{{ i18n.statusLabel(col) }}</span>
                <span class="px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[11px] font-semibold border border-zinc-200 tabular-nums">
                  {{ tasksByStatus(col).length }}
                </span>
              </div>

              <div class="space-y-2 overflow-y-auto flex-1">
                @for (t of tasksByStatus(col); track t.id) {
                  <div
                    (click)="selectedTaskId.set(t.id)"
                    class="bg-white rounded-lg p-3 border border-zinc-200/90 hover:border-zinc-400 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition cursor-pointer space-y-2"
                  >
                    <div class="flex items-center justify-between gap-1.5">
                      <span class="text-[11px] font-semibold text-zinc-500 font-mono">{{ t.code }}</span>
                      <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded" [class]="priorityBadgeClass(t.priority)">
                        {{ i18n.priorityLabel(t.priority) }}
                      </span>
                    </div>

                    <div class="text-xs font-semibold text-zinc-900 leading-snug">{{ t.title }}</div>

                    <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span class="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-medium">
                        {{ t.clientName }}
                      </span>
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-200 text-zinc-700 font-medium">
                        <span class="w-1.5 h-1.5 rounded-full" [style.background]="t.departmentColor"></span>
                        {{ i18n.pick(t.departmentNameAr, t.departmentNameEn) }}
                      </span>
                      @if (t.blockedBy?.isBlocked) {
                        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                          <app-icon name="lock" [size]="10" /> {{ t.blockedBy?.code }}
                        </span>
                      }
                      @if (t.revisionCount > 0) {
                        <span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-medium tabular-nums">
                          v{{ t.revisionCount + 1 }}
                        </span>
                      }
                    </div>

                    <div class="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px]">
                      <span class="text-zinc-600 font-medium truncate">
                        {{ t.assigneeName || i18n.t('unassigned') }}
                      </span>
                      <span class="px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0" [class]="slaBadgeClass(t.sla.slaStatus)">
                        {{ i18n.slaLabel(t.sla.slaStatus) }}
                      </span>
                    </div>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      } @else {
        <!-- TABLE VIEW -->
        <div class="bg-white rounded-xl border border-zinc-200/90 overflow-x-auto">
          <table class="w-full text-xs text-start">
            <thead class="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold">
              <tr>
                <th class="px-4 py-2.5 text-start">ID</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.lang() === 'ar' ? 'التاسك والعميل' : 'Task & Client' }}</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.t('department') }}</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.t('assignee') }}</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.lang() === 'ar' ? 'الحالة' : 'Status' }}</th>
                <th class="px-4 py-2.5 text-start">SLA</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.t('effortPoints') }}</th>
                <th class="px-4 py-2.5 text-start">{{ i18n.t('revisionsCount') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              @for (t of tasks(); track t.id) {
                <tr (click)="selectedTaskId.set(t.id)" class="hover:bg-zinc-50 cursor-pointer transition">
                  <td class="px-4 py-3 font-mono font-semibold text-zinc-500 whitespace-nowrap">{{ t.code }}</td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-zinc-900">{{ t.title }}</div>
                    <div class="text-[11px] text-zinc-400">{{ t.clientName }}</div>
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span class="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                      <span class="w-2 h-2 rounded-full" [style.background]="t.departmentColor"></span>
                      {{ i18n.pick(t.departmentNameAr, t.departmentNameEn) }}
                    </span>
                  </td>
                  <td class="px-4 py-3 font-medium text-zinc-700 whitespace-nowrap">
                    {{ t.assigneeName || i18n.t('unassigned') }}
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-md border font-medium text-[11px]" [class]="statusBadgeClass(t.status)">
                      {{ i18n.statusLabel(t.status) }}
                    </span>
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-md border font-medium text-[11px]" [class]="slaBadgeClass(t.sla.slaStatus)">
                      {{ i18n.slaLabel(t.sla.slaStatus) }}
                    </span>
                    <div class="text-[10px] text-zinc-400 mt-0.5 tabular-nums">{{ formatShortDate(t.internalDeadline, i18n.lang()) }}</div>
                  </td>
                  <td class="px-4 py-3 font-semibold text-zinc-700 tabular-nums">{{ t.effortPoints }}</td>
                  <td class="px-4 py-3 font-semibold text-rose-600 tabular-nums">{{ t.revisionCount }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="px-4 py-10 text-center text-zinc-400">{{ i18n.t('noTasksFound') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <app-create-task-modal
      [open]="createModalOpen()"
      [clients]="clients()"
      [departments]="departments()"
      [users]="users()"
      [existingTasks]="tasks()"
      (close)="createModalOpen.set(false)"
      (created)="onTaskCreated($event)"
    ></app-create-task-modal>

    <app-task-drawer
      [taskId]="selectedTaskId()"
      [users]="users()"
      (close)="selectedTaskId.set(null)"
      (updated)="loadAll()"
    ></app-task-drawer>
  `,
})
export class TasksComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly columns = KANBAN_COLUMNS;
  readonly viewMode = signal<'kanban' | 'list'>('kanban');
  readonly tasks = signal<TaskItem[]>([]);
  readonly departments = signal<Department[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly users = signal<User[]>([]);

  readonly createModalOpen = signal(false);
  readonly selectedTaskId = signal<number | null>(null);

  search = '';
  filterDept = '';
  filterClient = '';
  filterSla = '';
  mineOnly = false;

  readonly statusBadgeClass = statusBadgeClass;
  readonly priorityBadgeClass = priorityBadgeClass;
  readonly slaBadgeClass = slaBadgeClass;
  readonly formatShortDate = formatShortDate;

  ngOnInit(): void {
    if (this.auth.isMember()) {
      this.mineOnly = true;
    }
    this.route.queryParamMap.subscribe((params) => {
      const tid = params.get('taskId');
      if (tid) this.selectedTaskId.set(Number(tid));
    });
    this.loadAll();
  }

  async loadAll(): Promise<void> {
    const [depts, cls, us] = await Promise.all([
      this.api.getDepartments(),
      this.api.getClients(),
      this.api.getUsers(),
    ]);
    this.departments.set(depts);
    this.clients.set(cls);
    this.users.set(us);
    await this.loadTasks();
  }

  async loadTasks(): Promise<void> {
    const list = await this.api.getTasks({
      search: this.search,
      departmentId: this.filterDept,
      clientId: this.filterClient,
      slaStatus: this.filterSla,
      mine: this.mineOnly ? 'true' : undefined,
    });
    this.tasks.set(list);
  }

  tasksByStatus(status: TaskStatus): TaskItem[] {
    return this.tasks().filter((t) => t.status === status);
  }

  async onTaskCreated(task: TaskItem): Promise<void> {
    this.createModalOpen.set(false);
    await this.loadAll();
    this.selectedTaskId.set(task.id);
  }
}
