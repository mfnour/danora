import type { AIModelConfig, ModelTierId, UsageLogEntry } from '../types';

export type UsageStatusFilter = 'all' | 'completed' | 'reserved' | 'aborted' | 'error';
export type UsageDateRangeFilter = 'all' | 'today' | '7d';
export type UsageSortKey = 'newest' | 'oldest' | 'tokens_desc' | 'quota_desc';
export type QuotaHealthLevel = 'normal' | 'elevated' | 'critical' | 'exceeded';

export interface ResetCountdown {
  hours: number;
  minutes: number;
  formatted: string;
  elapsedDayFraction: number;
  elapsedDayPct: number;
  targetUtcIso: string;
}

export interface TokenBreakdown {
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  totalQuotaUnits: number;
  inputPct: number;
  outputPct: number;
  requestCount: number;
  avgTokensPerRequest: number;
  avgInputPerRequest: number;
  avgOutputPerRequest: number;
  peakRequestTokens: number;
  completedCount: number;
  reservedCount: number;
  abortedCount: number;
  errorCount: number;
  successRatePct: number;
}

export interface QuotaProjection {
  tokenPct: number;
  requestPct: number;
  remainingTokens: number;
  remainingRequests: number;
  tokensPerHour: number;
  requestsPerHour: number;
  projectedDayTokens: number;
  projectedDayRequests: number;
  estimatedHoursLeftTokens: number | null;
  tokenHealth: QuotaHealthLevel;
  requestHealth: QuotaHealthLevel;
  overallHealth: QuotaHealthLevel;
}

export interface DailyPoint {
  dateKey: string;
  label: string;
  tokens: number;
  messages: number;
}

export interface WeeklyAnalytics {
  totalTokens: number;
  totalMessages: number;
  avgDailyTokens: number;
  avgDailyMessages: number;
  activeDaysCount: number;
  peakDay: DailyPoint | null;
  todayTokens: number;
  todayMessages: number;
  todayVsAvgPct: number;
}

export interface ModelEfficiencyRow {
  model: AIModelConfig;
  tokens: number;
  messages: number;
  sharePct: number;
  avgTokensPerRequest: number;
  weightedQuotaUnits: number;
  inputTokens: number;
  outputTokens: number;
}

export interface HourlyBucket {
  index: number;
  label: string;
  rangeLabel: string;
  tokens: number;
  messages: number;
}

export interface UsageLogFilterOptions {
  searchQuery?: string;
  status?: UsageStatusFilter;
  modelId?: 'all' | ModelTierId;
  dateRange?: UsageDateRangeFilter;
  sortBy?: UsageSortKey;
  referenceDate?: Date;
  models?: AIModelConfig[];
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)] || d);
}

export function toUtcDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextUtcMidnightIso(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
  return new Date(next).toISOString();
}

