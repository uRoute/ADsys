import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { DemoAccount } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="min-h-screen bg-[#F7F8FA] flex flex-col justify-between p-4 sm:p-8">
      <!-- Top Bar -->
      <div class="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center font-bold text-white text-xs tracking-tight">
            AF
          </div>
          <span class="font-bold text-base tracking-tight text-zinc-900">{{ i18n.t('brandName') }}</span>
        </div>

        <button
          (click)="i18n.toggleLang()"
          class="h-8 px-3 rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
        >
          <app-icon name="globe" [size]="14" />
          <span>{{ i18n.lang() === 'ar' ? 'English' : 'العربية' }}</span>
        </button>
      </div>

      <!-- Main Centered Container -->
      <div class="max-w-5xl w-full mx-auto my-8 grid lg:grid-cols-12 gap-6 items-start">
        <!-- Sign-in Form -->
        <div class="lg:col-span-5 bg-white rounded-xl p-6 sm:p-7 border border-zinc-200/90 shadow-[0_1px_3px_rgba(16,24,40,0.05)]">
          <h1 class="text-lg font-bold text-zinc-900 tracking-tight">{{ i18n.t('loginTitle') }}</h1>
          <p class="text-xs text-zinc-500 mt-1 mb-6 leading-relaxed">{{ i18n.t('loginSubtitle') }}</p>

          @if (error()) {
            <div class="mb-4 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {{ error() }}
            </div>
          }

          <form (ngSubmit)="submit()" class="space-y-4">
            <div>
              <label class="block text-xs font-medium text-zinc-700 mb-1.5">{{ i18n.t('email') }}</label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                required
                placeholder="name@company.com"
                class="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 outline-none text-sm transition"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-zinc-700 mb-1.5">{{ i18n.t('password') }}</label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                required
                placeholder="••••••••"
                class="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 outline-none text-sm transition"
              />
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="w-full h-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
            >
              {{ loading() ? i18n.t('signingIn') : i18n.t('signIn') }}
            </button>
          </form>
        </div>

        <!-- Team Accounts Directory -->
        <div class="lg:col-span-7 bg-white rounded-xl p-5 sm:p-6 border border-zinc-200/90 shadow-[0_1px_3px_rgba(16,24,40,0.05)]">
          <div class="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-zinc-100">
            <h2 class="text-xs font-semibold text-zinc-900">
              {{ i18n.lang() === 'ar' ? 'الوصول السريع لحسابات الفريق' : 'Quick Team Sign-In' }}
            </h2>
            <span class="text-[11px] text-zinc-400">
              {{ i18n.lang() === 'ar' ? 'اختر حساباً للمتابعة' : 'Select an account' }}
            </span>
          </div>

          <div class="grid sm:grid-cols-2 gap-2">
            @for (acc of demoAccounts(); track acc.id) {
              <button
                type="button"
                (click)="quickLogin(acc.email)"
                [disabled]="loading()"
                class="text-start p-2.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200/80 hover:border-zinc-400 transition flex items-center gap-3 cursor-pointer"
              >
                <div
                  class="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-[11px] text-white shrink-0"
                  [style.background]="acc.departmentColor || '#18181b'"
                >
                  {{ acc.name.slice(0, 2) }}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-xs font-semibold text-zinc-900 truncate">{{ acc.name }}</div>
                  <div class="text-[11px] text-zinc-500 truncate">
                    {{ i18n.roleLabel(acc.role) }}
                    @if (acc.departmentNameAr || acc.departmentNameEn) {
                      <span> · {{ i18n.pick(acc.departmentNameAr, acc.departmentNameEn) }}</span>
                    }
                  </div>
                </div>
              </button>
            }
          </div>
        </div>
      </div>

      <!-- Subtle Footer -->
      <div class="max-w-5xl w-full mx-auto text-center text-[11px] text-zinc-400">
        © {{ year }} {{ i18n.t('brandName') }}
      </div>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly year = new Date().getFullYear();
  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');
  readonly demoAccounts = signal<DemoAccount[]>([]);

  async ngOnInit(): Promise<void> {
    if (this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/dashboard');
      return;
    }
    try {
      this.demoAccounts.set(await this.auth.getDemoAccounts());
    } catch {
      // Backend might be offline
    }
  }

  async quickLogin(accEmail: string): Promise<void> {
    this.email = accEmail;
    this.password = '123456';
    await this.submit();
  }

  async submit(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      await this.auth.login(this.email, this.password);
      this.router.navigateByUrl('/dashboard');
    } catch (err: any) {
      this.error.set(err?.error?.error || 'Login failed. Please check your credentials.');
    } finally {
      this.loading.set(false);
    }
  }
}
