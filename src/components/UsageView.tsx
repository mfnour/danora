import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  ListFilter,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ModelTierId,
  ServerUsageSummary,
  UsageLogEntry,
  UsageSettings,
} from '../types';
import {
  AI_MODELS,
  DEFAULT_ADMIN_REQUEST_LIMIT,
  DEFAULT_ADMIN_TOKEN_LIMIT,
} from '../data/defaults';
import { computeUsageStats, formatPersianNumber } from '../utils/articleLogic';
import {
  computeHourlyDistribution,
  computeModelEfficiencyRows,
  computeQuotaProjection,
  computeResetCountdown,
  computeTokenBreakdown,
  computeWeeklyAnalytics,
  filterAndSortUsageLogs,
  formatUsageCsv,
  type UsageDateRangeFilter,
  type UsageSortKey,
  type UsageStatusFilter,
} from '../utils/usageAnalytics';
import { PowerMeter } from './ModelClassificationTable';
import {
  HourlyActivityCard,
  QuotaRingCard,
  TokenSplitCard,
  WeeklyTrendChart,
} from './UsageCharts';

type UsageTabId = 'overview' | 'models' | 'logs' | 'policy';

const LIMIT_PRESETS = [
  { label: 'اقتصادی', tokens: 15000, messages: 30 },
  { label: 'پژوهشی', tokens: 60000, messages: 100 },
  { label: 'فشرده', tokens: 150000, messages: 250 },
  { label: 'سقف مدیر', tokens: 0, messages: 0 },
];

const STATUS_META: Record<
  'completed' | 'reserved' | 'aborted' | 'error',
  { label: string; textClass: string; icon: typeof CheckCircle2 }
