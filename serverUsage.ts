import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import {
  getUserOperationalStatsMap,
  listAllPublicUsers,
  registerSubscriptionSummaryResolver,
  type AccountType,
  type PublicUser,
} from './serverAuth.ts';
import {
  getChatProvidersPublic,
  getPaymentGatewaysPublic,
  readAdminConfig,
  resolveActiveSubscriptionForUser,
  resolveDefaultFreePlanForAccountType,
  resolveUserSubscriptionSummary,
} from './serverAdminStore.ts';
import { computeFinancialAnalytics } from './serverAdminMetrics.ts';
import type { AdminUserDossier, AdminUserRow, ModelTierId, UserServiceDesk } from './src/types.ts';

registerSubscriptionSummaryResolver((u) => resolveUserSubscriptionSummary(u));

export interface ServerUsageRecord {
  id: string;
  userId: string;
  timestamp: string;
  chatId: string;
  chatTitle: string;
  modelId: string;
  inputTokens: number;
  outputTokens: number;
  quotaUnits: number;
  customerCostToman?: number;
  customerTaxToman?: number;
  accounting?: 'reported' | 'unreported' | 'reserved';
  status: 'reserved' | 'completed' | 'aborted' | 'error';
}

interface UsageStore {
  entries: ServerUsageRecord[];
}

