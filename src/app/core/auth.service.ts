import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { DemoAccount, Lang, User } from './models';
import { I18nService } from './i18n.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  readonly user = signal<User | null>(this.readStoredUser());
  readonly isAuthenticated = computed(() => Boolean(this.user() && localStorage.getItem('adsys_token')));

  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly isAm = computed(() => this.user()?.role === 'account_manager');
  readonly isTeamLeader = computed(() => this.user()?.role === 'team_leader');
  readonly isMember = computed(() => this.user()?.role === 'member');
  readonly canCreateTasks = computed(() => ['admin', 'account_manager', 'team_leader'].includes(this.user()?.role || ''));
  readonly canManageClients = computed(() => ['admin', 'account_manager'].includes(this.user()?.role || ''));
  readonly canReassign = computed(() => ['admin', 'account_manager', 'team_leader'].includes(this.user()?.role || ''));

  private readStoredUser(): User | null {
    try {
      const raw = localStorage.getItem('adsys_user');
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  async getDemoAccounts(): Promise<DemoAccount[]> {
    const res = await firstValueFrom(this.http.get<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts'));
    return res.accounts;
  }

  async login(email: string, password: string): Promise<User> {
    const res = await firstValueFrom(
      this.http.post<{ token: string; user: User }>('/api/auth/login', { email, password })
    );
    localStorage.setItem('adsys_token', res.token);
    localStorage.setItem('adsys_user', JSON.stringify(res.user));
    this.user.set(res.user);
    if (res.user.preferredLang) {
      this.i18n.setLang(res.user.preferredLang);
    }
    return res.user;
  }

  async refreshMe(): Promise<void> {
    if (!localStorage.getItem('adsys_token')) return;
    try {
      const res = await firstValueFrom(this.http.get<{ user: User }>('/api/auth/me'));
      localStorage.setItem('adsys_user', JSON.stringify(res.user));
      this.user.set(res.user);
    } catch {
      this.logout();
    }
  }

  async updateLangPreference(lang: Lang): Promise<void> {
    this.i18n.setLang(lang);
    if (!this.isAuthenticated()) return;
    try {
      const res = await firstValueFrom(
        this.http.patch<{ user: User }>('/api/auth/preferences', { preferredLang: lang })
      );
      localStorage.setItem('adsys_user', JSON.stringify(res.user));
      this.user.set(res.user);
    } catch {
      // Keep local preference even if offline
    }
  }

  logout(): void {
    localStorage.removeItem('adsys_token');
    localStorage.removeItem('adsys_user');
    this.user.set(null);
    this.router.navigateByUrl('/login');
  }
}