> = {
  completed: {
    label: 'تکمیل',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  reserved: {
    label: 'رزروشده',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    icon: Clock,
  },
  aborted: {
    label: 'قطع‌شده',
    textClass: 'text-amber-700 dark:text-amber-300',
    icon: AlertTriangle,
  },
  error: {
    label: 'خطا',
    textClass: 'text-rose-700 dark:text-rose-300',
    icon: XCircle,
  },
};

interface UsageViewProps {
  usageLogs: UsageLogEntry[];
  usageSettings: UsageSettings;
  serverUsage?: ServerUsageSummary | null;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onUpdateSettings: (settings: UsageSettings) => void;
  onClearLogs: () => void;
}

export function UsageView({
  usageLogs,
  usageSettings,
  serverUsage,
  isRefreshing = false,
  onRefresh,
  onUpdateSettings,
  onClearLogs,
}: UsageViewProps) {
  const [activeTab, setActiveTab] = useState<UsageTabId>('overview');
  const [editingLimits, setEditingLimits] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [tokenLimitInput, setTokenLimitInput] = useState(
    String(usageSettings.dailyTokenLimit),
  );
  const [msgLimitInput, setMsgLimitInput] = useState(
    String(usageSettings.dailyMessageLimit),
  );
  const [showAllModels, setShowAllModels] = useState(true);
  const [modelSort, setModelSort] = useState<'tokens' | 'quota' | 'messages' | 'power'>('tokens');

  // Logs filter state
  const [logSearch, setLogSearch] = useState('');
  const [logStatus, setLogStatus] = useState<UsageStatusFilter>('all');
  const [logModel, setLogModel] = useState<'all' | ModelTierId>('all');
  const [logDateRange, setLogDateRange] = useState<UsageDateRangeFilter>('all');
  const [logSort, setLogSort] = useState<UsageSortKey>('newest');
  const [visibleLogsCount, setVisibleLogsCount] = useState(25);

  const localStats = useMemo(() => computeUsageStats(usageLogs), [usageLogs]);

  const adminTokenLimit = serverUsage?.adminTokenLimit ?? DEFAULT_ADMIN_TOKEN_LIMIT;
  const adminRequestLimit = serverUsage?.adminRequestLimit ?? DEFAULT_ADMIN_REQUEST_LIMIT;

  const isPersonalTokenLimit = usageSettings.dailyTokenLimit > 0;
  const isPersonalMsgLimit = usageSettings.dailyMessageLimit > 0;

  const effectiveTokenLimit = isPersonalTokenLimit
    ? usageSettings.dailyTokenLimit
    : adminTokenLimit;
  const effectiveMsgLimit = isPersonalMsgLimit
    ? usageSettings.dailyMessageLimit
    : adminRequestLimit;

  const todayTokens = serverUsage ? serverUsage.todayTokens : localStats.todayTokens;
  const todayMessages = serverUsage ? serverUsage.todayRequests : localStats.todayMessages;

  const last7Days = serverUsage?.last7Days ?? localStats.last7Days;

  const displayLogs = useMemo(
    () => (serverUsage?.logs && serverUsage.logs.length > 0 ? serverUsage.logs : usageLogs),
    [serverUsage, usageLogs],
  );

  const resetInfo = useMemo(
    () => computeResetCountdown(serverUsage?.resetUtc),
    [serverUsage?.resetUtc],
  );

  const projection = useMemo(
    () =>
      computeQuotaProjection({
        todayTokens,
        todayRequests: todayMessages,
        tokenLimit: effectiveTokenLimit,
        requestLimit: effectiveMsgLimit,
        resetUtcIso: serverUsage?.resetUtc,
      }),
    [todayTokens, todayMessages, effectiveTokenLimit, effectiveMsgLimit, serverUsage?.resetUtc],
  );

  const breakdown = useMemo(() => computeTokenBreakdown(displayLogs), [displayLogs]);
  const weekly = useMemo(() => computeWeeklyAnalytics(last7Days), [last7Days]);
  const hourlyBuckets = useMemo(() => computeHourlyDistribution(displayLogs), [displayLogs]);

  const byModelTokensMap = useMemo(() => {
    const out: Record<string, { tokens: number; messages: number }> = {};
    for (const m of AI_MODELS) {
      const serverEntry = serverUsage?.byModel?.[m.id];
      const localEntry = localStats.byModel[m.id as keyof typeof localStats.byModel];
      out[m.id] = {
        tokens: serverEntry?.tokens ?? localEntry?.tokens ?? 0,
        messages: serverEntry?.messages ?? localEntry?.messages ?? 0,
      };
    }
    return out;
  }, [serverUsage, localStats]);

  const modelRows = useMemo(() => {
    const base = computeModelEfficiencyRows({
      models: AI_MODELS,
      byModelTokensMap,
      logs: displayLogs,
    });
    const filtered = showAllModels
      ? base
      : base.filter((row) => row.tokens > 0 || row.messages > 0);
    const list = filtered.length > 0 ? filtered : base;

    return [...list].sort((a, b) => {
      if (modelSort === 'quota') return b.weightedQuotaUnits - a.weightedQuotaUnits;
      if (modelSort === 'messages') return b.messages - a.messages;
      if (modelSort === 'power') return b.model.powerRank - a.model.powerRank;
      return b.tokens - a.tokens;
    });
  }, [byModelTokensMap, displayLogs, showAllModels, modelSort]);

  const activeModelsCount = useMemo(
    () =>
      AI_MODELS.filter((m) => (byModelTokensMap[m.id]?.tokens || 0) > 0).length,
    [byModelTokensMap],
  );

  const filteredLogs = useMemo(
    () =>
      filterAndSortUsageLogs(displayLogs, {
        searchQuery: logSearch,
        status: logStatus,
        modelId: logModel,
        dateRange: logDateRange,
        sortBy: logSort,
        models: AI_MODELS,
      }),
    [displayLogs, logSearch, logStatus, logModel, logDateRange, logSort],
  );

  const hasLogFilters =
    logSearch.trim() !== '' ||
    logStatus !== 'all' ||
    logModel !== 'all' ||
    logDateRange !== 'all';

  const resetLogFilters = () => {
    setLogSearch('');
    setLogStatus('all');
    setLogModel('all');
    setLogDateRange('all');
    setLogSort('newest');
    setVisibleLogsCount(25);
  };

  const openLimitsEditor = () => {
    setTokenLimitInput(String(usageSettings.dailyTokenLimit));
    setMsgLimitInput(String(usageSettings.dailyMessageLimit));
    setEditingLimits((v) => !v);
  };

  const saveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      dailyTokenLimit: Math.max(0, Math.round(Number(tokenLimitInput) || 0)),
      dailyMessageLimit: Math.max(0, Math.round(Number(msgLimitInput) || 0)),
    });
    setEditingLimits(false);
  };

  const handleExportCsv = () => {
    const targetLogs = filteredLogs.length > 0 ? filteredLogs : displayLogs;
    if (targetLogs.length === 0) return;
    const csv = formatUsageCsv(targetLogs, AI_MODELS);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chat-article-usage-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: UsageTabId; label: string; icon: typeof BarChart3; count?: number }> = [
    { id: 'overview', label: 'نمای کلی و روندها', icon: BarChart3 },
    { id: 'models', label: 'تفکیک مدل‌ها', icon: Cpu, count: activeModelsCount },
    { id: 'logs', label: 'سابقه درخواست‌ها', icon: ListFilter, count: displayLogs.length },
    { id: 'policy', label: 'تنظیمات و شفافیت سهمیه', icon: ShieldCheck },
  ];

  const showHealthAlert = projection.overallHealth !== 'normal';

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-4 rounded-2xl border border-[#E5E0F0] bg-white p-4 text-sm dark:bg-[#171422]">
        <b>بودجه پردازش هوش مصنوعی (۳۰ روز اخیر)</b>
        {serverUsage?.aiBudget?.configured ? <div className="mt-2 flex flex-wrap gap-4">
          <span>سقف: {formatPersianNumber(serverUsage.aiBudget.budgetToman ?? 0)} تومان</span>
          <span>مصرف یا رزرو: {formatPersianNumber(serverUsage.aiBudget.spentOrReservedToman ?? 0)} تومان</span>
          <span>باقی‌مانده: {formatPersianNumber(serverUsage.aiBudget.remainingToman ?? 0)} تومان</span>
          <span className="text-xs text-[#736B88]">درخواست‌های بدون گزارش معتبر: {formatPersianNumber(serverUsage.aiBudget.unreportedCount ?? 0)}</span>
        </div> : <p className="mt-2 text-amber-700">بودجه هوش مصنوعی تنظیم نشده است یا دفتر مصرف در دسترس نیست.</p>}
        <p className="mt-2 text-xs text-[#736B88]">سقف مالی علاوه بر سهمیه توکن اعمال می‌شود. مبالغ شامل ۱۰٪ مالیات‌اند. مبلغ رزرو شده در صورت دریافت گزارش مصرف تسویه می‌شود؛ این رقم موجودی نقدی کاربر نیست.</p>
      </div>
      {/* Editorial Violet Hero Header */}
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C0F3B] via-[#150A2F] to-[#0B051A] p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-12 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1 text-[12px] font-semibold text-violet-200">
              <Activity className="h-3.5 w-3.5 text-violet-300" />
              <span>پایش دقیق توکن، درخواست و سهمیه</span>
            </div>
            <h1 className="text-[22px] font-bold tracking-tight text-white sm:text-[28px]">
              مرکز پایش و تحلیل مصرف روزانه
            </h1>
            <p className="max-w-[660px] text-[13.5px] leading-relaxed text-violet-100/80">
              مصرف لحظه‌ای توکن‌ها، آهنگ مصرف نسبت به زمان باقی‌مانده تا بازنشانی ۰۰:۰۰ UTC، بهره‌وری مدل‌ها و گزارش قابل فیلتر درخواست‌ها در یک نمای یکپارچه.
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>به‌روزرسانی مصرف</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={displayLogs.length === 0}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>خروجی CSV</span>
            </button>
            <button
              type="button"
              onClick={openLimitsEditor}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#7C3AED] px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6D28D9] ${
                usageLogs.length > 0 ? '' : 'col-span-2 sm:col-span-1'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>تنظیم سقف روزانه</span>
            </button>
            {usageLogs.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-300/30 bg-rose-500/15 px-3.5 py-2 text-[12.5px] font-medium text-rose-100 transition-colors hover:bg-rose-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>پاک‌سازی محلی</span>
              </button>
            )}
          </div>
        </div>

        {/* Live 4-KPI Strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3.5">
            <div className="text-[11.5px] text-violet-200/80">توکن مصرف‌شده امروز</div>
            <div className="mt-1 text-[20px] font-bold text-white tabular-nums">
              {formatPersianNumber(todayTokens)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-violet-200/70 tabular-nums">
              {formatPersianNumber(projection.tokenPct)}٪ از سقف {formatPersianNumber(effectiveTokenLimit)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3.5">
            <div className="text-[11.5px] text-violet-200/80">درخواست‌های امروز</div>
            <div className="mt-1 text-[20px] font-bold text-white tabular-nums">
              {formatPersianNumber(todayMessages)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-violet-200/70 tabular-nums">
              {formatPersianNumber(projection.requestPct)}٪ از سقف {formatPersianNumber(effectiveMsgLimit)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3.5">
            <div className="text-[11.5px] text-violet-200/80">زمان تا بازنشانی UTC</div>
            <div className="mt-1 text-[15px] leading-snug font-bold text-white tabular-nums sm:text-[18.5px]">
              {resetInfo.formatted}
            </div>
            <div className="mt-0.5 text-[11.5px] text-violet-200/70 tabular-nums">
              {formatPersianNumber(resetInfo.elapsedDayPct)}٪ از روز سپری شده
            </div>
          </div>
          <div className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3.5">
            <div className="text-[11.5px] text-violet-200/80">میانگین هر درخواست</div>
            <div className="mt-1 text-[20px] font-bold text-white tabular-nums">
              {formatPersianNumber(breakdown.avgTokensPerRequest)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-violet-200/70 tabular-nums">
              {formatPersianNumber(breakdown.totalQuotaUnits)} واحد سهمیه کل
            </div>
          </div>
        </div>
      </section>

      {/* Quota Health Banner when elevated/critical/exceeded */}
      {showHealthAlert && (
        <div
          role="status"
          className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[13px] ${
            projection.overallHealth === 'exceeded'
              ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'
              : projection.overallHealth === 'critical'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
                : 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="tabular-nums">
              {projection.overallHealth === 'exceeded'
                ? 'سقف روزانه شما تکمیل شده است. سهمیه در ساعت ۰۰:۰۰ UTC به‌صورت خودکار بازنشانی می‌شود.'
                : projection.overallHealth === 'critical'
                  ? `بیش از ۸۵٪ سهمیه روزانه مصرف شده است. باقی‌مانده: ${formatPersianNumber(projection.remainingTokens)} توکن و ${formatPersianNumber(projection.remainingRequests)} درخواست.`
                  : `روند مصرف امروز بالاتر از سطح عادی است. برآورد پایان روز: حدود ${formatPersianNumber(projection.projectedDayTokens)} توکن.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditingLimits(true)}
            className="whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold underline underline-offset-4 hover:opacity-80"
          >
            مدیریت سقف
          </button>
        </div>
      )}

      {/* Collapsible Personal Limits Editor */}
      {editingLimits && (
        <form
          onSubmit={saveLimits}
          className="mb-6 rounded-2xl border border-[#DFD8EE] bg-white p-5 shadow-xs dark:border-[#322B4A] dark:bg-[#171422]"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                تنظیم سقف مصرف شخصی
              </h2>
              <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                عدد صفر، سقف تعیین‌شده توسط مدیر سیستم ({formatPersianNumber(adminTokenLimit)} توکن و{' '}
                {formatPersianNumber(adminRequestLimit)} درخواست) را اعمال می‌کند.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingLimits(false)}
              aria-label="بستن فرم تنظیم سقف"
              className="rounded-lg p-1.5 text-[#736B88] hover:bg-[#F3EFFB] hover:text-[#1A1626] dark:hover:bg-[#241E36] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">الگوهای سریع:</span>
            {LIMIT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setTokenLimitInput(String(preset.tokens));
                  setMsgLimitInput(String(preset.messages));
                }}
                className="whitespace-nowrap rounded-lg border border-[#E2DCEB] bg-[#FAF8FE] px-3 py-1.5 text-[12px] font-medium text-[#3B3354] transition-colors hover:border-[#6D28D9] hover:text-[#5B21B6] dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#DCD6EE] dark:hover:border-[#8B5CF6]"
              >
                {preset.label}
                {preset.tokens > 0 ? ` (${formatPersianNumber(preset.tokens)})` : ''}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="usage-token-limit"
                className="mb-1.5 block text-[12px] font-semibold text-[#4A435F] dark:text-[#C4BDD6]"
              >
                سقف توکن روزانه
              </label>
              <input
                id="usage-token-limit"
                type="number"
                min={0}
                step={500}
                value={tokenLimitInput}
                onChange={(e) => setTokenLimitInput(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3.5 py-2.5 text-[13.5px] text-[#1A1626] tabular-nums focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322B4A] dark:bg-[#120F1C] dark:text-[#F4F2FA]"
              />
            </div>
            <div>
              <label
                htmlFor="usage-msg-limit"
                className="mb-1.5 block text-[12px] font-semibold text-[#4A435F] dark:text-[#C4BDD6]"
              >
                سقف درخواست روزانه
              </label>
              <input
                id="usage-msg-limit"
                type="number"
                min={0}
                step={5}
                value={msgLimitInput}
                onChange={(e) => setMsgLimitInput(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3.5 py-2.5 text-[13.5px] text-[#1A1626] tabular-nums focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322B4A] dark:bg-[#120F1C] dark:text-[#F4F2FA]"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="min-h-[42px] flex-1 rounded-xl bg-[#6D28D9] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#5B21B6]"
              >
                ذخیره تغییرات
              </button>
              <button
                type="button"
                onClick={() => setEditingLimits(false)}
                className="min-h-[42px] rounded-xl border border-[#E2DCEB] px-4 py-2 text-[13px] font-medium text-[#5C5570] hover:bg-[#FAF8FE] dark:border-[#322B4A] dark:text-[#B4ADC8] dark:hover:bg-[#1E1A2D]"
              >
                انصراف
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Dual Circular Quota Gauges */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <QuotaRingCard
          title="سهمیه توکن روزانه"
          unitLabel="توکن"
          used={todayTokens}
          limit={effectiveTokenLimit}
          remaining={projection.remainingTokens}
          pct={projection.tokenPct}
          health={projection.tokenHealth}
          rateLabel={`آهنگ مصرف: ${formatPersianNumber(projection.tokensPerHour)} توکن/ساعت`}
          projectionLabel={`برآورد پایان روز: ${formatPersianNumber(projection.projectedDayTokens)} توکن`}
          footerNote={
            isPersonalTokenLimit
              ? `سقف شخصی فعال است (سقف مدیر: ${formatPersianNumber(adminTokenLimit)} توکن)`
              : `منطبق با سقف مدیر سیستم (${formatPersianNumber(adminTokenLimit)} توکن)`
          }
        />
        <QuotaRingCard
          title="سهمیه درخواست‌های روزانه"
          unitLabel="درخواست"
          used={todayMessages}
          limit={effectiveMsgLimit}
          remaining={projection.remainingRequests}
          pct={projection.requestPct}
          health={projection.requestHealth}
          rateLabel={`آهنگ ارسال: ${formatPersianNumber(projection.requestsPerHour)} درخواست/ساعت`}
          projectionLabel={`برآورد پایان روز: ${formatPersianNumber(projection.projectedDayRequests)} درخواست`}
          footerNote={
            isPersonalMsgLimit
              ? `سقف شخصی فعال است (سقف مدیر: ${formatPersianNumber(adminRequestLimit)} درخواست)`
              : `نرخ موفقیت ثبت‌شده: ${formatPersianNumber(breakdown.successRatePct)}٪ · شامل درخواست‌های رزرو و قطع‌شده`
          }
        />
      </div>

      {/* Interactive 4-Tab Bar */}
      <div
        role="tablist"
        aria-label="بخش‌های گزارش مصرف روزانه"
        className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E5E0F0] bg-white p-1.5 dark:border-[#2C273F] dark:bg-[#171422]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
                isActive
                  ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                  : 'text-[#5D5672] hover:bg-[#F5F2FB] hover:text-[#1A1626] dark:text-[#ACA4C2] dark:hover:bg-[#221D33] dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`text-[11px] tabular-nums ${
                    isActive ? 'text-violet-100' : 'text-[#847C99] dark:text-[#8E86A4]'
                  }`}
                >
                  ({formatPersianNumber(tab.count)})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Trends */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <WeeklyTrendChart last7Days={last7Days} weekly={weekly} />
          </div>
          <div className="flex flex-col gap-4 lg:col-span-4">
            <TokenSplitCard breakdown={breakdown} />
            <HourlyActivityCard buckets={hourlyBuckets} />
          </div>
        </div>
      )}

      {/* TAB 2: Model Efficiency Breakdown */}
      {activeTab === 'models' && (
        <section className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF7] px-5 py-4 dark:border-[#262236]">
            <div>
              <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                بهره‌وری و سهم مصرف مدل‌ها
              </h2>
              <p className="mt-0.5 text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                {formatPersianNumber(activeModelsCount)} مدل فعال از مجموع{' '}
                {formatPersianNumber(AI_MODELS.length)} مدل در دسترس
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="usage-model-sort" className="sr-only">
                مرتب‌سازی مدل‌ها
              </label>
              <select
                id="usage-model-sort"
                value={modelSort}
                onChange={(e) =>
                  setModelSort(e.target.value as 'tokens' | 'quota' | 'messages' | 'power')
                }
                className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12px] font-medium text-[#2E2742] focus:border-[#6D28D9] focus:outline-none dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#E5E1F2]"
              >
                <option value="tokens">مرتب‌سازی: بیشترین توکن</option>
                <option value="quota">مرتب‌سازی: بیشترین سهمیه</option>
                <option value="messages">مرتب‌سازی: بیشترین درخواست</option>
                <option value="power">مرتب‌سازی: سطح قدرت</option>
              </select>
              <button
                type="button"
                onClick={() => setShowAllModels((v) => !v)}
                className="whitespace-nowrap rounded-xl border border-[#DFD9ED] bg-white px-3 py-2 text-[12px] font-semibold text-[#5B21B6] transition-colors hover:bg-[#F5F2FB] dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#C4B5FD]"
              >
                {showAllModels ? 'فقط مدل‌های فعال' : `نمایش همه (${formatPersianNumber(AI_MODELS.length)})`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-[13px]">
              <thead className="border-b border-[#EFEBF7] bg-[#FAF8FE] text-[12px] text-[#6B6480] dark:border-[#262236] dark:bg-[#1D192B] dark:text-[#A49CB9]">
                <tr>
                  <th className="px-5 py-3 font-semibold">مدل و سطح هوش</th>
                  <th className="px-4 py-3 font-semibold">قدرت</th>
                  <th className="px-4 py-3 font-semibold">ضریب سهمیه</th>
                  <th className="px-4 py-3 font-semibold">توکن و سهم</th>
                  <th className="px-4 py-3 font-semibold">درخواست</th>
                  <th className="px-4 py-3 font-semibold">میانگین/پیام</th>
                  <th className="px-5 py-3 font-semibold">واحد سهمیه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EDF8] tabular-nums dark:divide-[#242034]">
                {modelRows.map((row) => (
                  <tr
                    key={row.model.id}
                    className="transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E]"
                  >
                    <td className="px-5 py-3.5">
                      <div
                        dir="auto"
                        className="inline-block font-mono text-[12.5px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]"
                      >
                        {row.model.name}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#7D7592] dark:text-[#968FAB]">
                        {row.model.intelligenceLevel}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <PowerMeter tier={row.model.powerTier} rank={row.model.powerRank} compact />
                    </td>
                    <td className="px-4 py-3.5 text-[#554E6A] dark:text-[#C2BBD6]">
                      ×{formatPersianNumber(row.model.quotaMultiplier)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-3 text-[12.5px]">
                        <span className="font-semibold text-[#1A1626] dark:text-[#ECE9F6]">
                          {formatPersianNumber(row.tokens)}
                        </span>
                        <span className="text-[11.5px] text-[#7D7592] dark:text-[#968FAB]">
                          {formatPersianNumber(row.sharePct)}٪
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-[#EFEBF8] dark:bg-[#2A243D]">
                        <div
                          className="h-full rounded-full bg-[#6D28D9] dark:bg-[#8B5CF6]"
                          style={{ width: `${row.sharePct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#554E6A] dark:text-[#C2BBD6]">
                      {formatPersianNumber(row.messages)}
                    </td>
                    <td className="px-4 py-3.5 text-[#554E6A] dark:text-[#C2BBD6]">
                      {formatPersianNumber(row.avgTokensPerRequest)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#4C1D95] dark:text-[#DDD6FE]">
                      {formatPersianNumber(row.weightedQuotaUnits)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Request Logs Ledger */}
      {activeTab === 'logs' && (
        <section className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="space-y-3 border-b border-[#EFEBF7] px-5 py-4 dark:border-[#262236]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                سابقه و ریزتراکنش درخواست‌ها
              </h2>
              <span className="text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                نمایش {formatPersianNumber(Math.min(visibleLogsCount, filteredLogs.length))} از{' '}
                {formatPersianNumber(filteredLogs.length)} رکورد
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="relative w-full">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847C99]" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => {
                    setLogSearch(e.target.value);
                    setVisibleLogsCount(25);
                  }}
                  placeholder="جست‌وجو در عنوان گفت‌وگو یا نام مدل..."
                  aria-label="جست‌وجو در سابقه مصرف"
                  className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] py-2 pr-9 pl-8 text-[12.5px] text-[#1A1626] placeholder:text-[#8E87A3] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322B4A] dark:bg-[#120F1C] dark:text-[#F4F2FA]"
                />
                {logSearch && (
                  <button
                    type="button"
                    onClick={() => setLogSearch('')}
                    aria-label="پاک کردن جست‌وجو"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#847C99] hover:text-[#1A1626] dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="فیلتر وضعیت درخواست"
                  value={logStatus}
                  onChange={(e) => {
                    setLogStatus(e.target.value as UsageStatusFilter);
                    setVisibleLogsCount(25);
                  }}
                  className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12px] font-medium text-[#2E2742] focus:border-[#6D28D9] focus:outline-none dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#E5E1F2]"
                >
                  <option value="all">وضعیت: همه</option>
                  <option value="completed">تکمیل</option>
                  <option value="reserved">رزروشده</option>
                  <option value="aborted">قطع‌شده</option>
                  <option value="error">خطا</option>
                </select>

                <select
                  aria-label="فیلتر مدل"
                  value={logModel}
                  onChange={(e) => {
                    setLogModel(e.target.value as 'all' | ModelTierId);
                    setVisibleLogsCount(25);
                  }}
                  className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12px] font-medium text-[#2E2742] focus:border-[#6D28D9] focus:outline-none dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#E5E1F2]"
                >
                  <option value="all">مدل: همه</option>
                  {AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="فیلتر بازه زمانی"
                  value={logDateRange}
                  onChange={(e) => {
                    setLogDateRange(e.target.value as UsageDateRangeFilter);
                    setVisibleLogsCount(25);
                  }}
                  className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12px] font-medium text-[#2E2742] focus:border-[#6D28D9] focus:outline-none dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#E5E1F2]"
                >
                  <option value="all">بازه: همه</option>
                  <option value="today">فقط امروز</option>
                  <option value="7d">۷ روز اخیر</option>
                </select>

                <select
                  aria-label="مرتب‌سازی سابقه مصرف"
                  value={logSort}
                  onChange={(e) => setLogSort(e.target.value as UsageSortKey)}
                  className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12px] font-medium text-[#2E2742] focus:border-[#6D28D9] focus:outline-none dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#E5E1F2]"
                >
                  <option value="newest">جدیدترین</option>
                  <option value="oldest">قدیمی‌ترین</option>
                  <option value="tokens_desc">بیشترین توکن</option>
                  <option value="quota_desc">بیشترین سهمیه</option>
                </select>

                {hasLogFilters && (
                  <button
                    type="button"
                    onClick={resetLogFilters}
                    className="whitespace-nowrap rounded-xl px-3 py-2 text-[12px] font-semibold text-[#6D28D9] hover:bg-[#F3EFFB] dark:text-[#C4B5FD] dark:hover:bg-[#241E36]"
                  >
                    حذف فیلترها
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[14px] font-semibold text-[#2E2742] dark:text-[#E5E1F2]">
                {displayLogs.length === 0
                  ? 'هنوز رکورد مصرفی ثبت نشده است.'
                  : 'هیچ رکوردی با فیلترهای انتخاب‌شده مطابقت ندارد.'}
              </p>
              <p className="mt-1 text-[12.5px] text-[#7D7592] dark:text-[#968FAB]">
                {displayLogs.length === 0
                  ? 'پس از ارسال نخستین پیام یا تحلیل در محیط پژوهش، جزئیات توکن و زمان آن در این جدول ثبت می‌شود.'
                  : 'می‌توانید فیلترها را پاک کنید تا همه رکوردها دوباره نمایش داده شوند.'}
              </p>
              {hasLogFilters && (
                <button
                  type="button"
                  onClick={resetLogFilters}
                  className="mt-4 rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  نمایش همه رکوردها
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-right text-[12.5px]">
                  <thead className="border-b border-[#EFEBF7] bg-[#FAF8FE] text-[12px] text-[#6B6480] dark:border-[#262236] dark:bg-[#1D192B] dark:text-[#A49CB9]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">عنوان گفت‌وگو</th>
                      <th className="px-4 py-3 font-semibold">مدل</th>
                      <th className="px-4 py-3 font-semibold">ورودی / خروجی</th>
                      <th className="px-4 py-3 font-semibold">جمع توکن</th>
                      <th className="px-4 py-3 font-semibold">واحد سهمیه</th>
                      <th className="px-4 py-3 font-semibold">مصرف تومانی (با مالیات)</th>
                      <th className="px-4 py-3 font-semibold">وضعیت</th>
                      <th className="px-5 py-3 font-semibold">زمان</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EDF8] tabular-nums dark:divide-[#242034]">
                    {filteredLogs.slice(0, visibleLogsCount).map((log) => {
                      const modelName =
                        AI_MODELS.find((m) => m.id === log.modelId)?.name || log.modelId;
                      const dt = new Date(log.timestamp);
                      const dateStr = Number.isNaN(dt.getTime())
                        ? '—'
                        : `${dt.toLocaleDateString('fa-IR')} · ${dt.toLocaleTimeString('fa-IR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`;
                      const inp = Math.max(0, log.inputTokens || 0);
                      const out = Math.max(0, log.outputTokens || 0);
                      const sum = inp + out;
                      const inpPct = sum > 0 ? Math.round((inp / sum) * 100) : 0;
                      const statusKey = log.status || 'completed';
                      const statusMeta = STATUS_META[statusKey] || STATUS_META.completed;
                      const StatusIcon = statusMeta.icon;

                      return (
                        <tr
                          key={log.id}
                          className="transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E]"
                        >
                          <td className="max-w-[260px] truncate px-5 py-3 font-medium text-[#221D32] dark:text-[#ECEAF5]">
                            {log.chatTitle || 'گفت‌وگوی بدون عنوان'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span dir="auto" className="font-mono text-[12px] text-[#554E6A] dark:text-[#C2BBD6]">
                              {modelName}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 text-[11.5px] text-[#665F7C] dark:text-[#B4ADC8]">
                              <span>{formatPersianNumber(inp)}</span>
                              <span aria-hidden="true" className="text-[#C7BFE0] dark:text-[#3A3352]">
                                /
                              </span>
                              <span>{formatPersianNumber(out)}</span>
                            </div>
                            <div className="mt-1 flex h-1.5 w-24 overflow-hidden rounded-full bg-[#EFEBF8] dark:bg-[#2A243D]">
                              <div
                                className="h-full bg-[#6D28D9] dark:bg-[#8B5CF6]"
                                style={{ width: `${inpPct}%` }}
                              />
                              <div
                                className="h-full bg-indigo-400 dark:bg-indigo-500"
                                style={{ width: `${100 - inpPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                            {formatPersianNumber(sum)}
                          </td>
                          <td className="px-4 py-3 text-[#554E6A] dark:text-[#C2BBD6]">
                            {formatPersianNumber(log.quotaUnits || 0)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {log.customerCostToman != null ? <><b>{formatPersianNumber(log.customerCostToman)} تومان</b><small className="block">مالیات: {formatPersianNumber(log.customerTaxToman ?? 0)} تومان</small><small className="block">{log.accounting === 'reported' ? 'مصرف گزارش‌شده' : 'رزرو / بدون گزارش قطعی'}</small></> : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 text-[12px] font-medium ${statusMeta.textClass}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-[12px] text-[#7D7592] dark:text-[#968FAB]">
                            {dateStr}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredLogs.length > visibleLogsCount && (
                <div className="border-t border-[#EFEBF7] px-5 py-3 text-center dark:border-[#262236]">
                  <button
                    type="button"
                    onClick={() => setVisibleLogsCount((c) => c + 25)}
                    className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-4 py-2 text-[12.5px] font-semibold text-[#5B21B6] hover:bg-[#F1ECFA] dark:border-[#322B4A] dark:bg-[#1E1A2D] dark:text-[#C4B5FD]"
                  >
                    نمایش موارد بیشتر ({formatPersianNumber(filteredLogs.length - visibleLogsCount)} رکورد دیگر)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 4: Quota Settings & Policy Transparency */}
      {activeTab === 'policy' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 lg:col-span-7 dark:border-[#2C273F] dark:bg-[#171422]">
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              مقایسه سقف‌های فعال حساب
            </h2>
            <p className="mt-1 text-[12.5px] leading-6 text-[#6B6480] dark:text-[#9D95B4]">
              سقف شخصی فقط زمانی جایگزین سقف مدیر می‌شود که مقدار آن بزرگ‌تر از صفر تنظیم شده باشد.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-right text-[13px]">
                <thead className="border-b border-[#EFEBF7] text-[12px] text-[#6B6480] dark:border-[#262236] dark:text-[#A49CB9]">
                  <tr>
                    <th className="py-2.5 pl-4 font-semibold">شاخص</th>
                    <th className="px-4 py-2.5 font-semibold">سقف مدیر</th>
                    <th className="px-4 py-2.5 font-semibold">سقف شخصی</th>
                    <th className="py-2.5 pr-4 font-semibold">سقف مؤثر فعلی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDF8] tabular-nums dark:divide-[#242034]">
                  <tr>
                    <td className="py-3 pl-4 font-medium text-[#221D32] dark:text-[#ECEAF5]">
                      توکن روزانه
                    </td>
                    <td className="px-4 py-3 text-[#665F7C] dark:text-[#B4ADC8]">
                      {formatPersianNumber(adminTokenLimit)}
                    </td>
                    <td className="px-4 py-3 text-[#665F7C] dark:text-[#B4ADC8]">
                      {isPersonalTokenLimit
                        ? formatPersianNumber(usageSettings.dailyTokenLimit)
                        : 'پیش‌فرض (۰)'}
                    </td>
                    <td className="py-3 pr-4 font-bold text-[#5B21B6] dark:text-[#DDD6FE]">
                      {formatPersianNumber(effectiveTokenLimit)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pl-4 font-medium text-[#221D32] dark:text-[#ECEAF5]">
                      درخواست روزانه
                    </td>
                    <td className="px-4 py-3 text-[#665F7C] dark:text-[#B4ADC8]">
                      {formatPersianNumber(adminRequestLimit)}
                    </td>
                    <td className="px-4 py-3 text-[#665F7C] dark:text-[#B4ADC8]">
                      {isPersonalMsgLimit
                        ? formatPersianNumber(usageSettings.dailyMessageLimit)
                        : 'پیش‌فرض (۰)'}
                    </td>
                    <td className="py-3 pr-4 font-bold text-[#5B21B6] dark:text-[#DDD6FE]">
                      {formatPersianNumber(effectiveMsgLimit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openLimitsEditor}
                className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
              >
                ویرایش سقف شخصی
              </button>
              {(isPersonalTokenLimit || isPersonalMsgLimit) && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ dailyTokenLimit: 0, dailyMessageLimit: 0 })}
                  className="rounded-xl border border-[#DFD9ED] px-4 py-2 text-[12.5px] font-medium text-[#554E6A] hover:bg-[#FAF8FE] dark:border-[#322B4A] dark:text-[#C2BBD6] dark:hover:bg-[#1E1A2D]"
                >
                  بازگشت به سقف مدیر
                </button>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 lg:col-span-5 dark:border-[#2C273F] dark:bg-[#171422]">
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              ضوابط محاسبه و بازنشانی
            </h2>
            <ul className="mt-3 space-y-3 text-[12.5px] leading-6 text-[#5D5672] dark:text-[#B4ADC8]">
              <li>
                <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                  زمان بازنشانی:
                </span>{' '}
                سهمیه روزانه هر شب رأس ساعت ۰۰:۰۰ به وقت جهانی UTC بازنشانی می‌شود ({resetInfo.formatted} باقی‌مانده).
              </li>
              <li>
                <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                  محاسبه رزرو:
                </span>{' '}
                مصرف نمایش‌داده‌شده شامل رزرو درخواست‌های در حال اجرا یا قطع‌شده نیز هست تا توازن سرور حفظ شود.
              </li>
              <li>
                <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                  گزارش سرور در برابر محلی:
                </span>{' '}
                پاک‌کردن گفت‌وگوها یا پاک‌سازی محلی، دفتر کل مصرف سرور را تغییر نمی‌دهد.
              </li>
              <li>
                <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                  واحد سهمیه:
                </span>{' '}
                مدل‌های سنگین‌تر با ضریب سهمیه بالاتر (بر اساس سطح قدرت) در گزارش‌ها وزن‌دهی می‌شوند.
              </li>
            </ul>
          </section>
        </div>
      )}

      {/* Clear Local Logs Confirmation Dialog */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0A1F]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-usage-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setConfirmClearOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E0F0] bg-white p-6 shadow-2xl dark:border-[#322B4A] dark:bg-[#191526]">
            <h2
              id="clear-usage-title"
              className="text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]"
            >
              پاک‌سازی گزارش مصرف محلی
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#665F7C] dark:text-[#A8A1BC]">
              با تأیید این عملیات، تنها رکوردهای ذخیره‌شده در مرورگر شما پاک می‌شوند. سهمیه و گزارش سمت سرور بدون تغییر باقی می‌ماند.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-[#DFD9ED] px-4 py-2 text-[12.5px] font-medium text-[#554E6A] hover:bg-[#FAF8FE] dark:border-[#322B4A] dark:text-[#C2BBD6] dark:hover:bg-[#221D33]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearLogs();
                  setConfirmClearOpen(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-rose-700"
              >
                تأیید و پاک‌سازی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