interface QuotaConfig {
  globalTokenLimit: number;
  globalRequestLimit: number;
  overrides: Record<
    string,
    {
      tokenLimit?: number | null;
      requestLimit?: number | null;
    }
  >;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const USAGE_FILE = path.resolve(DATA_DIR, 'usage.json');
const QUOTAS_FILE = path.resolve(DATA_DIR, 'quotas.json');

const KNOWN_MODEL_IDS = [
  'gpt-6-3-astra',
  'claude-opus-5-5',
  'gpt-6-2-sol',
  'gemini-4-argon',
  'claude-sonnet-5-5',
  'gpt-6-1-terra',
  'deepseek-v4-pro',
  'gpt-6-luna',
  'claude-haiku-5-5',
  'gemini-flash',
  'gpt-flash-nano',
  'deepseek-v4-1-flash',
];

function defaultEnvTokenLimit(): number {
  const raw = Number(process.env.DAILY_TOKEN_LIMIT);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 60000;
}

function defaultEnvRequestLimit(): number {
  const raw = Number(process.env.DAILY_REQUEST_LIMIT);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 100;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function writeAtomic(filePath: string, payload: unknown): void {
  ensureDataDir();
  const tmpFile = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function readQuotaConfig(): QuotaConfig {
  try {
    if (!fs.existsSync(QUOTAS_FILE)) {
      return {
        globalTokenLimit: defaultEnvTokenLimit(),
        globalRequestLimit: defaultEnvRequestLimit(),
        overrides: {},
      };
    }
    const parsed = JSON.parse(fs.readFileSync(QUOTAS_FILE, 'utf8')) as Partial<QuotaConfig>;
    return {
      globalTokenLimit:
        typeof parsed.globalTokenLimit === 'number' && parsed.globalTokenLimit > 0
          ? Math.floor(parsed.globalTokenLimit)
          : defaultEnvTokenLimit(),
      globalRequestLimit:
        typeof parsed.globalRequestLimit === 'number' && parsed.globalRequestLimit > 0
          ? Math.floor(parsed.globalRequestLimit)
          : defaultEnvRequestLimit(),
      overrides:
        parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
    };
  } catch {
    return {
      globalTokenLimit: defaultEnvTokenLimit(),
      globalRequestLimit: defaultEnvRequestLimit(),
      overrides: {},
    };
  }
}

export function getEffectiveLimitsForUser(
  userId: string,
  accountType?: AccountType,
): {
  tokenLimit: number;
  requestLimit: number;
  customTokenLimit: number | null;
  customRequestLimit: number | null;
} {
  const cfg = readQuotaConfig();
  const ov = cfg.overrides[userId] || {};
  const customTokenLimit =
    typeof ov.tokenLimit === 'number' && ov.tokenLimit > 0 ? Math.floor(ov.tokenLimit) : null;
  const customRequestLimit =
    typeof ov.requestLimit === 'number' && ov.requestLimit > 0
      ? Math.floor(ov.requestLimit)
      : null;

  const { plan } = resolveActiveSubscriptionForUser(userId);
  const resolvedAccountType =
    accountType ??
    listAllPublicUsers().find((u) => u.id === userId)?.accountType ??
    'student';
  const freePlan = !plan ? resolveDefaultFreePlanForAccountType(resolvedAccountType) : null;

  const baseTokenLimit = plan?.dailyTokenLimit ?? freePlan?.dailyTokenLimit ?? cfg.globalTokenLimit;
  const baseRequestLimit =
    plan?.dailyRequestLimit ?? freePlan?.dailyRequestLimit ?? cfg.globalRequestLimit;

  return {
    tokenLimit: customTokenLimit ?? baseTokenLimit,
    requestLimit: customRequestLimit ?? baseRequestLimit,
    customTokenLimit,
    customRequestLimit,
  };
}

export function getUserTodayTotals(userId: string, now: Date = new Date()): {
  todayTokens: number;
  todayRequests: number;
} {
  const store = readUsageStore();
  const todayKey = toUtcDateKey(now);
  let todayTokens = 0;
  let todayRequests = 0;
  for (const entry of store.entries) {
    if (entry.userId === userId && toUtcDateKey(entry.timestamp) === todayKey) {
      todayTokens += Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
      todayRequests += 1;
    }
  }
  return { todayTokens, todayRequests };
}

export function updateGlobalQuotas(tokenLimit: number, requestLimit: number): QuotaConfig {
  const cfg = readQuotaConfig();
  const next: QuotaConfig = {
    ...cfg,
    globalTokenLimit: Math.max(1000, Math.min(50_000_000, Math.floor(tokenLimit))),
    globalRequestLimit: Math.max(1, Math.min(100_000, Math.floor(requestLimit))),
  };
  writeAtomic(QUOTAS_FILE, next);
  return next;
}

export function updateUserQuotaOverride(
  userId: string,
  tokenLimit: number | null,
  requestLimit: number | null,
): void {
  const cfg = readQuotaConfig();
  const nextOverrides = { ...cfg.overrides };
  const cleanToken =
    typeof tokenLimit === 'number' && tokenLimit > 0
      ? Math.min(50_000_000, Math.floor(tokenLimit))
      : null;
  const cleanRequest =
    typeof requestLimit === 'number' && requestLimit > 0
      ? Math.min(100_000, Math.floor(requestLimit))
      : null;
  if (cleanToken === null && cleanRequest === null) {
    delete nextOverrides[userId];
  } else {
    nextOverrides[userId] = { tokenLimit: cleanToken, requestLimit: cleanRequest };
  }
  writeAtomic(QUOTAS_FILE, { ...cfg, overrides: nextOverrides });
}

function readUsageStore(strict = false): UsageStore {
  try {
    if (!fs.existsSync(USAGE_FILE)) return { entries: [] };
    const parsed = JSON.parse(fs.readFileSync(USAGE_FILE, 'utf8')) as Partial<UsageStore>;
    if (strict && !Array.isArray(parsed.entries)) throw new Error('ساختار دفتر مصرف نامعتبر است.');
    return { entries: Array.isArray(parsed.entries) ? parsed.entries : [] };
  } catch {
    if (strict) throw new Error('خطا در خواندن دفتر مصرف.');
    return { entries: [] };
  }
}

function writeUsageStore(store: UsageStore): void {
  writeAtomic(USAGE_FILE, { entries: store.entries });
}

function toUtcDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextUtcResetIso(now: Date = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  ).toISOString();
}

export function resetUserTodayUsage(userId: string): number {
  const store = readUsageStore();
  const todayKey = toUtcDateKey(new Date());
  const before = store.entries.length;
  store.entries = store.entries.filter(
    (e) => !(e.userId === userId && toUtcDateKey(e.timestamp) === todayKey),
  );
  writeUsageStore(store);
  return before - store.entries.length;
}

export function buildUserUsageSummary(userId: string, now: Date = new Date()) {
  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const todayKey = toUtcDateKey(now);
  const limits = getEffectiveLimitsForUser(userId);

  const byModel: Record<string, { tokens: number; messages: number }> = {};
  for (const id of KNOWN_MODEL_IDS) {
    byModel[id] = { tokens: 0, messages: 0 };
  }

  const bucketMap = new Map<
    string,
    { dateKey: string; label: string; tokens: number; messages: number }
  >();
  const last7Days: Array<{ dateKey: string; label: string; tokens: number; messages: number }> =
    [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }

  let todayTokens = 0;
  let todayRequests = 0;

  for (const entry of userEntries) {
    const total = Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
    const key = toUtcDateKey(entry.timestamp);
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += total;
      bucket.messages += 1;
    }
    if (key === todayKey) {
      todayTokens += total;
      todayRequests += 1;
      if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
      byModel[entry.modelId].tokens += total;
      byModel[entry.modelId].messages += 1;
    }
  }

  const recentLogs = [...userEntries]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 100)
    .map(({ userId: _uid, ...rest }) => rest);

