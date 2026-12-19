import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n.service';
import { ReportOverview } from '../../core/models';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-zinc-900">{{ i18n.t('navReports') }}</h1>
        <p class="text-xs text-zinc-500 mt-0.5">
          {{ i18n.lang() === 'ar'
            ? 'تحليل أسباب التعديلات، معدل الالتزام بالمواعيد، وأداء الأقسام'
            : 'Revision root-cause breakdown, on-time delivery rate, and department metrics' }}
        </p>
      </div>

      @if (overview(); as data) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('onTimeRate') }}</div>
            <div class="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{{ data.kpis.onTimeRate }}%</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('avgRevisions') }}</div>
            <div class="text-2xl font-bold text-zinc-900 mt-1 tabular-nums">{{ data.kpis.avgRevisions }}</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('overdue') }}</div>
            <div class="text-2xl font-bold text-rose-600 mt-1 tabular-nums">{{ data.kpis.overdueCount }}</div>
          </div>
          <div class="bg-white rounded-xl p-4 border border-zinc-200/90">
            <div class="text-xs font-medium text-zinc-500">{{ i18n.t('overloadedUsers') }}</div>
            <div class="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{{ data.kpis.overloadedUsers }}</div>
          </div>
        </div>

        <div class="bg-white rounded-xl border border-zinc-200/90 p-5 space-y-4">
          <h2 class="text-sm font-semibold text-zinc-900">{{ i18n.t('revisionRootCauses') }}</h2>
          <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            @for (item of revisionCards(data); track item.key) {
              <div class="p-3.5 rounded-lg border border-zinc-200/80 bg-zinc-50/70 space-y-2">
                <div class="flex items-center justify-between text-xs font-medium text-zinc-600">
                  <span>{{ item.label }}</span>
                  <span class="text-base font-bold text-zinc-900 tabular-nums">{{ item.count }}</span>
                </div>
                <div class="h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div class="h-full rounded-full" [class]="item.barClass" [style.width.%]="item.pct"></div>
                </div>
                <div class="text-[11px] text-zinc-400 tabular-nums">{{ item.pct }}%</div>
              </div>
            }
          </div>
        </div>

        <div class="bg-white rounded-xl border border-zinc-200/90 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-zinc-100">
            <h2 class="text-sm font-semibold text-zinc-900">{{ i18n.t('deptPerformance') }}</h2>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead class="bg-zinc-50 text-zinc-500 font-semibold border-b border-zinc-200">
                <tr>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('department') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('activeTasks') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('delivered') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('onTimeRate') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('overdue') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('atRisk') }}</th>
                  <th class="px-5 py-2.5 text-start">{{ i18n.t('avgRevisions') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-100 tabular-nums">
                @for (dp of data.departmentPerformance; track dp.departmentId) {
                  <tr>
                    <td class="px-5 py-3.5 font-semibold text-zinc-900 flex items-center gap-2">
                      <span class="w-2.5 h-2.5 rounded-full" [style.background]="dp.color"></span>
                      <span>{{ i18n.pick(dp.nameAr, dp.nameEn) }}</span>
                    </td>
                    <td class="px-5 py-3.5 font-medium">{{ dp.active }}</td>
                    <td class="px-5 py-3.5 font-medium text-emerald-700">{{ dp.delivered }}</td>
                    <td class="px-5 py-3.5">
                      <span
                        class="px-2 py-0.5 rounded font-semibold"
                        [class.bg-emerald-50]="dp.onTimeRate >= 80"
                        [class.text-emerald-700]="dp.onTimeRate >= 80"
                        [class.bg-amber-50]="dp.onTimeRate < 80"
                        [class.text-amber-700]="dp.onTimeRate < 80"
                      >
                        {{ dp.onTimeRate }}%
                      </span>
                    </td>
                    <td class="px-5 py-3.5 font-semibold text-rose-600">{{ dp.overdue }}</td>
                    <td class="px-5 py-3.5 font-medium text-amber-700">{{ dp.atRisk }}</td>
                    <td class="px-5 py-3.5 font-medium text-zinc-700">{{ dp.avgRevisions }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class ReportsComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  readonly overview = signal<ReportOverview | null>(null);

  async ngOnInit(): Promise<void> {
    this.overview.set(await this.api.getReportOverview());
  }

  revisionCards(data: ReportOverview) {
    const r = data.revisionReasons;
    const total = Math.max(1, r.client_change + r.execution_error + r.unclear_brief + r.internal_qa);
    return [
      {
        key: 'client_change',
        label: this.i18n.reasonLabel('client_change'),
        count: r.client_change,
        pct: Math.round((r.client_change / total) * 100),
        barClass: 'bg-amber-500',
      },
      {
        key: 'execution_error',
        label: this.i18n.reasonLabel('execution_error'),
        count: r.execution_error,
        pct: Math.round((r.execution_error / total) * 100),
        barClass: 'bg-rose-600',
      },
      {
        key: 'unclear_brief',
        label: this.i18n.reasonLabel('unclear_brief'),
        count: r.unclear_brief,
        pct: Math.round((r.unclear_brief / total) * 100),
        barClass: 'bg-zinc-700',
      },
      {
        key: 'internal_qa',
        label: this.i18n.reasonLabel('internal_qa'),
        count: r.internal_qa,
        pct: Math.round((r.internal_qa / total) * 100),
        barClass: 'bg-blue-600',
      },
    ];
  }
}
