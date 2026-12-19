import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { I18nService } from '../core/i18n.service';
import { ApiService } from '../core/api.service';
import { NotificationItem } from '../core/models';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="min-h-screen flex bg-[#F7F8FA] text-zinc-900">
      <!-- Mobile backdrop -->
      @if (mobileMenuOpen()) {
        <div
          class="fixed inset-0 z-30 bg-zinc-950/35 lg:hidden"
          (click)="mobileMenuOpen.set(false)"
        ></div>
      }

      <!-- Editorial Light Sidebar -->
      <aside
        class="fixed lg:sticky top-0 inset-y-0 z-40 w-60 shrink-0 bg-white border-e border-zinc-200/90 flex flex-col transition-transform duration-200 lg:translate-x-0"
        [class.translate-x-0]="mobileMenuOpen()"
        [class.translate-x-full]="!mobileMenuOpen() && i18n.isRtl()"
        [class.-translate-x-full]="!mobileMenuOpen() && !i18n.isRtl()"
        [class.right-0]="i18n.isRtl()"
        [class.left-0]="!i18n.isRtl()"
      >
        <!-- Brand -->
        <div class="h-14 px-4 border-b border-zinc-200/80 flex items-center gap-2.5">
          <div class="w-7 h-7 rounded-lg bg-zinc-900 flex items-center justify-center font-bold text-white text-xs tracking-tight">
            AF
          </div>
          <div class="min-w-0 leading-tight">
            <div class="font-bold text-sm tracking-tight text-zinc-900">{{ i18n.t('brandName') }}</div>
            <div class="text-[11px] text-zinc-400 truncate">{{ i18n.lang() === 'ar' ? 'مساحة العمل' : 'Workspace' }}</div>
          </div>
        </div>

        <!-- Navigation -->
        <nav class="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          <a
            routerLink="/dashboard"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="dashboard" [size]="16" />
            <span>{{ i18n.t('navDashboard') }}</span>
          </a>

          <a
            routerLink="/tasks"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="tasks" [size]="16" />
            <span>{{ i18n.t('navTasks') }}</span>
          </a>

          <a
            routerLink="/workload"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="workload" [size]="16" />
            <span>{{ i18n.t('navWorkload') }}</span>
          </a>

          <a
            routerLink="/clients"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="clients" [size]="16" />
            <span>{{ i18n.t('navClients') }}</span>
          </a>

          <a
            routerLink="/reports"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="reports" [size]="16" />
            <span>{{ i18n.t('navReports') }}</span>
          </a>

          <a
            routerLink="/team"
            routerLinkActive="bg-zinc-100 text-zinc-950 font-semibold"
            (click)="mobileMenuOpen.set(false)"
            class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-50 transition"
          >
            <app-icon name="team" [size]="16" />
            <span>{{ i18n.t('navTeam') }}</span>
          </a>
        </nav>

        <!-- Current User Footer -->
        @if (auth.user(); as u) {
          <div class="p-3 border-t border-zinc-200/80">
            <div class="flex items-center gap-2.5 px-2 py-1.5">
              <div class="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center font-semibold text-xs shrink-0">
                {{ u.name.slice(0, 2) }}
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs font-semibold text-zinc-900 truncate">{{ u.name }}</div>
                <div class="text-[11px] text-zinc-500 truncate">{{ i18n.roleLabel(u.role) }}</div>
              </div>
              <button
                (click)="auth.logout()"
                [title]="i18n.t('logout')"
                class="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <app-icon name="logout" [size]="15" />
              </button>
            </div>
          </div>
        }
      </aside>

      <!-- Main Area -->
      <div class="flex-1 min-w-0 flex flex-col">
        <!-- Topbar -->
        <header class="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-xs border-b border-zinc-200/80 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <button
              (click)="mobileMenuOpen.set(!mobileMenuOpen())"
              class="lg:hidden p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 cursor-pointer"
              aria-label="Menu"
            >
              <app-icon name="menu" [size]="18" />
            </button>

            @if (auth.user(); as u) {
              <div class="hidden sm:flex items-center gap-2 text-xs">
                <span class="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-medium border border-zinc-200/80">
                  {{ i18n.roleLabel(u.role) }}
                </span>
                @if (u.departmentNameAr || u.departmentNameEn) {
                  <span class="text-zinc-300">/</span>
                  <span class="text-zinc-600 font-medium">
                    {{ i18n.pick(u.departmentNameAr, u.departmentNameEn) }}
                  </span>
                }
              </div>
            }
          </div>

          <div class="flex items-center gap-2">
            <!-- Language Switch -->
            <button
              (click)="toggleLanguage()"
              class="h-8 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 flex items-center gap-1.5 transition cursor-pointer"
            >
              <app-icon name="globe" [size]="14" />
              <span>{{ i18n.lang() === 'ar' ? 'EN' : 'عربي' }}</span>
            </button>

            <!-- Notifications -->
            <div class="relative">
              <button
                (click)="toggleNotifMenu()"
                class="relative h-8 w-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition cursor-pointer"
              >
                <app-icon name="bell" [size]="15" />
                @if (unreadCount() > 0) {
                  <span class="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {{ unreadCount() }}
                  </span>
                }
              </button>

              @if (notifOpen()) {
                <div
                  class="absolute mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-zinc-200 z-50 overflow-hidden"
                  [class.left-0]="i18n.isRtl()"
                  [class.right-0]="!i18n.isRtl()"
                >
                  <div class="px-4 py-2.5 border-b border-zinc-100 flex items-center justify-between gap-2 bg-zinc-50/70">
                    <span class="font-semibold text-xs text-zinc-900">{{ i18n.t('notifications') }}</span>
                    <div class="flex items-center gap-2.5">
                      <button
                        (click)="runSlaScan()"
                        class="text-[11px] font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
                      >
                        {{ i18n.t('runSlaScan') }}
                      </button>
                      @if (unreadCount() > 0) {
                        <button
                          (click)="markAllRead()"
                          class="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                        >
                          {{ i18n.t('markAllRead') }}
                        </button>
                      }
                    </div>
                  </div>

                  <div class="max-h-96 overflow-y-auto divide-y divide-zinc-100">
                    @for (n of notifications(); track n.id) {
                      <div
                        (click)="openNotification(n)"
                        class="px-4 py-3 hover:bg-zinc-50 cursor-pointer transition flex gap-3 items-start"
                        [class.bg-blue-50/30]="!n.isRead"
                      >
                        <span
                          class="w-2 h-2 rounded-full mt-1.5 shrink-0"
                          [class]="notifDotClass(n.type)"
                        ></span>
                        <div class="min-w-0 flex-1">
                          <div class="text-xs font-semibold text-zinc-900">{{ i18n.pick(n.titleAr, n.titleEn) }}</div>
                          <div class="text-xs text-zinc-500 mt-0.5 leading-relaxed">{{ i18n.pick(n.messageAr, n.messageEn) }}</div>
                        </div>
                      </div>
                    } @empty {
                      <div class="py-8 text-center text-xs text-zinc-400">{{ i18n.t('noNotifications') }}</div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </header>

        <!-- Page Content -->
        <main class="flex-1 p-4 lg:p-6 max-w-[1520px] w-full mx-auto">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly notifications = signal<NotificationItem[]>([]);
  readonly unreadCount = signal(0);

  ngOnInit(): void {
    this.auth.refreshMe();
    this.loadNotifications();
  }

  async loadNotifications(): Promise<void> {
    try {
      const res = await this.api.getNotifications();
      this.notifications.set(res.notifications);
      this.unreadCount.set(res.unreadCount);
    } catch {
      // Ignore transient errors
    }
  }

  toggleNotifMenu(): void {
    const next = !this.notifOpen();
    this.notifOpen.set(next);
    if (next) this.loadNotifications();
  }

  async toggleLanguage(): Promise<void> {
    const next = this.i18n.toggleLang();
    await this.auth.updateLangPreference(next);
  }

  async markAllRead(): Promise<void> {
    await this.api.markAllNotificationsRead();
    await this.loadNotifications();
  }

  async runSlaScan(): Promise<void> {
    await this.api.runSlaScan();
    await this.loadNotifications();
  }

  async openNotification(n: NotificationItem): Promise<void> {
    if (!n.isRead) {
      await this.api.markNotificationRead(n.id);
      await this.loadNotifications();
    }
    this.notifOpen.set(false);
    if (n.taskId) {
      this.router.navigate(['/tasks'], { queryParams: { taskId: n.taskId } });
    }
  }

  notifDotClass(type: string): string {
    switch (type) {
      case 'overdue':
      case 'escalation':
        return 'bg-rose-600';
      case 'at_risk':
        return 'bg-amber-500';
      case 'revision':
        return 'bg-rose-500';
      case 'handoff':
        return 'bg-sky-500';
      case 'approval':
        return 'bg-emerald-500';
      default:
        return 'bg-zinc-400';
    }
  }
}