  return {
    adminTokenLimit: limits.tokenLimit,
    adminRequestLimit: limits.requestLimit,
    todayTokens,
    todayRequests,
    remainingTokens: Math.max(0, limits.tokenLimit - todayTokens),
    remainingRequests: Math.max(0, limits.requestLimit - todayRequests),
    resetUtc: getNextUtcResetIso(now),
    logs: recentLogs,
    last7Days,
    byModel,
  };
}

export function buildAdminOverview(now: Date = new Date()) {
  const cfg = readQuotaConfig();
  const store = readUsageStore();
  const todayKey = toUtcDateKey(now);
  const users: PublicUser[] = listAllPublicUsers();
  const adminConfig = readAdminConfig();
  const userLookup = new Map(users.map((u) => [u.id, u]));
  const operationalMap = getUserOperationalStatsMap(users.map((u) => u.id));

  const perUserToday = new Map<string, { tokens: number; requests: number }>();
  const perUserAllTime = new Map<
    string,
    {
      last7DaysTokens: number;
      tokens: number;
      inputTokens: number;
      outputTokens: number;
      requests: number;
      quotaUnits: number;
      lastUsedAt: string | null;
      byModelTokens: Record<string, number>;
    }
  >();

  let totalTodayTokens = 0;
  let totalTodayRequests = 0;
  let last7DaysTotalTokens = 0;
  let last7DaysTotalRequests = 0;
  let allTimeTotalTokens = 0;
  let allTimeInputTokens = 0;
  let allTimeOutputTokens = 0;
  let allTimeQuotaUnits = 0;
  const allTimeTotalRequests = store.entries.length;

  const globalByModel: Record<string, { tokens: number; messages: number }> = {};
  for (const id of KNOWN_MODEL_IDS) {
    globalByModel[id] = { tokens: 0, messages: 0 };
  }

  const bucketMap = new Map<
    string,
    { dateKey: string; label: string; tokens: number; messages: number }
  >();
  const globalLast7Days: Array<{ dateKey: string; label: string; tokens: number; messages: number }> =
    [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    globalLast7Days.push(bucket);
  }

  for (const entry of store.entries) {
    const inTok = Math.max(0, entry.inputTokens || 0);
    const outTok = Math.max(0, entry.outputTokens || 0);
    const t = inTok + outTok;
    const qUnits = Math.max(0, Number(entry.quotaUnits) || 0);
    const entryKey = toUtcDateKey(entry.timestamp);

    allTimeInputTokens += inTok;
    allTimeOutputTokens += outTok;
    allTimeTotalTokens += t;
    allTimeQuotaUnits += qUnits;

    const bucket = bucketMap.get(entryKey);
    if (bucket) {
      bucket.tokens += t;
      bucket.messages += 1;
      last7DaysTotalTokens += t;
      last7DaysTotalRequests += 1;
    }

    if (!globalByModel[entry.modelId]) globalByModel[entry.modelId] = { tokens: 0, messages: 0 };
    globalByModel[entry.modelId].tokens += t;
    globalByModel[entry.modelId].messages += 1;

    let uAll = perUserAllTime.get(entry.userId);
    if (!uAll) {
      uAll = {
        last7DaysTokens: 0,
        tokens: 0,
        inputTokens: 0,
        outputTokens: 0,
        requests: 0,
        quotaUnits: 0,
        lastUsedAt: null,
        byModelTokens: {},
      };
      perUserAllTime.set(entry.userId, uAll);
    }
    uAll.tokens += t;
    uAll.inputTokens += inTok;
    uAll.outputTokens += outTok;
    uAll.requests += 1;
    uAll.quotaUnits += qUnits;
    if (bucket) uAll.last7DaysTokens += t;
    if (!uAll.lastUsedAt || new Date(entry.timestamp).getTime() > new Date(uAll.lastUsedAt).getTime()) {
      uAll.lastUsedAt = entry.timestamp;
    }
    uAll.byModelTokens[entry.modelId] = (uAll.byModelTokens[entry.modelId] || 0) + t;

    if (entryKey === todayKey) {
      const curr = perUserToday.get(entry.userId) || { tokens: 0, requests: 0 };
      curr.tokens += t;
      curr.requests += 1;
      perUserToday.set(entry.userId, curr);
      totalTodayTokens += t;
      totalTodayRequests += 1;
    }
  }

  const financial = computeFinancialAnalytics({
    purchases: adminConfig.purchases,
    gateways: getPaymentGatewaysPublic(),
    plans: adminConfig.plans,
    subscriptions: adminConfig.subscriptions,
    totalUsers: users.length,
    vatPercentage: adminConfig.platform.vatPercentage,
    nowMs: now.getTime(),
  });

  const rows: AdminUserRow[] = users.map((u) => {
    const today = perUserToday.get(u.id) || { tokens: 0, requests: 0 };
    const allTime = perUserAllTime.get(u.id);
    const fin = financial.perUser[u.id];
    const ops = operationalMap[u.id] || {
      workspaceChatsCount: 0,
      workspaceLibrariesCount: 0,
      activeSessionsCount: 0,
    };
    const limits = getEffectiveLimitsForUser(u.id, u.accountType);
    const { subscription } = resolveActiveSubscriptionForUser(
      u.id,
      adminConfig.subscriptions,
      adminConfig.plans,
      now.getTime(),
    );

    let favoriteModelId: string | null = null;
    if (allTime) {
      let bestTokens = -1;
      for (const [mId, mTok] of Object.entries(allTime.byModelTokens)) {
        if (mTok > bestTokens) {
          bestTokens = mTok;
          favoriteModelId = mId;
        }
      }
    }

    return {
      ...u,
      todayTokens: today.tokens,
      todayRequests: today.requests,
      last7DaysTokens: allTime?.last7DaysTokens || 0,
      allTimeTokens: allTime?.tokens || 0,
      allTimeInputTokens: allTime?.inputTokens || 0,
      allTimeOutputTokens: allTime?.outputTokens || 0,
      allTimeRequests: allTime?.requests || 0,
      allTimeQuotaUnits: allTime?.quotaUnits || 0,
      lastUsedAt: allTime?.lastUsedAt || null,
      favoriteModelId,
      customTokenLimit: limits.customTokenLimit,
      customRequestLimit: limits.customRequestLimit,
      effectiveTokenLimit: limits.tokenLimit,
      effectiveRequestLimit: limits.requestLimit,
      subscription,
      totalPaidToman: fin?.totalPaidToman || 0,
      pendingAmountToman: fin?.pendingAmountToman || 0,
      refundedAmountToman: fin?.refundedAmountToman || 0,
      paidPurchasesCount: fin?.paidPurchasesCount || 0,
      totalPurchasesCount: fin?.totalPurchasesCount || 0,
      lastPurchaseAt: fin?.lastPurchaseAt || null,
      lastGatewayName: fin?.lastGatewayName || null,
      workspaceChatsCount: ops.workspaceChatsCount,
      workspaceLibrariesCount: ops.workspaceLibrariesCount,
      activeSessionsCount: ops.activeSessionsCount,
    };
  });

  const globalRecentLogs = [...store.entries]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 100)
    .map((entry) => {
      const owner = userLookup.get(entry.userId);
      return {
        id: entry.id,
        timestamp: entry.timestamp,
        chatId: entry.chatId,
        chatTitle: entry.chatTitle,
        modelId: entry.modelId,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        quotaUnits: entry.quotaUnits,
        customerCostToman: entry.customerCostToman, customerTaxToman: entry.customerTaxToman, accounting: entry.accounting,
        status: entry.status,
        userId: entry.userId,
        userName: owner?.name || 'کاربر حذف‌شده',
        userIdentifier: owner?.username || owner?.email || entry.userId,
      };
    });

  const activeSubscriptionsCount = adminConfig.subscriptions.filter((s) => {
    const resolved = resolveActiveSubscriptionForUser(
      s.userId,
      [s],
      adminConfig.plans,
      now.getTime(),
    );
    return Boolean(resolved.plan);
  }).length;

  return {
    globalTokenLimit: cfg.globalTokenLimit,
    globalRequestLimit: cfg.globalRequestLimit,
    totalUsers: rows.length,
    studentUsers: rows.filter((r) => r.accountType === 'student').length,
    researcherUsers: rows.filter((r) => r.accountType === 'researcher').length,
    disabledUsers: rows.filter((r) => r.disabled).length,
    activeTodayUsers: rows.filter((r) => r.todayRequests > 0).length,
    totalTodayTokens,
    totalTodayRequests,
    last7DaysTotalTokens,
    last7DaysTotalRequests,
    allTimeTotalTokens,
    allTimeInputTokens,
    allTimeOutputTokens,
    allTimeQuotaUnits,
    allTimeTotalRequests,
    activeSubscriptionsCount,
    paidRevenueToman: financial.paidRevenueToman,
    estimatedVatToman: financial.estimatedVatToman,
    estimatedGatewayFeesToman: financial.estimatedGatewayFeesToman,
    netRevenueToman: financial.netRevenueToman,
    pendingAmountToman: financial.pendingAmountToman,
    refundedAmountToman: financial.refundedAmountToman,
    paidPurchasesCount: financial.paidPurchasesCount,
    pendingPurchasesCount: financial.pendingPurchasesCount,
    failedPurchasesCount: financial.failedPurchasesCount,
    refundedPurchasesCount: financial.refundedPurchasesCount,
    arpuToman: financial.arpuToman,
    gatewayBreakdown: financial.gatewayBreakdown,
    planBreakdown: financial.planBreakdown,
    users: rows,
    plans: adminConfig.plans,
    subscriptions: adminConfig.subscriptions,
    purchases: adminConfig.purchases,
    aiProviders: getChatProvidersPublic(),
    paymentGateways: getPaymentGatewaysPublic(),
    alerts: adminConfig.alerts,
    platform: adminConfig.platform,
    globalRecentLogs,
    globalLast7Days,
    globalByModel,
  };
}

