import test from 'node:test';
import assert from 'node:assert/strict';
import type { AIModelConfig, UsageLogEntry } from '../types';
import {
  classifyQuotaHealth,
  computeHourlyDistribution,
  computeModelEfficiencyRows,
  computeQuotaProjection,
  computeResetCountdown,
  computeTokenBreakdown,
  computeWeeklyAnalytics,
  filterAndSortUsageLogs,
  formatUsageCsv,
} from './usageAnalytics';

const SAMPLE_MODELS: AIModelConfig[] = [
  {
    id: 'gpt-6-3-astra',
    apiModel: 'gemini-4-hydrogen',
    name: 'GPT-6.3-Astra',
    coreUseCase: 'تحلیل پیچیده',
    intelligenceLevel: 'تحلیل فوق پیشرفته ۴.۰',
    levelScore: 4.0,
    powerTier: 'عالی',
    powerRank: 5,
    tierLabel: 'تحلیل فوق پیشرفته ۴.۰ · عالی',
    description: 'تحلیل پیچیده',
    thinkingLevel: 'high',
    quotaMultiplier: 4.0,
  },
  {
    id: 'claude-sonnet-5-5',
    apiModel: 'gemini-helium',
    name: 'Claude-Sonnet-5-5',
    coreUseCase: 'نگارش علمی',
    intelligenceLevel: 'نگارش پیشرفته ۲.۵',
    levelScore: 2.5,
    powerTier: 'متوسط',
    powerRank: 3,
    tierLabel: 'نگارش پیشرفته ۲.۵ · متوسط',
    description: 'نگارش علمی',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.5,
  },
];

const SAMPLE_LOGS: UsageLogEntry[] = [
  {
    id: 'log-1',
    timestamp: '2026-12-28T06:15:00.000Z',
    chatId: 'c-1',
    chatTitle: 'تحلیل فصل روش‌شناسی پایان نامه',
    modelId: 'claude-sonnet-5-5',
    inputTokens: 1200,
    outputTokens: 800,
    quotaUnits: 5.0,
    status: 'completed',
  },
  {
    id: 'log-2',
    timestamp: '2026-12-28T10:30:00.000Z',
    chatId: 'c-2',
    chatTitle: 'داوری تخصصی مقاله ISI',
    modelId: 'gpt-6-3-astra',
    inputTokens: 2500,
    outputTokens: 1500,
    quotaUnits: 16.0,
    status: 'error',
  },
  {
    id: 'log-3',
    timestamp: '2026-12-25T14:00:00.000Z',
    chatId: 'c-3',
    chatTitle: 'ویرایش چکیده فارسی',
    modelId: 'claude-sonnet-5-5',
    inputTokens: 500,
    outputTokens: 500,
    quotaUnits: 2.5,
    status: 'completed',
  },
];

test('computeResetCountdown computes remaining hours, minutes and elapsed fraction', () => {
  const nowMs = Date.parse('2026-12-28T12:00:00.000Z');
  const resetIso = '2026-12-29T00:00:00.000Z';
  const result = computeResetCountdown(resetIso, nowMs);
  assert.equal(result.hours, 12);
  assert.equal(result.minutes, 0);
  assert.equal(result.elapsedDayPct, 50);
  assert.equal(result.formatted, '۱۲ ساعت');
});

test('classifyQuotaHealth respects thresholds and exceeded boundary', () => {
  assert.equal(classifyQuotaHealth(40, 400, 1000), 'normal');
  assert.equal(classifyQuotaHealth(70, 700, 1000), 'elevated');
  assert.equal(classifyQuotaHealth(90, 900, 1000), 'critical');
  assert.equal(classifyQuotaHealth(100, 1000, 1000), 'exceeded');
});

test('computeQuotaProjection calculates burn rate and end-of-day projection', () => {
  const nowMs = Date.parse('2026-12-28T12:00:00.000Z');
  const proj = computeQuotaProjection({
    todayTokens: 30000,
    todayRequests: 24,
    tokenLimit: 60000,
    requestLimit: 100,
    resetUtcIso: '2026-12-29T00:00:00.000Z',
    nowMs,
  });
  assert.equal(proj.tokenPct, 50);
  assert.equal(proj.requestPct, 24);
  assert.equal(proj.remainingTokens, 30000);
  assert.equal(proj.tokensPerHour, 2500);
  assert.equal(proj.projectedDayTokens, 60000);
  assert.equal(proj.requestsPerHour, 2);
  assert.equal(proj.overallHealth, 'normal');
});

