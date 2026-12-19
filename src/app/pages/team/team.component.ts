import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { Department, User } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { workloadBadgeClass } from '../../shared/ui-helpers';

@Component({
  selector: 'app-team',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-zinc-900">{{ i18n.t('navTeam') }}</h1>
          <p class="text-xs text-zinc-500 mt-0.5 tabular-nums">
            {{ departments().length }} {{ i18n.t('department') }} · {{ users().length }} {{ i18n.lang() === 'ar' ? 'عضو' : 'members' }}
          </p>
        </div>

        @if (auth.isAdmin()) {
          <div class="flex gap-2">
            <button
              (click)="showDeptForm.set(!showDeptForm())"
              class="h-9 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <app-icon name="plus" [size]="14" />
              <span>{{ i18n.t('addDepartment') }}</span>
            </button>
            <button
              (click)="showMemberForm.set(!showMemberForm())"
              class="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <app-icon name="plus" [size]="14" />
              <span>{{ i18n.t('addMember') }}</span>
            </button>
          </div>
        }
      </div>

      @if (errorMsg()) {
        <div class="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-3">
          <span class="flex items-center gap-2"><app-icon name="alert" [size]="15" /> {{ errorMsg() }}</span>
          <button (click)="errorMsg.set('')" class="text-rose-500 hover:text-rose-700 cursor-pointer">
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }

      @if (showDeptForm()) {
        <form (ngSubmit)="createDepartment()" class="bg-white rounded-xl p-4 border border-zinc-200 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input type="text" [(ngModel)]="newDept.code" name="code" required [placeholder]="i18n.t('deptCode')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <input type="text" [(ngModel)]="newDept.nameAr" name="nameAr" required [placeholder]="i18n.t('deptNameAr')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <input type="text" [(ngModel)]="newDept.nameEn" name="nameEn" required [placeholder]="i18n.t('deptNameEn')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <select [(ngModel)]="newDept.leaderId" name="leaderId" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
            <option [ngValue]="null">{{ i18n.t('leader') }}</option>
            @for (u of users(); track u.id) {
              <option [ngValue]="u.id">{{ u.name }}</option>
            }
          </select>
          <div class="flex items-center gap-2">
            <input type="color" [(ngModel)]="newDept.color" name="color" class="w-9 h-9 rounded-lg border border-zinc-300 cursor-pointer" />
            <button type="submit" class="flex-1 h-9 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer">
              {{ i18n.t('save') }}
            </button>
          </div>
        </form>
      }

      @if (showMemberForm()) {
        <form (ngSubmit)="createMember()" class="bg-white rounded-xl p-4 border border-zinc-200 grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <input type="text" [(ngModel)]="newMember.name" name="mName" required [placeholder]="i18n.t('memberName')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <input type="email" [(ngModel)]="newMember.email" name="mEmail" required [placeholder]="i18n.t('email')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <select [(ngModel)]="newMember.role" name="mRole" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
            <option value="member">{{ i18n.roleLabel('member') }}</option>
            <option value="team_leader">{{ i18n.roleLabel('team_leader') }}</option>
            <option value="account_manager">{{ i18n.roleLabel('account_manager') }}</option>
            <option value="admin">{{ i18n.roleLabel('admin') }}</option>
          </select>
          <select [(ngModel)]="newMember.departmentId" name="mDept" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
            <option [ngValue]="null">—</option>
            @for (d of departments(); track d.id) {
              <option [ngValue]="d.id">{{ i18n.pick(d.nameAr, d.nameEn) }}</option>
            }
          </select>
          <input type="number" min="1" max="20" [(ngModel)]="newMember.dailyCapacityPoints" name="mCap" [placeholder]="i18n.t('dailyCapacity')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <button type="submit" class="h-9 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer">
            {{ i18n.t('save') }}
          </button>
        </form>
      }

      <!-- Departments Grid -->
      <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        @for (d of departments(); track d.id) {
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90 flex flex-col justify-between gap-3">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-zinc-700">
                  <span class="w-2.5 h-2.5 rounded-full" [style.background]="d.color"></span>
                  {{ d.code }}
                </span>
                <span class="text-[11px] font-medium text-zinc-400 tabular-nums">{{ d.memberCount }}</span>
              </div>
              <div class="font-semibold text-sm text-zinc-900">{{ i18n.pick(d.nameAr, d.nameEn) }}</div>
              <div class="text-[11px] text-zinc-500">TL: {{ d.leaderName || '—' }}</div>
            </div>

            @if (auth.isAdmin()) {
              <div class="pt-2.5 border-t border-zinc-100 flex items-center gap-1.5">
                <button
                  (click)="startEditDept(d)"
                  class="flex-1 h-7 rounded-md bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 text-[11px] font-medium inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <app-icon name="edit" [size]="12" />
                  <span>{{ i18n.t('edit') }}</span>
                </button>
                <button
                  (click)="deleteDepartment(d)"
                  class="h-7 px-2 rounded-md bg-white hover:bg-rose-50 text-zinc-400 hover:text-rose-600 border border-zinc-200 hover:border-rose-200 text-[11px] font-medium inline-flex items-center justify-center transition cursor-pointer"
                  [title]="i18n.t('delete')"
                >
                  <app-icon name="trash" [size]="12" />
                </button>
              </div>
            }
          </div>
        }
      </div>

      <!-- Team Table -->
      <div class="bg-white rounded-xl border border-zinc-200/90 overflow-x-auto">
        <table class="w-full text-xs">
          <thead class="bg-zinc-50 text-zinc-500 font-semibold border-b border-zinc-200">
            <tr>
              <th class="px-5 py-2.5 text-start">{{ i18n.t('memberName') }}</th>
              <th class="px-5 py-2.5 text-start">{{ i18n.t('role') }}</th>
              <th class="px-5 py-2.5 text-start">{{ i18n.t('department') }}</th>
              <th class="px-5 py-2.5 text-start">{{ i18n.t('dailyCapacity') }}</th>
              <th class="px-5 py-2.5 text-start">{{ i18n.t('navWorkload') }}</th>
              @if (auth.isAdmin()) {
                <th class="px-5 py-2.5 text-end">{{ i18n.t('actions') }}</th>
              }
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            @for (u of users(); track u.id) {
              <tr class="hover:bg-zinc-50/70 transition">
                <td class="px-5 py-3">
                  <div class="font-semibold text-zinc-900">{{ u.name }}</div>
                  <div class="text-[11px] text-zinc-400">{{ u.email }}</div>
                </td>
                <td class="px-5 py-3">
                  <span class="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-medium text-[11px]">
                    {{ i18n.roleLabel(u.role) }}
                  </span>
                </td>
                <td class="px-5 py-3 font-medium text-zinc-700">
                  {{ u.departmentNameAr || u.departmentNameEn ? i18n.pick(u.departmentNameAr, u.departmentNameEn) : '—' }}
                </td>
                <td class="px-5 py-3 font-semibold tabular-nums">{{ u.dailyCapacityPoints }} {{ i18n.t('points') }}</td>
                <td class="px-5 py-3">
                  <span class="px-2 py-0.5 rounded-md border font-medium text-[11px] tabular-nums" [class]="workloadBadgeClass(u.workloadStatus)">
                    {{ u.utilizationPct ?? 0 }}% · {{ i18n.workloadLabel(u.workloadStatus || 'available') }}
                  </span>
                </td>
                @if (auth.isAdmin()) {
                  <td class="px-5 py-3 whitespace-nowrap">
                    <div class="flex items-center justify-end gap-1.5">
                      <button
                        (click)="startEditMember(u)"
                        class="h-7 px-2.5 rounded-md bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 font-medium text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <app-icon name="edit" [size]="12" />
                        <span>{{ i18n.t('edit') }}</span>
                      </button>
                      <button
                        (click)="deleteMember(u)"
                        [disabled]="u.id === auth.user()?.id"
                        class="h-7 px-2 rounded-md bg-white hover:bg-rose-50 disabled:opacity-35 disabled:cursor-not-allowed text-zinc-400 hover:text-rose-600 border border-zinc-200 hover:border-rose-200 font-medium text-[11px] inline-flex items-center transition cursor-pointer"
                        [title]="i18n.t('delete')"
                      >
                        <app-icon name="trash" [size]="12" />
                      </button>
                    </div>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Edit Department Modal -->
    @if (editingDept(); as ed) {
      <div class="fixed inset-0 z-50 bg-zinc-950/45 flex items-center justify-center p-4" (click)="editingDept.set(null)">
        <div class="bg-white rounded-xl shadow-xl border border-zinc-200 max-w-md w-full p-6 space-y-4" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-zinc-900">{{ i18n.t('editDepartment') }}</h2>
            <button (click)="editingDept.set(null)" class="text-zinc-400 hover:text-zinc-700 cursor-pointer">
              <app-icon name="x" [size]="16" />
            </button>
          </div>

          <form (ngSubmit)="saveEditDept()" class="space-y-3">
            <div class="grid grid-cols-3 gap-3">
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('deptCode') }}</label>
                <input type="text" [(ngModel)]="ed.code" name="edCode" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs uppercase" />
              </div>
              <div class="col-span-2">
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('color') }}</label>
                <div class="flex items-center gap-2">
                  <input type="color" [(ngModel)]="ed.color" name="edColor" class="w-9 h-9 rounded-lg border border-zinc-300 cursor-pointer" />
                  <input type="text" [(ngModel)]="ed.color" name="edColorHex" class="flex-1 h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
                </div>
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('deptNameAr') }}</label>
              <input type="text" [(ngModel)]="ed.nameAr" name="edNameAr" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
            </div>

            <div>
              <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('deptNameEn') }}</label>
              <input type="text" [(ngModel)]="ed.nameEn" name="edNameEn" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
            </div>

            <div>
              <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('leader') }}</label>
              <select [(ngModel)]="ed.leaderId" name="edLeader" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
                <option [ngValue]="null">—</option>
                @for (u of users(); track u.id) {
                  <option [ngValue]="u.id">{{ u.name }} ({{ i18n.roleLabel(u.role) }})</option>
                }
              </select>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="editingDept.set(null)" class="h-9 px-4 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-600 cursor-pointer">
                {{ i18n.t('cancel') }}
              </button>
              <button type="submit" class="h-9 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer">
                {{ i18n.t('save') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Edit Member Modal -->
    @if (editingMember(); as em) {
      <div class="fixed inset-0 z-50 bg-zinc-950/45 flex items-center justify-center p-4" (click)="editingMember.set(null)">
        <div class="bg-white rounded-xl shadow-xl border border-zinc-200 max-w-lg w-full p-6 space-y-4" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-zinc-900">{{ i18n.t('editMember') }}</h2>
            <button (click)="editingMember.set(null)" class="text-zinc-400 hover:text-zinc-700 cursor-pointer">
              <app-icon name="x" [size]="16" />
            </button>
          </div>

          <form (ngSubmit)="saveEditMember()" class="space-y-3">
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('memberName') }}</label>
                <input type="text" [(ngModel)]="em.name" name="emName" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('email') }}</label>
                <input type="email" [(ngModel)]="em.email" name="emEmail" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('role') }}</label>
                <select [(ngModel)]="em.role" name="emRole" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option value="member">{{ i18n.roleLabel('member') }}</option>
                  <option value="team_leader">{{ i18n.roleLabel('team_leader') }}</option>
                  <option value="account_manager">{{ i18n.roleLabel('account_manager') }}</option>
                  <option value="admin">{{ i18n.roleLabel('admin') }}</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('department') }}</label>
                <select [(ngModel)]="em.departmentId" name="emDept" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option [ngValue]="null">—</option>
                  @for (d of departments(); track d.id) {
                    <option [ngValue]="d.id">{{ i18n.pick(d.nameAr, d.nameEn) }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('titleAr') }}</label>
                <input type="text" [(ngModel)]="em.titleAr" name="emTitleAr" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('titleEn') }}</label>
                <input type="text" [(ngModel)]="em.titleEn" name="emTitleEn" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('dailyCapacity') }}</label>
                <input type="number" min="1" max="30" [(ngModel)]="em.dailyCapacityPoints" name="emCap" required class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-zinc-600 mb-1">{{ i18n.t('newPasswordOptional') }}</label>
                <input type="password" [(ngModel)]="em.password" name="emPass" placeholder="••••••" class="w-full h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="editingMember.set(null)" class="h-9 px-4 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-600 cursor-pointer">
                {{ i18n.t('cancel') }}
              </button>
              <button type="submit" class="h-9 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer">
                {{ i18n.t('save') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class TeamComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly departments = signal<Department[]>([]);
  readonly users = signal<User[]>([]);
  readonly showDeptForm = signal(false);
  readonly showMemberForm = signal(false);
  readonly errorMsg = signal('');

  readonly editingDept = signal<{
    id: number;
    code: string;
    nameAr: string;
    nameEn: string;
    color: string;
    leaderId: number | null;
  } | null>(null);

  readonly editingMember = signal<{
    id: number;
    name: string;
    email: string;
    role: string;
    departmentId: number | null;
    dailyCapacityPoints: number;
    titleAr: string;
    titleEn: string;
    password: string;
  } | null>(null);

  newDept = { code: '', nameAr: '', nameEn: '', color: '#0ea5e9', leaderId: null as number | null };
  newMember = {
    name: '',
    email: '',
    role: 'member',
    departmentId: null as number | null,
    dailyCapacityPoints: 10,
  };

  readonly workloadBadgeClass = workloadBadgeClass;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    const [depts, us] = await Promise.all([this.api.getDepartments(), this.api.getUsers()]);
    this.departments.set(depts);
    this.users.set(us);
  }

  async createDepartment(): Promise<void> {
    this.errorMsg.set('');
    if (!this.newDept.code.trim() || !this.newDept.nameAr.trim() || !this.newDept.nameEn.trim()) return;
    try {
      await this.api.createDepartment(this.newDept);
      this.newDept = { code: '', nameAr: '', nameEn: '', color: '#0ea5e9', leaderId: null };
      this.showDeptForm.set(false);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to create department');
    }
  }

  startEditDept(d: Department): void {
    this.errorMsg.set('');
    this.editingDept.set({
      id: d.id,
      code: d.code,
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      color: d.color,
      leaderId: d.leaderId ?? null,
    });
  }

  async saveEditDept(): Promise<void> {
    const ed = this.editingDept();
    if (!ed) return;
    this.errorMsg.set('');
    try {
      await this.api.updateDepartment(ed.id, {
        code: ed.code,
        nameAr: ed.nameAr,
        nameEn: ed.nameEn,
        color: ed.color,
        leaderId: ed.leaderId,
      });
      this.editingDept.set(null);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to update department');
    }
  }

  async deleteDepartment(d: Department): Promise<void> {
    this.errorMsg.set('');
    const label = this.i18n.pick(d.nameAr, d.nameEn);
    if (!window.confirm(`${this.i18n.t('confirmDeleteDept')}\n(${label})`)) return;
    try {
      await this.api.deleteDepartment(d.id);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to delete department');
    }
  }

  async createMember(): Promise<void> {
    this.errorMsg.set('');
    if (!this.newMember.name.trim() || !this.newMember.email.trim()) return;
    try {
      await this.api.createUser({ ...this.newMember, password: '123456' });
      this.newMember = { name: '', email: '', role: 'member', departmentId: null, dailyCapacityPoints: 10 };
      this.showMemberForm.set(false);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to create member');
    }
  }

  startEditMember(u: User): void {
    this.errorMsg.set('');
    this.editingMember.set({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      departmentId: u.departmentId ?? null,
      dailyCapacityPoints: u.dailyCapacityPoints,
      titleAr: u.titleAr || '',
      titleEn: u.titleEn || '',
      password: '',
    });
  }

  async saveEditMember(): Promise<void> {
    const em = this.editingMember();
    if (!em) return;
    this.errorMsg.set('');
    try {
      const payload: Record<string, unknown> = {
        name: em.name,
        email: em.email,
        role: em.role,
        departmentId: em.departmentId,
        dailyCapacityPoints: em.dailyCapacityPoints,
        titleAr: em.titleAr,
        titleEn: em.titleEn,
      };
      if (em.password.trim()) {
        payload['password'] = em.password.trim();
      }
      await this.api.updateUser(em.id, payload);
      this.editingMember.set(null);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to update member');
    }
  }

  async deleteMember(u: User): Promise<void> {
    this.errorMsg.set('');
    if (!window.confirm(`${this.i18n.t('confirmDeleteMember')}\n(${u.name})`)) return;
    try {
      await this.api.deleteUser(u.id);
      await this.load();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error || 'Failed to delete member');
    }
  }
}