export function buildAdminUserDossier(
  userId: string,
  now: Date = new Date(),
): AdminUserDossier | null {
  const overview = buildAdminOverview(now);
  const userRow = overview.users.find((u) => u.id === userId);
  if (!userRow) return null;

  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const adminConfig = readAdminConfig();
  const { plan: activePlan } = resolveActiveSubscriptionForUser(
    userId,
    adminConfig.subscriptions,
    adminConfig.plans,
    now.getTime(),
  );

  const byModel: Record<string, { tokens: number; messages: number }> = {};
  for (const id of KNOWN_MODEL_IDS) {
    byModel[id] = { tokens: 0, messages: 0 };
  }

  const bucketMap = new Map<
    string,
    { dateKey: string; label: string; tokens: number; messages: number }
  >();
  const last7Days: Array<{ dateKey: string; label: string; tokens: number; messages: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }

  for (const entry of userEntries) {
    const t = Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
    const key = toUtcDateKey(entry.timestamp);
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += t;
      bucket.messages += 1;
    }
    if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
    byModel[entry.modelId].tokens += t;
    byModel[entry.modelId].messages += 1;
  }

  const recentLogs = [...userEntries]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 60)
    .map(({ userId: _uid, ...rest }) => ({
      ...rest,
      modelId: rest.modelId as ModelTierId,
    }));

  const purchases = adminConfig.purchases
    .filter((p) => p.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    user: userRow,
    activePlan,
    last7Days,
    byModel,
    recentLogs,
    purchases,
  };
}

