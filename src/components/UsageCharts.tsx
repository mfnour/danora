import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { formatPersianNumber } from '../utils/articleLogic';
import type {
  DailyPoint,
  HourlyBucket,
  QuotaHealthLevel,
  TokenBreakdown,
  WeeklyAnalytics,
} from '../utils/usageAnalytics';

const HEALTH_META: Record<
  QuotaHealthLevel,
  {
    label: string;
    stroke: string;
    textClass: string;
    trackClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  normal: {
    label: 'عادی و پایدار',
    stroke: '#6D28D9',
    textClass: 'text-[#5B21B6] dark:text-[#C4B5FD]',
    trackClass: 'stroke-[#EFEBF8] dark:stroke-[#2A243D]',
    icon: CheckCircle2,
  },
  elevated: {
    label: 'مصرف رو به افزایش',
    stroke: '#4F46E5',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    trackClass: 'stroke-indigo-100 dark:stroke-indigo-950/60',
    icon: TrendingUp,
  },
  critical: {
    label: 'نزدیک به سقف روزانه',
    stroke: '#D97706',
    textClass: 'text-amber-700 dark:text-amber-300',
    trackClass: 'stroke-amber-100 dark:stroke-amber-950/60',
    icon: AlertTriangle,
  },
  exceeded: {
    label: 'سقف روزانه تکمیل شده',
    stroke: '#DC2626',
    textClass: 'text-rose-700 dark:text-rose-300',
    trackClass: 'stroke-rose-100 dark:stroke-rose-950/60',
    icon: AlertTriangle,
  },
};

