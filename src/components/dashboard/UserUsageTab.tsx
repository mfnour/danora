import { BarChart3 } from 'lucide-react';
import type { AppView, UserServiceDesk } from '../../types';
import { AI_MODELS, getModelConfig } from '../../data/defaults';
import { formatPersianNumber } from '../../utils/articleLogic';
import { PowerMeter } from '../ModelClassificationTable';

interface UserUsageTabProps {
  desk: UserServiceDesk;
  onNavigateView: (view: AppView) => void;
}

export function UserUsageTab({ desk, onNavigateView }: UserUsageTabProps) {
  const { usage } = desk;
  const tokenPct =
    usage.tokenLimit > 0 ? Math.min(100, Math.round((usage.todayTokens / usage.tokenLimit) * 100)) : 0;
  const reqPct =
    usage.requestLimit > 0
      ? Math.min(100, Math.round((usage.todayRequests / usage.requestLimit) * 100))
      : 0;
  const maxDayTokens = Math.max(1, ...usage.last7Days.map((d) => d.tokens));
  const favModelName = usage.favoriteModelId ? getModelConfig(usage.favoriteModelId).name : '—';

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">مصرف امروز حساب</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
            {formatPersianNumber(usage.todayTokens)} توکن
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            {formatPersianNumber(usage.todayRequests)} از {formatPersianNumber(usage.requestLimit)}{' '}
            درخواست ({formatPersianNumber(reqPct)}٪ سهمیه)
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">مصرف ۷ روز گذشته</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
            {formatPersianNumber(usage.last7DaysTokens)} توکن
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            {formatPersianNumber(usage.last7DaysRequests)} درخواست در هفته اخیر
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">مصرف کل تجمعی</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
            {formatPersianNumber(usage.allTimeTokens)} توکن
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            ورودی: {formatPersianNumber(usage.allTimeInputTokens)} · خروجی:{' '}
            {formatPersianNumber(usage.allTimeOutputTokens)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">واحد سهمیه و مدل غالب</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
            {formatPersianNumber(Math.round(usage.allTimeQuotaUnits))} واحد
          </div>
          <div className="mt-1 truncate text-[11.5px] text-[#7D7692] dark:text-[#9089A8]">
            مدل پرتکرار: <span dir="ltr">{favModelName}</span>
          </div>
        </div>
      </div>

      {/* Today Quota Bars */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              ظرفیت توکن امروز
            </span>
            <span className="font-mono text-[13px] font-semibold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
              {formatPersianNumber(tokenPct)}٪
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEBF8] dark:bg-[#29233C]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                tokenPct >= usage.warningThresholdPct ? 'bg-amber-500' : 'bg-[#6D28D9] dark:bg-[#8B5CF6]'
              }`}
              style={{ width: `${tokenPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
            <span>باقی‌مانده: {formatPersianNumber(usage.remainingTokens)} توکن</span>
            <span>
              سقف: {formatPersianNumber(usage.tokenLimit)}
              {usage.customTokenLimit ? ' (سفارشی)' : ''}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              تعداد درخواست‌های امروز
            </span>
            <span className="font-mono text-[13px] font-semibold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
              {formatPersianNumber(reqPct)}٪
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEBF8] dark:bg-[#29233C]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                reqPct >= usage.warningThresholdPct ? 'bg-amber-500' : 'bg-[#6D28D9] dark:bg-[#8B5CF6]'
              }`}
              style={{ width: `${reqPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
            <span>باقی‌مانده: {formatPersianNumber(usage.remainingRequests)} پیام</span>
            <span>بازنشانی روزانه ساعت ۰۰:۰۰ UTC</span>
          </div>
        </div>
      </div>

      {/* 7-day trend & Per-Model breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              روند مصرف ۷ روز گذشته
            </h3>
            <button
              type="button"
              onClick={() => onNavigateView('usage')}
              className="text-[12px] font-semibold text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
            >
              تنظیمات مصرف
            </button>
          </div>
          <div className="mt-5 grid grid-cols-7 items-end gap-2">
            {usage.last7Days.map((day) => {
              const barPct =
                day.tokens > 0 ? Math.max(8, Math.round((day.tokens / maxDayTokens) * 100)) : 2;
              return (
                <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                  <span className="text-[10.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                    {day.tokens > 0 ? formatPersianNumber(day.tokens) : '۰'}
                  </span>
                  <div className="flex h-28 w-full items-end overflow-hidden rounded-xl bg-[#F4F1FA] p-1 dark:bg-[#221D33]">
                    <div
                      className="w-full rounded-lg bg-[#6D28D9] transition-all duration-300 dark:bg-[#8B5CF6]"
                      style={{ height: `${barPct}%` }}
                      title={`${day.label}: ${formatPersianNumber(day.tokens)} توکن (${formatPersianNumber(day.messages)} پیام)`}
                    />
                  </div>
                  <span className="truncate text-[10.5px] text-[#665F7B] dark:text-[#ABA4BE]">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
          <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            مصرف کل به تفکیک مدل‌های هوش مصنوعی
          </h3>
          <div className="mt-3 max-h-[260px] divide-y divide-[#F2EEF9] overflow-y-auto pr-1 dark:divide-[#252036]">
            {AI_MODELS.map((m) => {
              const stat = usage.byModel[m.id] || { tokens: 0, messages: 0 };
              return (
                <div key={m.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="truncate text-[12.5px] font-semibold">
                        {m.name}
                      </span>
                      <PowerMeter tier={m.powerTier} rank={m.powerRank} compact />
                    </div>
                  </div>
                  <div className="shrink-0 text-left text-[11.5px] tabular-nums">
                    <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                      {formatPersianNumber(stat.tokens)}
                    </span>{' '}
                    <span className="text-[#7D7692]">
                      توکن · {formatPersianNumber(stat.messages)} پیام
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Server Usage Ledger */}
      <section className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="border-b border-[#EFEBF7] px-5 py-3.5 dark:border-[#262236]">
          <h3 className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            آخرین درخواست‌ها و فعالیت‌های پردازشی حساب ({formatPersianNumber(usage.recentLogs.length)})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12.5px]">
            <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1D1A2B] dark:text-[#9F98B4]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">زمان</th>
                <th className="px-4 py-2.5 font-semibold">گفت‌وگو / عملیات</th>
                <th className="px-4 py-2.5 font-semibold">مدل</th>
                <th className="px-4 py-2.5 font-semibold">ورودی / خروجی</th>
                <th className="px-4 py-2.5 font-semibold">واحد سهمیه</th>
                <th className="px-4 py-2.5 font-semibold">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
              {usage.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#7D7692]">
                    <BarChart3 className="mx-auto mb-2 h-6 w-6 opacity-45" />
                    <div>هنوز رکورد مصرفی در سرور برای حساب شما ثبت نشده است.</div>
                  </td>
                </tr>
              ) : (
                usage.recentLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1D1A2B]"
                  >
                    <td className="px-4 py-2.5 text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                      {new Date(log.timestamp).toLocaleString('fa-IR')}
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-2.5 font-medium">
                      {log.chatTitle}
                    </td>
                    <td dir="ltr" className="px-4 py-2.5 text-right font-mono text-[12px]">
                      {getModelConfig(log.modelId).name}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {formatPersianNumber(log.inputTokens)} / {formatPersianNumber(log.outputTokens)}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {formatPersianNumber(Math.round(log.quotaUnits))}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-[11.5px] font-semibold ${
                          log.status === 'error'
                            ? 'text-rose-600 dark:text-rose-400'
                            : log.status === 'aborted'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {log.status === 'error'
                          ? 'خطا'
                          : log.status === 'aborted'
                            ? 'متوقف‌شده'
                            : 'موفق'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