export function buildUserServiceDesk(
  userId: string,
  now: Date = new Date(),
): UserServiceDesk {
  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const adminConfig = readAdminConfig();
  const targetUser = listAllPublicUsers().find((u) => u.id === userId);
  const todayKey = toUtcDateKey(now);
  const limits = getEffectiveLimitsForUser(userId, targetUser?.accountType);
  const operational = getUserOperationalStatsMap([userId])[userId] || {
    workspaceChatsCount: 0,
    workspaceLibrariesCount: 0,
    activeSessionsCount: 0,
  };
  const { subscription, plan: paidOrAssignedPlan } = resolveActiveSubscriptionForUser(
    userId,
    adminConfig.subscriptions,
    adminConfig.plans,
    now.getTime(),
  );
  const activePlan =
    paidOrAssignedPlan ??
    resolveDefaultFreePlanForAccountType(targetUser?.accountType, adminConfig.plans);

  const byModel: Record<string, { tokens: number; messages: number }> = {};
  for (const id of KNOWN_MODEL_IDS) {
    byModel[id] = { tokens: 0, messages: 0 };
  }

  const bucketMap = new Map<
    string,
    { dateKey: string; label: string; tokens: number; messages: number }
  >();
  const last7Days: Array<{ dateKey: string; label: string; tokens: number; messages: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }

  let todayTokens = 0;
  let todayRequests = 0;
  let last7DaysTokens = 0;
  let last7DaysRequests = 0;
  let allTimeTokens = 0;
  let allTimeInputTokens = 0;
  let allTimeOutputTokens = 0;
  let allTimeRequests = 0;
  let allTimeQuotaUnits = 0;
  let lastUsedAt: string | null = null;
  const modelUsageCounts: Record<string, number> = {};

  for (const entry of userEntries) {
    const inputT = Math.max(0, entry.inputTokens || 0);
    const outputT = Math.max(0, entry.outputTokens || 0);
    const total = inputT + outputT;
    const units = Math.max(0, entry.quotaUnits || total);
    const key = toUtcDateKey(entry.timestamp);

    allTimeTokens += total;
    allTimeInputTokens += inputT;
    allTimeOutputTokens += outputT;
    allTimeRequests += 1;
    allTimeQuotaUnits += units;
    if (!lastUsedAt || entry.timestamp > lastUsedAt) {
      lastUsedAt = entry.timestamp;
    }

    modelUsageCounts[entry.modelId] = (modelUsageCounts[entry.modelId] || 0) + Math.max(1, total);
    if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
    byModel[entry.modelId].tokens += total;
    byModel[entry.modelId].messages += 1;

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += total;
      bucket.messages += 1;
      last7DaysTokens += total;
      last7DaysRequests += 1;
    }

    if (key === todayKey) {
      todayTokens += total;
      todayRequests += 1;
    }
  }

  let favoriteModelId: string | null = null;
  let favoriteScore = -1;
  for (const [mId, score] of Object.entries(modelUsageCounts)) {
    if (score > favoriteScore) {
      favoriteScore = score;
      favoriteModelId = mId;
    }
  }

  const recentLogs = [...userEntries]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 60)
    .map(({ userId: _uid, ...rest }) => ({
      ...rest,
      modelId: rest.modelId as ModelTierId,
    }));

  const financial = computeFinancialAnalytics({
    purchases: adminConfig.purchases,
    subscriptions: adminConfig.subscriptions,
    plans: adminConfig.plans,
    gateways: getPaymentGatewaysPublic(),
    vatPercentage: adminConfig.platform.vatPercentage,
    totalUsers: 1,
    nowMs: now.getTime(),
  });
  const finRollup = financial.perUser[userId] || {
    totalPaidToman: 0,
    pendingAmountToman: 0,
    refundedAmountToman: 0,
    paidPurchasesCount: 0,
    totalPurchasesCount: 0,
    lastPurchaseAt: null,
    lastGatewayName: null,
  };

  const userPurchases = adminConfig.purchases
    .filter((p) => p.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const enabledGateways = getPaymentGatewaysPublic()
    .filter((g) => g.enabled)
    .map((g) => ({
      id: g.id,
      name: g.name,
      sandbox: g.sandbox && process.env.NODE_ENV !== 'production',
      minAmountToman: g.minAmountToman,
    }));

  return {
    subscription,
    activePlan,
    availablePlans: adminConfig.plans.filter((p) => p.active),
    enabledGateways,
    vatPercentage: adminConfig.platform.vatPercentage,
    invoicePrefix: adminConfig.platform.invoicePrefix,
    usage: {
      warningThresholdPct: adminConfig.platform.quotaWarningThresholdPct,
      todayTokens,
      todayRequests,
      tokenLimit: limits.tokenLimit,
      requestLimit: limits.requestLimit,
      remainingTokens: Math.max(0, limits.tokenLimit - todayTokens),
      remainingRequests: Math.max(0, limits.requestLimit - todayRequests),
      customTokenLimit: limits.customTokenLimit,
      customRequestLimit: limits.customRequestLimit,
      resetUtc: getNextUtcResetIso(now),
      last7DaysTokens,
      last7DaysRequests,
      allTimeTokens,
      allTimeInputTokens,
      allTimeOutputTokens,
      allTimeRequests,
      allTimeQuotaUnits,
      lastUsedAt,
      favoriteModelId,
      last7Days,
      byModel,
      recentLogs,
    },
    financial: {
      ...finRollup,
      purchases: userPurchases,
    },
    operational,
  };
}

