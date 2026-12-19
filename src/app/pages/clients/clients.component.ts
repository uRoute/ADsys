import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { Client, User } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-zinc-900">{{ i18n.t('navClients') }}</h1>
          <p class="text-xs text-zinc-500 mt-0.5 tabular-nums">
            {{ clients().length }} {{ i18n.lang() === 'ar' ? 'عميل نشط' : 'active clients' }}
          </p>
        </div>

        @if (auth.canManageClients()) {
          <button
            (click)="showClientForm.set(!showClientForm())"
            class="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <app-icon name="plus" [size]="14" />
            <span>{{ i18n.t('addClient') }}</span>
          </button>
        }
      </div>

      @if (showClientForm()) {
        <form (ngSubmit)="createClient()" class="bg-white rounded-xl p-5 border border-zinc-200 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input type="text" [(ngModel)]="newClient.name" name="name" required [placeholder]="i18n.t('clientName') + ' *'" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <input type="text" [(ngModel)]="newClient.industry" name="industry" [placeholder]="i18n.t('industry')" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <input type="url" [(ngModel)]="newClient.brandKitUrl" name="brandKitUrl" [placeholder]="i18n.t('brandKit') + ' URL'" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs" />
          <select [(ngModel)]="newClient.accountManagerId" name="am" class="h-9 px-3 rounded-lg border border-zinc-300 text-xs bg-white">
            <option [ngValue]="null">{{ i18n.t('accountManager') }}</option>
            @for (am of accountManagers(); track am.id) {
              <option [ngValue]="am.id">{{ am.name }}</option>
            }
          </select>
          <div class="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
            <button type="button" (click)="showClientForm.set(false)" class="h-8 px-3 text-xs font-medium text-zinc-600 cursor-pointer">
              {{ i18n.t('cancel') }}
            </button>
            <button type="submit" class="h-8 px-4 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer">
              {{ i18n.t('save') }}
            </button>
          </div>
        </form>
      }

      <div class="grid md:grid-cols-2 gap-4">
        @for (c of clients(); track c.id) {
          <div class="bg-white rounded-xl border border-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.03)] p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-zinc-900">{{ c.name }}</h2>
                <div class="text-xs text-zinc-500 mt-0.5">{{ c.industry }} · AM: <strong class="font-medium text-zinc-700">{{ c.accountManagerName || '—' }}</strong></div>
              </div>
              @if (c.brandKitUrl) {
                <a
                  [href]="c.brandKitUrl"
                  target="_blank"
                  rel="noopener"
                  class="h-8 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <span>Brand Kit</span>
                  <app-icon name="external" [size]="12" />
                </a>
              }
            </div>

            @if (c.notes) {
              <p class="text-xs text-zinc-600 bg-zinc-50 px-3 py-2 rounded-lg border border-zinc-100">{{ c.notes }}</p>
            }

            <div>
              <div class="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                <span class="font-medium text-zinc-500">
                  {{ i18n.t('delivered') }}: {{ c.deliveredTasks }} / {{ c.totalTasks }}
                </span>
                <span class="font-semibold text-zinc-900">{{ completionPct(c) }}%</span>
              </div>
              <div class="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                <div class="h-full rounded-full bg-zinc-900" [style.width.%]="completionPct(c)"></div>
              </div>
            </div>

            <div class="space-y-2 pt-3 border-t border-zinc-100">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-zinc-800">{{ i18n.t('campaign') }} ({{ c.campaigns.length }})</span>
                @if (auth.canManageClients()) {
                  <button
                    (click)="openCampaignFormFor.set(openCampaignFormFor() === c.id ? null : c.id)"
                    class="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                  >
                    + {{ i18n.t('addCampaign') }}
                  </button>
                }
              </div>

              @if (openCampaignFormFor() === c.id) {
                <div class="p-3 rounded-lg bg-zinc-50 border border-zinc-200 grid sm:grid-cols-3 gap-2">
                  <input type="text" [(ngModel)]="newCampaign.title" [placeholder]="i18n.t('campaignTitle')" class="sm:col-span-3 h-8 px-2.5 rounded-md border border-zinc-300 text-xs bg-white" />
                  <input type="date" [(ngModel)]="newCampaign.startDate" class="h-8 px-2 rounded-md border border-zinc-300 text-xs bg-white" />
                  <input type="date" [(ngModel)]="newCampaign.endDate" class="h-8 px-2 rounded-md border border-zinc-300 text-xs bg-white" />
                  <button (click)="createCampaign(c.id)" class="h-8 px-3 rounded-md bg-zinc-900 text-white text-xs font-medium cursor-pointer">
                    {{ i18n.t('save') }}
                  </button>
                </div>
              }

              @for (cp of c.campaigns; track cp.id) {
                <div class="px-3 py-2 rounded-lg bg-zinc-50/80 border border-zinc-100 flex items-center justify-between text-xs">
                  <div>
                    <div class="font-medium text-zinc-900">{{ cp.title }}</div>
                    <div class="text-[11px] text-zinc-400 tabular-nums">{{ cp.startDate }} → {{ cp.endDate }}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-white border border-zinc-200 font-semibold text-[11px] text-zinc-700 tabular-nums">
                    {{ cp.deliveredTasks }}/{{ cp.totalTasks }}
                  </span>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ClientsComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly clients = signal<Client[]>([]);
  readonly accountManagers = signal<User[]>([]);
  readonly showClientForm = signal(false);
  readonly openCampaignFormFor = signal<number | null>(null);

  newClient = { name: '', industry: '', brandKitUrl: '', accountManagerId: null as number | null };
  newCampaign = {
    title: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  };

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    const [cls, users] = await Promise.all([this.api.getClients(), this.api.getUsers()]);
    this.clients.set(cls);
    this.accountManagers.set(users.filter((u) => u.role === 'account_manager' || u.role === 'admin'));
  }

  completionPct(c: Client): number {
    if (!c.totalTasks) return 0;
    return Math.round((c.deliveredTasks / c.totalTasks) * 100);
  }

  async createClient(): Promise<void> {
    if (!this.newClient.name.trim()) return;
    await this.api.createClient(this.newClient);
    this.newClient = { name: '', industry: '', brandKitUrl: '', accountManagerId: null };
    this.showClientForm.set(false);
    await this.load();
  }

  async createCampaign(clientId: number): Promise<void> {
    if (!this.newCampaign.title.trim()) return;
    await this.api.createCampaign(clientId, this.newCampaign);
    this.newCampaign.title = '';
    this.openCampaignFormFor.set(null);
    await this.load();
  }
}