export function QuotaRingCard({
  title,
  unitLabel,
  used,
  limit,
  remaining,
  pct,
  health,
  rateLabel,
  projectionLabel,
  footerNote,
}: {
  title: string;
  unitLabel: string;
  used: number;
  limit: number;
  remaining: number;
  pct: number;
  health: QuotaHealthLevel;
  rateLabel: string;
  projectionLabel: string;
  footerNote: string;
}) {
  const meta = HEALTH_META[health];
  const StatusIcon = meta.icon;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.max(0, Math.min(100, pct));
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#E5E0F0] bg-white p-5 transition-colors dark:border-[#2C273F] dark:bg-[#171422]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              {title}
            </h2>
          </div>
          <div className={`mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium ${meta.textClass}`}>
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{meta.label}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#F0ECF7] pt-3.5 dark:border-[#262138]">
            <div>
              <div className="text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">مصرف‌شده امروز</div>
              <div className="mt-0.5 text-[18px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                {formatPersianNumber(used)}{' '}
                <span className="text-[11.5px] font-normal text-[#7B7390] dark:text-[#9D95B4]">
                  {unitLabel}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">سهمیه باقی‌مانده</div>
              <div className="mt-0.5 text-[18px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                {formatPersianNumber(remaining)}{' '}
                <span className="text-[11.5px] font-normal text-[#7B7390] dark:text-[#9D95B4]">
                  {unitLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Accessible radial progress ring */}
        <div
          className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center"
          role="progressbar"
          aria-valuenow={clampedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`درصد مصرف ${title}`}
        >
          <svg
            width="104"
            height="104"
            viewBox="0 0 104 104"
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              strokeWidth="9"
              className={meta.trackClass}
            />
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke={meta.stroke}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-[19px] font-bold leading-none text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
              {formatPersianNumber(clampedPct)}٪
            </span>
            <span className="mt-1 text-[10.5px] text-[#7D7592] tabular-nums dark:text-[#9A92B2]">
              از {formatPersianNumber(limit)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2 border-t border-[#F0ECF7] pt-3 text-[12px] text-[#665F7C] tabular-nums dark:border-[#262138] dark:text-[#A49CB9]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span>{rateLabel}</span>
          <span>{projectionLabel}</span>
        </div>
        <div className="text-[11.5px] text-[#7D7592] dark:text-[#9088A8]">{footerNote}</div>
      </div>
    </article>
  );
}

export function WeeklyTrendChart({
  last7Days,
  weekly,
}: {
  last7Days: DailyPoint[];
  weekly: WeeklyAnalytics;
}) {
  const [metric, setMetric] = useState<'tokens' | 'messages'>('tokens');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const values = useMemo(
    () => last7Days.map((d) => (metric === 'tokens' ? d.tokens : d.messages)),
    [last7Days, metric],
  );
  const maxValue = Math.max(1, ...values);
  const avgValue = metric === 'tokens' ? weekly.avgDailyTokens : weekly.avgDailyMessages;
  const avgLinePct =
    avgValue > 0 ? Math.min(96, Math.max(6, Math.round((avgValue / maxValue) * 100))) : 0;

  const focusedDay = useMemo(() => {
    if (selectedDateKey) {
      const found = last7Days.find((d) => d.dateKey === selectedDateKey);
      if (found) return found;
    }
    return last7Days[last7Days.length - 1] || null;
  }, [last7Days, selectedDateKey]);

  const peakKey = weekly.peakDay?.dateKey || null;

  return (
    <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            روند مصرف ۷ روز گذشته
          </h2>
          <p className="mt-0.5 text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
            {weekly.activeDaysCount > 0
              ? `${formatPersianNumber(weekly.activeDaysCount)} روز فعال · مجموع ${formatPersianNumber(weekly.totalTokens)} توکن`
              : 'هنوز فعالیتی در بازه ۷ روز گذشته ثبت نشده است'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl bg-[#F3EFFB] p-1 dark:bg-[#221D33]"
          role="tablist"
          aria-label="شاخص نمودار هفتگی"
        >
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'tokens'}
            onClick={() => setMetric('tokens')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              metric === 'tokens'
                ? 'bg-white text-[#5B21B6] shadow-xs dark:bg-[#32294D] dark:text-[#EDE9FE]'
                : 'text-[#6B6480] hover:text-[#1A1626] dark:text-[#A49CB9] dark:hover:text-white'
            }`}
          >
            توکن‌ها
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'messages'}
            onClick={() => setMetric('messages')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              metric === 'messages'
                ? 'bg-white text-[#5B21B6] shadow-xs dark:bg-[#32294D] dark:text-[#EDE9FE]'
                : 'text-[#6B6480] hover:text-[#1A1626] dark:text-[#A49CB9] dark:hover:text-white'
            }`}
          >
            درخواست‌ها
          </button>
        </div>
      </div>

      {/* Selected day readout bar */}
      {focusedDay && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8FE] px-3.5 py-2.5 text-[12.5px] tabular-nums dark:bg-[#1E1A2D]">
          <div className="flex flex-wrap items-center gap-2 text-[#2A243C] dark:text-[#ECE9F6]">
            <span className="font-semibold">{focusedDay.label}</span>
            <span className="text-[#8B82A4] dark:text-[#7D7596]" dir="ltr">
              {focusedDay.dateKey}
            </span>
            {peakKey === focusedDay.dateKey && focusedDay.tokens > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                <Flame className="h-3.5 w-3.5" />
                اوج هفته
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[#554E6A] dark:text-[#C2BBD6]">
            <span>{formatPersianNumber(focusedDay.tokens)} توکن</span>
            <span aria-hidden="true" className="text-[#C7BFE0] dark:text-[#3A3352]">
              ·
            </span>
            <span>{formatPersianNumber(focusedDay.messages)} درخواست</span>
            {avgValue > 0 && (
              <>
                <span aria-hidden="true" className="text-[#C7BFE0] dark:text-[#3A3352]">
                  ·
                </span>
                <span className="text-[#6D28D9] dark:text-[#C4B5FD]">
                  خط میانگین: {formatPersianNumber(avgValue)}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bars container */}
      <div className="relative pt-4">
        {avgLinePct > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-0 border-t border-dashed border-[#8B5CF6]/45 dark:border-[#A78BFA]/40"
            style={{ bottom: `calc(${avgLinePct * 0.68}% + 36px)` }}
            aria-hidden="true"
          />
        )}

        <div className="relative z-10 flex h-48 items-end justify-between gap-2 sm:gap-3">
          {last7Days.map((day, idx) => {
            const val = metric === 'tokens' ? day.tokens : day.messages;
            const heightPct = val > 0 ? Math.max(8, Math.round((val / maxValue) * 100)) : 3;
            const isSelected = focusedDay?.dateKey === day.dateKey;
            const isToday = idx === last7Days.length - 1;
            const isPeak = peakKey === day.dateKey && day.tokens > 0;

            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(day.dateKey)}
                onMouseEnter={() => setSelectedDateKey(day.dateKey)}
                aria-label={`${day.label}: ${formatPersianNumber(day.tokens)} توکن، ${formatPersianNumber(day.messages)} درخواست`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-xl px-1 py-1 transition-colors hover:bg-[#FAF8FE] focus-visible:outline-2 focus-visible:outline-[#6D28D9] dark:hover:bg-[#1F1B30]"
              >
                <span
                  className={`text-[11px] tabular-nums transition-colors ${
                    isSelected
                      ? 'font-bold text-[#5B21B6] dark:text-[#EDE9FE]'
                      : 'text-[#7A7290] dark:text-[#968FAB]'
                  }`}
                >
                  {val > 0 ? formatPersianNumber(val) : '۰'}
                </span>
                <div className="flex h-32 w-full max-w-[46px] items-end rounded-lg bg-[#F4F0FB] p-0.5 dark:bg-[#231E34]">
                  <div
                    className={`w-full rounded-md transition-all duration-200 ${
                      val === 0
                        ? 'bg-[#D6CEE8] dark:bg-[#3A3352]'
                        : isPeak
                          ? 'bg-[#5B21B6] dark:bg-[#8B5CF6]'
                          : isSelected
                            ? 'bg-[#6D28D9] dark:bg-[#A78BFA]'
                            : 'bg-[#7C3AED]/80 group-hover:bg-[#6D28D9] dark:bg-[#7C3AED]/75'
                    }`}
                    style={{
                      height: `${heightPct}%`,
                      opacity: val > 0 ? 1 : 0.45,
                    }}
                  />
                </div>
                <span
                  className={`whitespace-nowrap text-[11px] ${
                    isToday || isSelected
                      ? 'font-bold text-[#1A1626] dark:text-[#F4F2FA]'
                      : 'font-medium text-[#6B6480] dark:text-[#A49CB9]'
                  }`}
                >
                  {isToday ? 'امروز' : day.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Weekly summary strip */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F0ECF7] pt-4 text-[12px] tabular-nums sm:grid-cols-4 dark:border-[#262138]">
        <div>
          <div className="text-[#7B7390] dark:text-[#968FAB]">مجموع ۷ روز</div>
          <div className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(weekly.totalTokens)}
          </div>
        </div>
        <div>
          <div className="text-[#7B7390] dark:text-[#968FAB]">میانگین روزانه</div>
          <div className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(weekly.avgDailyTokens)}
          </div>
        </div>
        <div>
          <div className="text-[#7B7390] dark:text-[#968FAB]">روز اوج مصرف</div>
          <div className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {weekly.peakDay ? weekly.peakDay.label : '—'}
          </div>
        </div>
        <div>
          <div className="text-[#7B7390] dark:text-[#968FAB]">امروز نسبت به میانگین</div>
          <div className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {weekly.avgDailyTokens > 0
              ? `${weekly.todayVsAvgPct >= 0 ? '+' : ''}${formatPersianNumber(weekly.todayVsAvgPct)}٪`
              : '—'}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TokenSplitCard({ breakdown }: { breakdown: TokenBreakdown }) {
  return (
    <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
      <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
        توازن ورودی و خروجی
      </h2>
      <p className="mt-0.5 text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
        بر اساس {formatPersianNumber(breakdown.requestCount)} رکورد ثبت‌شده
      </p>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px] font-medium tabular-nums">
          <span className="text-[#4C1D95] dark:text-[#DDD6FE]">
            ورودی: {formatPersianNumber(breakdown.inputPct)}٪
          </span>
          <span className="text-indigo-700 dark:text-indigo-300">
            خروجی: {formatPersianNumber(breakdown.outputPct)}٪
          </span>
        </div>
        <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[#EFEBF8] dark:bg-[#29233C]">
          {breakdown.totalTokens > 0 ? (
            <>
              <div
                className="h-full bg-[#6D28D9] transition-all duration-300 dark:bg-[#8B5CF6]"
                style={{ width: `${breakdown.inputPct}%` }}
                title={`ورودی: ${formatPersianNumber(breakdown.totalInputTokens)} توکن`}
              />
              <div
                className="h-full bg-indigo-400 transition-all duration-300 dark:bg-indigo-500"
                style={{ width: `${breakdown.outputPct}%` }}
                title={`خروجی: ${formatPersianNumber(breakdown.totalOutputTokens)} توکن`}
              />
            </>
          ) : null}
        </div>
        <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
          <span>{formatPersianNumber(breakdown.totalInputTokens)} توکن</span>
          <span>{formatPersianNumber(breakdown.totalOutputTokens)} توکن</span>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#F0ECF7] pt-4 text-[12.5px] tabular-nums dark:border-[#262138]">
        <div>
          <dt className="text-[11.5px] text-[#7B7390] dark:text-[#968FAB]">میانگین هر درخواست</dt>
          <dd className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(breakdown.avgTokensPerRequest)}
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-[#7B7390] dark:text-[#968FAB]">بیشینه تک‌درخواست</dt>
          <dd className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(breakdown.peakRequestTokens)}
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-[#7B7390] dark:text-[#968FAB]">نرخ موفقیت</dt>
          <dd className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(breakdown.successRatePct)}٪
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-[#7B7390] dark:text-[#968FAB]">واحد سهمیه کل</dt>
          <dd className="mt-0.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {formatPersianNumber(breakdown.totalQuotaUnits)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function HourlyActivityCard({ buckets }: { buckets: HourlyBucket[] }) {
  const maxTokens = Math.max(1, ...buckets.map((b) => b.tokens));
  const totalMessages = buckets.reduce((sum, b) => sum + b.messages, 0);

  return (
    <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
          <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            توزیع زمانی امروز
          </h2>
        </div>
        <span className="text-[11.5px] text-[#7B7390] tabular-nums dark:text-[#968FAB]">
          {formatPersianNumber(totalMessages)} درخواست
        </span>
      </div>

      <div className="space-y-2.5">
        {buckets.map((b) => {
          const widthPct = b.tokens > 0 ? Math.max(6, Math.round((b.tokens / maxTokens) * 100)) : 0;
          return (
            <div key={b.index} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-[12px]">
              <div className="leading-tight">
                <div className="font-medium text-[#2E2742] dark:text-[#E5E1F2]">{b.label}</div>
                <div className="text-[10.5px] text-[#847C99] tabular-nums dark:text-[#928AA8]">
                  {b.rangeLabel}
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFFB] dark:bg-[#241F35]">
                {widthPct > 0 && (
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#6D28D9] to-[#8B5CF6] transition-all duration-300"
                    style={{ width: `${widthPct}%` }}
                  />
                )}
              </div>
              <div className="w-[74px] text-left text-[11.5px] text-[#665F7C] tabular-nums dark:text-[#A49CB9]">
                {b.tokens > 0 ? `${formatPersianNumber(b.tokens)}` : '۰'}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