export function reserveUsage(params: {
  userId: string;
  chatId: string;
  chatTitle: string;
  modelId: string;
  estimatedInputTokens: number;
  reservedOutputTokens: number;
  customerCostToman?: number;
  customerTaxToman?: number;
  quotaMultiplier: number;
}): { ok: true; recordId: string } | { ok: false; error: string } {
  const store = readUsageStore(true);
  const todayKey = toUtcDateKey(new Date());
  const limits = getEffectiveLimitsForUser(params.userId);

  let todayTokens = 0;
  let todayRequests = 0;
  for (const entry of store.entries) {
    if (entry.userId === params.userId && toUtcDateKey(entry.timestamp) === todayKey) {
      todayTokens += Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
      todayRequests += 1;
    }
  }

  if (todayRequests >= limits.requestLimit) {
    return {
      ok: false,
      error: `سقف روزانه درخواست‌ها (${limits.requestLimit}) تکمیل شده است. بازنشانی ساعت ۰۰:۰۰ UTC انجام می‌شود.`,
    };
  }
  if (todayTokens + params.estimatedInputTokens + params.reservedOutputTokens > limits.tokenLimit) {
    return {
      ok: false,
      error: `سقف روزانه توکن‌ها (${limits.tokenLimit.toLocaleString('fa-IR')}) برای اجرای این درخواست کافی نیست.`,
    };
  }

  const recordId = `srv-${crypto.randomBytes(6).toString('hex')}`;
  const safeModelId = params.modelId;
  const inputTokens = Math.max(0, Math.floor(params.estimatedInputTokens));
  store.entries.push({
    id: recordId,
    userId: params.userId,
    timestamp: new Date().toISOString(),
    chatId: String(params.chatId || 'chat').slice(0, 80),
    chatTitle: String(params.chatTitle || 'گفت‌وگوی مقاله').slice(0, 120),
    modelId: safeModelId,
    inputTokens,
    outputTokens: params.reservedOutputTokens,
    customerCostToman: params.customerCostToman, customerTaxToman: params.customerTaxToman, accounting: 'reserved',
    quotaUnits:
      (inputTokens + params.reservedOutputTokens) * (Number.isFinite(params.quotaMultiplier) ? params.quotaMultiplier : 1),
    status: 'reserved',
  });
  writeUsageStore(store);
  return { ok: true, recordId };
}

export function finalizeUsage(
  recordId: string,
  inputTokens: number,
  outputTokens: number,
  quotaMultiplier: number,
  status: 'completed' | 'aborted' | 'error',
  financial?: { customerCostToman: number; customerTaxToman: number; accounting: 'reported' | 'unreported' },
): void {
  const store = readUsageStore();
  const idx = store.entries.findIndex((e) => e.id === recordId);
  if (idx === -1) return;
  const safeIn = Math.max(0, Math.floor(inputTokens));
  const safeOut = Math.max(0, Math.floor(outputTokens));
  const mult = Number.isFinite(quotaMultiplier) && quotaMultiplier > 0 ? quotaMultiplier : 1;
  store.entries[idx] = {
    ...store.entries[idx],
    inputTokens: safeIn,
    outputTokens: safeOut,
    quotaUnits: (safeIn + safeOut) * mult,
    ...financial,
    status,
  };
  writeUsageStore(store);
}

export function handleGetUsage(req: Request, res: Response): void {
  const user = (req as Request & { authUser?: { id: string } }).authUser;
  if (!user?.id) {
    res.status(401).json({ error: 'لطفاً وارد حساب کاربری خود شوید.' });
    return;
  }
  res.json(buildUserUsageSummary(user.id));
}