export function computeResetCountdown(
  resetUtcIso?: string,
  nowMs: number = Date.now(),
): ResetCountdown {
  const fallbackIso = getNextUtcMidnightIso(nowMs);
  const parsed = resetUtcIso ? Date.parse(resetUtcIso) : NaN;
  const targetMs = Number.isFinite(parsed) && parsed > nowMs ? parsed : Date.parse(fallbackIso);
  const dayMs = 24 * 60 * 60 * 1000;
  const remainingMs = Math.max(0, Math.min(dayMs, targetMs - nowMs));

  const totalMinutes = Math.floor(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const elapsedMs = Math.max(0, dayMs - remainingMs);
  const elapsedDayFraction = Math.min(1, Math.max(0.01, elapsedMs / dayMs));
  const elapsedDayPct = Math.round((elapsedMs / dayMs) * 100);

  let formatted = '';
  if (hours > 0 && minutes > 0) {
    formatted = `${toFaDigits(hours)} ساعت و ${toFaDigits(minutes)} دقیقه`;
  } else if (hours > 0) {
    formatted = `${toFaDigits(hours)} ساعت`;
  } else {
    formatted = `${toFaDigits(Math.max(1, minutes))} دقیقه`;
  }

  return {
    hours,
    minutes,
    formatted,
    elapsedDayFraction,
    elapsedDayPct,
    targetUtcIso: new Date(targetMs).toISOString(),
  };
}

export function classifyQuotaHealth(pct: number, used: number, limit: number): QuotaHealthLevel {
  if (limit > 0 && used >= limit) return 'exceeded';
  if (pct >= 85) return 'critical';
  if (pct >= 65) return 'elevated';
  return 'normal';
}

const HEALTH_PRIORITY: Record<QuotaHealthLevel, number> = {
  normal: 0,
  elevated: 1,
  critical: 2,
  exceeded: 3,
};

export function computeQuotaProjection(params: {
  todayTokens: number;
  todayRequests: number;
  tokenLimit: number;
  requestLimit: number;
  resetUtcIso?: string;
  nowMs?: number;
}): QuotaProjection {
  const { todayTokens, todayRequests, tokenLimit, requestLimit, resetUtcIso, nowMs } = params;
  const countdown = computeResetCountdown(resetUtcIso, nowMs);
  const elapsedHours = Math.max(0.5, countdown.elapsedDayFraction * 24);

  const tokenPct = tokenLimit > 0 ? Math.min(100, Math.round((todayTokens / tokenLimit) * 100)) : 0;
  const requestPct =
    requestLimit > 0 ? Math.min(100, Math.round((todayRequests / requestLimit) * 100)) : 0;

  const remainingTokens = Math.max(0, tokenLimit - todayTokens);
  const remainingRequests = Math.max(0, requestLimit - todayRequests);

  const tokensPerHour = Math.round(todayTokens / elapsedHours);
  const requestsPerHour = Math.round((todayRequests / elapsedHours) * 10) / 10;

  const projectedDayTokens =
    todayTokens > 0 ? Math.round((todayTokens / elapsedHours) * 24) : 0;
  const projectedDayRequests =
    todayRequests > 0 ? Math.round((todayRequests / elapsedHours) * 24) : 0;

  const estimatedHoursLeftTokens =
    tokensPerHour > 0 && remainingTokens > 0
      ? Math.round((remainingTokens / tokensPerHour) * 10) / 10
      : remainingTokens === 0 && tokenLimit > 0
        ? 0
        : null;

  const tokenHealth = classifyQuotaHealth(tokenPct, todayTokens, tokenLimit);
  const requestHealth = classifyQuotaHealth(requestPct, todayRequests, requestLimit);
  const overallHealth =
    HEALTH_PRIORITY[tokenHealth] >= HEALTH_PRIORITY[requestHealth] ? tokenHealth : requestHealth;

  return {
    tokenPct,
    requestPct,
    remainingTokens,
    remainingRequests,
    tokensPerHour,
    requestsPerHour,
    projectedDayTokens,
    projectedDayRequests,
    estimatedHoursLeftTokens,
    tokenHealth,
    requestHealth,
    overallHealth,
  };
}

export function computeTokenBreakdown(logs: UsageLogEntry[]): TokenBreakdown {
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalQuotaUnits = 0;
  let peakRequestTokens = 0;
  let completedCount = 0;
  let reservedCount = 0;
  let abortedCount = 0;
  let errorCount = 0;

  for (const log of logs) {
    const inp = Math.max(0, log.inputTokens || 0);
    const out = Math.max(0, log.outputTokens || 0);
    const sum = inp + out;

    totalInputTokens += inp;
    totalOutputTokens += out;
    totalQuotaUnits += Math.max(0, log.quotaUnits || 0);
    if (sum > peakRequestTokens) peakRequestTokens = sum;

    if (log.status === 'reserved') reservedCount += 1;
    else if (log.status === 'aborted') abortedCount += 1;
    else if (log.status === 'error') errorCount += 1;
    else completedCount += 1;
  }

  const totalTokens = totalInputTokens + totalOutputTokens;
  const requestCount = logs.length;
  const inputPct = totalTokens > 0 ? Math.round((totalInputTokens / totalTokens) * 100) : 0;
  const outputPct = totalTokens > 0 ? 100 - inputPct : 0;
  const avgTokensPerRequest = requestCount > 0 ? Math.round(totalTokens / requestCount) : 0;
  const avgInputPerRequest = requestCount > 0 ? Math.round(totalInputTokens / requestCount) : 0;
  const avgOutputPerRequest = requestCount > 0 ? Math.round(totalOutputTokens / requestCount) : 0;
  const settledCount = completedCount + abortedCount + errorCount;
  const successRatePct =
    settledCount > 0 ? Math.round((completedCount / settledCount) * 100) : 100;

  return {
    totalInputTokens,
    totalOutputTokens,
    totalTokens,
    totalQuotaUnits: Math.round(totalQuotaUnits * 10) / 10,
    inputPct,
    outputPct,
    requestCount,
    avgTokensPerRequest,
    avgInputPerRequest,
    avgOutputPerRequest,
    peakRequestTokens,
    completedCount,
    reservedCount,
    abortedCount,
    errorCount,
    successRatePct,
  };
}

export function computeWeeklyAnalytics(last7Days: DailyPoint[]): WeeklyAnalytics {
  const totalTokens = last7Days.reduce((s, d) => s + Math.max(0, d.tokens || 0), 0);
  const totalMessages = last7Days.reduce((s, d) => s + Math.max(0, d.messages || 0), 0);
  const days = Math.max(1, last7Days.length);
  const avgDailyTokens = Math.round(totalTokens / days);
  const avgDailyMessages = Math.round((totalMessages / days) * 10) / 10;
  const activeDaysCount = last7Days.filter((d) => d.tokens > 0 || d.messages > 0).length;

  let peakDay: DailyPoint | null = null;
  for (const d of last7Days) {
    if (!peakDay || d.tokens > peakDay.tokens) {
      peakDay = d;
    }
  }
  if (peakDay && peakDay.tokens === 0 && peakDay.messages === 0) {
    peakDay = null;
  }

  const today = last7Days.length > 0 ? last7Days[last7Days.length - 1] : null;
  const todayTokens = today?.tokens || 0;
  const todayMessages = today?.messages || 0;
  const todayVsAvgPct =
    avgDailyTokens > 0 ? Math.round(((todayTokens - avgDailyTokens) / avgDailyTokens) * 100) : 0;

  return {
    totalTokens,
    totalMessages,
    avgDailyTokens,
    avgDailyMessages,
    activeDaysCount,
    peakDay,
    todayTokens,
    todayMessages,
    todayVsAvgPct,
  };
}

export function computeModelEfficiencyRows(params: {
  models: AIModelConfig[];
  byModelTokensMap: Record<string, { tokens: number; messages: number }>;
  logs: UsageLogEntry[];
}): ModelEfficiencyRow[] {
  const { models, byModelTokensMap, logs } = params;

  const logAgg: Record<string, { input: number; output: number; quotaUnits: number }> = {};
  for (const log of logs) {
    const key = log.modelId;
    if (!logAgg[key]) logAgg[key] = { input: 0, output: 0, quotaUnits: 0 };
    logAgg[key].input += Math.max(0, log.inputTokens || 0);
    logAgg[key].output += Math.max(0, log.outputTokens || 0);
    logAgg[key].quotaUnits += Math.max(0, log.quotaUnits || 0);
  }

  const totalTokens = models.reduce(
    (sum, m) => sum + Math.max(0, byModelTokensMap[m.id]?.tokens || 0),
    0,
  );

  const rows: ModelEfficiencyRow[] = models.map((model) => {
    const stat = byModelTokensMap[model.id] || { tokens: 0, messages: 0 };
    const tokens = Math.max(0, stat.tokens || 0);
    const messages = Math.max(0, stat.messages || 0);
    const sharePct = totalTokens > 0 ? Math.round((tokens / totalTokens) * 100) : 0;
    const avgTokensPerRequest = messages > 0 ? Math.round(tokens / messages) : 0;
    const fromLogs = logAgg[model.id];
    const weightedQuotaUnits =
      fromLogs && fromLogs.quotaUnits > 0
        ? Math.round(fromLogs.quotaUnits * 10) / 10
        : Math.round(((tokens / 1000) * model.quotaMultiplier) * 10) / 10;

    return {
      model,
      tokens,
      messages,
      sharePct,
      avgTokensPerRequest,
      weightedQuotaUnits,
      inputTokens: fromLogs?.input || 0,
      outputTokens: fromLogs?.output || 0,
    };
  });

  return rows.sort((a, b) => {
    if (b.tokens !== a.tokens) return b.tokens - a.tokens;
    if (b.messages !== a.messages) return b.messages - a.messages;
    return b.model.powerRank - a.model.powerRank;
  });
}

export function computeHourlyDistribution(
  logs: UsageLogEntry[],
  referenceDate: Date = new Date(),
): HourlyBucket[] {
  const ranges = [
    { label: 'بامداد', rangeLabel: '۰۰–۰۴' },
    { label: 'صبح زود', rangeLabel: '۰۴–۰۸' },
    { label: 'صبح', rangeLabel: '۰۸–۱۲' },
    { label: 'ظهر', rangeLabel: '۱۲–۱۶' },
    { label: 'عصر', rangeLabel: '۱۶–۲۰' },
    { label: 'شب', rangeLabel: '۲۰–۲۴' },
  ];

  const buckets: HourlyBucket[] = ranges.map((r, index) => ({
    index,
    label: r.label,
    rangeLabel: r.rangeLabel,
    tokens: 0,
    messages: 0,
  }));

  const targetKey = toUtcDateKey(referenceDate);

  for (const log of logs) {
    if (toUtcDateKey(log.timestamp) !== targetKey) continue;
    const dt = new Date(log.timestamp);
    if (Number.isNaN(dt.getTime())) continue;
    const hour = dt.getHours();
    const bucketIdx = Math.min(5, Math.max(0, Math.floor(hour / 4)));
    buckets[bucketIdx].tokens += Math.max(0, (log.inputTokens || 0) + (log.outputTokens || 0));
    buckets[bucketIdx].messages += 1;
  }

  return buckets;
}

export function filterAndSortUsageLogs(
  logs: UsageLogEntry[],
  options: UsageLogFilterOptions = {},
): UsageLogEntry[] {
  const {
    searchQuery = '',
    status = 'all',
    modelId = 'all',
    dateRange = 'all',
    sortBy = 'newest',
    referenceDate = new Date(),
    models = [],
  } = options;

  const q = searchQuery.trim().toLowerCase();
  const modelNameMap = new Map(models.map((m) => [m.id, m.name.toLowerCase()]));
  const todayKey = toUtcDateKey(referenceDate);
  const sevenDaysAgoMs = referenceDate.getTime() - 7 * 24 * 60 * 60 * 1000;

  const filtered = logs.filter((log) => {
    const normalizedStatus = log.status || 'completed';
    if (status !== 'all' && normalizedStatus !== status) return false;
    if (modelId !== 'all' && log.modelId !== modelId) return false;

    if (dateRange === 'today') {
      if (toUtcDateKey(log.timestamp) !== todayKey) return false;
    } else if (dateRange === '7d') {
      const ts = Date.parse(log.timestamp);
      if (!Number.isFinite(ts) || ts < sevenDaysAgoMs) return false;
    }

    if (q) {
      const titleMatch = (log.chatTitle || '').toLowerCase().includes(q);
      const idMatch = (log.modelId || '').toLowerCase().includes(q);
      const nameMatch = (modelNameMap.get(log.modelId) || '').includes(q);
      if (!titleMatch && !idMatch && !nameMatch) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'oldest') {
      return Date.parse(a.timestamp) - Date.parse(b.timestamp);
    }
    if (sortBy === 'tokens_desc') {
      const ta = (a.inputTokens || 0) + (a.outputTokens || 0);
      const tb = (b.inputTokens || 0) + (b.outputTokens || 0);
      return tb - ta;
    }
    if (sortBy === 'quota_desc') {
      return (b.quotaUnits || 0) - (a.quotaUnits || 0);
    }
    return Date.parse(b.timestamp) - Date.parse(a.timestamp);
  });
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function formatUsageCsv(logs: UsageLogEntry[], models: AIModelConfig[]): string {
  const modelMap = new Map(models.map((m) => [m.id, m.name]));
  const headers = [
    'شناسه',
    'عنوان گفت‌وگو',
    'مدل',
    'توکن ورودی',
    'توکن خروجی',
    'جمع توکن',
    'واحد سهمیه',
    'مصرف تومانی شامل مالیات',
    'مالیات (تومان)',
    'روش تسویه',
    'وضعیت',
    'زمان (ISO)',
  ];

  const statusLabels: Record<string, string> = {
    completed: 'تکمیل',
    reserved: 'رزروشده',
    aborted: 'قطع‌شده',
    error: 'خطا',
  };

  const rows = logs.map((log) => {
    const inp = Math.max(0, log.inputTokens || 0);
    const out = Math.max(0, log.outputTokens || 0);
    const statusText = statusLabels[log.status || 'completed'] || 'تکمیل';
    return [
      escapeCsvCell(log.id),
      escapeCsvCell(log.chatTitle || ''),
      escapeCsvCell(modelMap.get(log.modelId) || log.modelId),
      escapeCsvCell(inp),
      escapeCsvCell(out),
      escapeCsvCell(inp + out),
      escapeCsvCell(log.quotaUnits || 0),
      escapeCsvCell(log.customerCostToman ?? ''),
      escapeCsvCell(log.customerTaxToman ?? ''),
      escapeCsvCell(log.accounting ?? ''),
      escapeCsvCell(statusText),
      escapeCsvCell(log.timestamp),
    ].join(',');
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
}