test('computeTokenBreakdown computes input/output split and success rate', () => {
  const b = computeTokenBreakdown(SAMPLE_LOGS);
  assert.equal(b.totalInputTokens, 4200);
  assert.equal(b.totalOutputTokens, 2800);
  assert.equal(b.totalTokens, 7000);
  assert.equal(b.inputPct, 60);
  assert.equal(b.outputPct, 40);
  assert.equal(b.requestCount, 3);
  assert.equal(b.peakRequestTokens, 4000);
  assert.equal(b.completedCount, 2);
  assert.equal(b.errorCount, 1);
  assert.equal(b.successRatePct, 67);
});

test('computeWeeklyAnalytics identifies peak day and today vs average delta', () => {
  const stats = computeWeeklyAnalytics([
    { dateKey: '2026-12-22', label: 'سه‌شنبه', tokens: 0, messages: 0 },
    { dateKey: '2026-12-23', label: 'چهارشنبه', tokens: 1000, messages: 2 },
    { dateKey: '2026-12-24', label: 'پنج‌شنبه', tokens: 5000, messages: 5 },
    { dateKey: '2026-12-25', label: 'جمعه', tokens: 0, messages: 0 },
    { dateKey: '2026-12-26', label: 'شنبه', tokens: 1000, messages: 1 },
    { dateKey: '2026-12-27', label: 'یکشنبه', tokens: 0, messages: 0 },
    { dateKey: '2026-12-28', label: 'دوشنبه', tokens: 7000, messages: 6 },
  ]);
  assert.equal(stats.totalTokens, 14000);
  assert.equal(stats.avgDailyTokens, 2000);
  assert.equal(stats.activeDaysCount, 4);
  assert.equal(stats.peakDay?.label, 'دوشنبه');
  assert.equal(stats.todayVsAvgPct, 250);
});

test('computeModelEfficiencyRows merges model metadata and sorts by tokens descending', () => {
  const rows = computeModelEfficiencyRows({
    models: SAMPLE_MODELS,
    byModelTokensMap: {
      'gpt-6-3-astra': { tokens: 4000, messages: 1 },
      'claude-sonnet-5-5': { tokens: 2000, messages: 1 },
    },
    logs: SAMPLE_LOGS,
  });
  assert.equal(rows[0].model.id, 'gpt-6-3-astra');
  assert.equal(rows[0].sharePct, 67);
  assert.equal(rows[0].avgTokensPerRequest, 4000);
  assert.equal(rows[1].sharePct, 33);
});

test('filterAndSortUsageLogs filters by search, status, model, date and sorts correctly', () => {
  const ref = new Date('2026-12-28T15:00:00.000Z');
  const onlyErrors = filterAndSortUsageLogs(SAMPLE_LOGS, { status: 'error', referenceDate: ref });
  assert.equal(onlyErrors.length, 1);
  assert.equal(onlyErrors[0].id, 'log-2');

  const todayOnly = filterAndSortUsageLogs(SAMPLE_LOGS, { dateRange: 'today', referenceDate: ref });
  assert.equal(todayOnly.length, 2);

  const byTokens = filterAndSortUsageLogs(SAMPLE_LOGS, { sortBy: 'tokens_desc', referenceDate: ref });
  assert.equal(byTokens[0].id, 'log-2');

  const byModelSearch = filterAndSortUsageLogs(SAMPLE_LOGS, {
    searchQuery: 'sonnet',
    models: SAMPLE_MODELS,
    referenceDate: ref,
  });
  assert.equal(byModelSearch.length, 2);
});

test('computeHourlyDistribution groups today logs into 6 four-hour buckets', () => {
  const ref = new Date('2026-12-28T15:00:00.000Z');
  const buckets = computeHourlyDistribution(SAMPLE_LOGS, ref);
  assert.equal(buckets.length, 6);
  const totalMessages = buckets.reduce((sum, b) => sum + b.messages, 0);
  assert.equal(totalMessages, 2);
});

test('formatUsageCsv returns UTF-8 BOM CSV with escaped values', () => {
  const csv = formatUsageCsv(
    [
      {
        ...SAMPLE_LOGS[0],
        chatTitle: 'تحلیل, "مقاله"',
      },
    ],
    SAMPLE_MODELS,
  );
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /"تحلیل, ""مقاله"""/);
  assert.match(csv, /Claude-Sonnet-5-5/);
  assert.match(csv, /تکمیل/);
});
