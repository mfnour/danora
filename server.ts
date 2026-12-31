import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import {
  createUserByAdmin,
  deleteUserAccountByAdmin,
  handleAdminSetup,
  handleAuthStatus,
  handleGetCaptcha,
  handleGetMe,
  handleLogin,
  handleLogout,
  handleRegister,
  handleUpdateProfile,
  listAllPublicUsers,
  requireAdmin,
  requireAuth,
  revokeOtherUserSessions,
  revokeUserSessionsByAdmin,
  updateUserAdminFlags,
  type AuthenticatedRequest,
} from './serverAuth.ts';
import {
  buildAdminOverview,
  buildAdminUserDossier,
  buildUserServiceDesk,
  finalizeUsage,
  getEffectiveLimitsForUser,
  getUserTodayTotals,
  buildUserUsageSummary,
  reserveUsage,
  resetUserTodayUsage,
  updateGlobalQuotas,
  updateUserQuotaOverride,
} from './serverUsage.ts';
import {
  buildPurchasesCsv,
  deletePlanById,
  deleteUserAlertRule,
  GAPGPT_BASE_URL,
  isSupportedGapUrl,
  getActiveAlertsForUser,
  getGapGptApiKey,
  getEffectiveModelMultiplier,
  getModelPowerRankServer,
  getPaymentGatewaysPublic,
  getPublicPlatformConfig,
  isModelDisabledByAdmin,
  readAdminConfig,
  recordPurchase,
  resolveUserSubscriptionSummary,
  resolveActiveSubscriptionForUser,
  updateChatApiProvider,
  updatePaymentGateway,
  updatePlatformControlSettings,
  updatePurchaseStatus,
  upsertPlan,
  upsertUserAlertRule,
  upsertUserSubscription,
} from './serverAdminStore.ts';
import { handleGetWorkspace, handlePutWorkspace } from './serverWorkspace.ts';

import { AI_MODELS, DEFAULT_MODEL_ID, getModelConfig } from './src/data/defaults.ts';

import { costLedger, readCostPolicy, saveCostPolicy, resolveModelTariff, estimateInputLimit, monthlyUserBudget, calculateCost, parseProviderUsage, retailPrice, maxCostForRetailBudget, TAX_PERCENT, SERVICE_FEE_PERCENT, type ProviderUsage } from './serverCostGuard.ts';

import { getGapPricing, tokenPriceFor } from './serverGapPricing.ts';
import { getExchangeQuote, effectiveTomanPerUsd } from './serverExchangeRate.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Strict JSON body limit to handle reasonable base64 attachments safely
app.use(express.json({ limit: '25mb' }));

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_DOC_MIMES = new Set(['application/pdf']);

function buildMarkdownTable(rows: unknown[][]): string {
  const cleaned = rows
    .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== ''))
    .slice(0, 120);
  if (cleaned.length === 0) return '';
  const maxCols = Math.min(20, Math.max(...cleaned.map((r) => r.length)));
  const norm = (row: unknown[]) =>
    Array.from({ length: maxCols }, (_, i) =>
      String(row[i] ?? '')
        .replace(/\|/g, '\\|')
        .replace(/\r?\n/g, ' ')
        .trim(),
    );
  const header = norm(cleaned[0]);
  const sep = header.map(() => '---');
  const lines = [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...cleaned.slice(1).map((r) => `| ${norm(r).join(' | ')} |`),
  ];
  return lines.join('\n');
}

function sanitizeFileName(name: string): string {
  return path.basename(String(name || 'file')).slice(0, 160);
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  const provider = readAdminConfig().providers.find(p => p.id === 'gapgpt');
  const hasKey = Boolean(getGapGptApiKey());
  res.json({ ok: true, hasKey, gapGptConfigured: Boolean(provider?.enabled && hasKey && isSupportedGapUrl(provider.baseUrl)) });
});

// Public platform config & active user alerts
app.get('/api/platform/config', (_req: Request, res: Response) => {
  res.json(getPublicPlatformConfig());
});

// Proxy endpoint for GapGPT pricing API with daily in-memory cache and robust fallback
// Prices are live USD/1M token rates from the same official source used for billing.
app.get('/api/models/pricing', async (_req: Request, res: Response) => {
  try {
    const [snapshot, exchange] = await Promise.all([getGapPricing(), getExchangeQuote()]);
    let policy: ReturnType<typeof readCostPolicy> | undefined;
    try { policy = readCostPolicy(); } catch { /* Quotes are viewable before AI is enabled. */ }
    const fxToman = effectiveTomanPerUsd(exchange, policy?.fxSafetyMarginPct ?? 10, policy?.tomanPerUsd);
    const data = snapshot.data.map(row => {
      let inputTomanPerMillion: number | null = null, outputTomanPerMillion: number | null = null;
      try {
        const rate = tokenPriceFor(snapshot.data, row.model_name);
        if (policy) {
          const tariff = policy.models[row.model_name];
          if (tariff && Date.parse(tariff.validUntil) <= Date.now()) throw new Error('expired policy');
          inputTomanPerMillion = Math.max(Math.ceil(rate.inputUsd * fxToman), tariff?.inputTomanPerMillion ?? 0);
          outputTomanPerMillion = Math.max(Math.ceil(rate.outputUsd * fxToman), tariff?.outputTomanPerMillion ?? 0);
        } else {
          inputTomanPerMillion = Math.ceil(rate.inputUsd * fxToman);
          outputTomanPerMillion = Math.ceil(rate.outputUsd * fxToman);
        }
      } catch { /* Only valid token rates receive a toman quote. */ }
      const input = inputTomanPerMillion === null ? null : retailPrice(inputTomanPerMillion);
      const output = outputTomanPerMillion === null ? null : retailPrice(outputTomanPerMillion);
      const { input_token_price: _inputUsd, output_token_price: _outputUsd, cached_input_price: _cachedUsd, ...publicRow } = row;
      return { ...publicRow, inputTomanPerMillion: input?.totalToman ?? null, outputTomanPerMillion: output?.totalToman ?? null,
        inputPreTaxToman: input?.preTaxToman ?? null, outputPreTaxToman: output?.preTaxToman ?? null,
        inputTaxToman: input?.taxToman ?? null, outputTaxToman: output?.taxToman ?? null };

    });
    res.json({ data, currency: 'USD', tokenQuoteCurrency: 'TOMAN', tokenUnit: 1000000, fetchedAt: new Date(snapshot.fetchedAt).toISOString(),
      exchange: { buyToman: exchange.buyToman, lastToman: exchange.lastToman, fetchedAt: exchange.fetchedAt, source: exchange.source },
      budgetConfigured: Boolean(policy), taxPct: TAX_PERCENT });
  } catch {
    res.status(503).json({ error: 'تعرفه رسمی GapGPT در دسترس نیست؛ قیمت جایگزین تخمینی نمایش داده نمی‌شود.' });
  }
});

app.get('/api/models/quote', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.query.modelId || '');
    const model = AI_MODELS.find(m => m.id === id);
    const user = req.authUser!;
    const summary = user.subscriptionSummary ?? resolveUserSubscriptionSummary(user);
    if (!model || isModelDisabledByAdmin(id) || (user.role !== 'admin' && model.powerRank > summary.allowedPowerRank)) {
      res.status(403).json({ error: 'مدل در اشتراک فعلی فعال نیست.' }); return;
    }
    const tariff = await resolveModelTariff(readCostPolicy(), model.apiModel);
    res.json({ modelId: id, input: retailPrice(tariff.inputTomanPerMillion), output: retailPrice(tariff.outputTomanPerMillion),
      taxPct: TAX_PERCENT, validUntil: tariff.validUntil, tokenUnit: 1000000 });
  } catch { res.status(503).json({ error: 'تعرفه معتبر این مدل در دسترس نیست.' }); }
});

app.get('/api/alerts/active', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد شوید.' });
    return;
  }
  const { todayTokens, todayRequests } = getUserTodayTotals(user.id);
  const limits = getEffectiveLimitsForUser(user.id);
  const alerts = getActiveAlertsForUser({
    userId: user.id,
    accountType: user.accountType,
    todayTokens,
    tokenLimit: limits.tokenLimit,
    todayRequests,
    requestLimit: limits.requestLimit,
  });
  res.json({ alerts });
});

// Authentication routes
app.get('/api/auth/status', handleAuthStatus);
app.get('/api/auth/captcha', handleGetCaptcha);
app.post('/api/auth/admin/setup', handleAdminSetup);
app.post('/api/auth/register', (req: Request, res: Response) => {
  const cfg = readAdminConfig();
  if (!cfg.platform.allowRegistration) {
    res.status(403).json({
      error: 'ثبت‌نام کاربر جدید موقتاً توسط مدیر سیستم متوقف شده است.',
    });
    return;
  }
  void handleRegister(req, res);
});
app.post('/api/auth/login', handleLogin);
app.get('/api/auth/me', requireAuth, handleGetMe);
app.put('/api/auth/profile', requireAuth, handleUpdateProfile);
app.post('/api/auth/logout', requireAuth, handleLogout);

// Server-side usage ledger & daily quota summary
app.get('/api/usage', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  const usage = buildUserUsageSummary(user.id);
  let aiBudget: Record<string, unknown> = { configured: false };
  try {
    const policy = readCostPolicy();
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const budgetToman = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    aiBudget = { configured: true, budgetToman, spentOrReservedToman: totals.userSpentToman,
      remainingToman: Math.max(0, budgetToman - totals.userSpentToman), windowDays: 30, unreportedCount: totals.unreportedUserCount };
  } catch { /* Other non-billable workspace features are still usable. */ }
  res.json({ ...usage, aiBudget, subscriptionSummary: user.subscriptionSummary ?? resolveUserSubscriptionSummary(user) });
});
app.get('/api/usage/ai-budget', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const policy = readCostPolicy();
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const budgetToman = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    res.json({ budgetToman, spentOrReservedToman: totals.userSpentToman, remainingToman: Math.max(0, budgetToman - totals.userSpentToman), windowDays: 30, unreportedCount: totals.unreportedUserCount });
  } catch { res.status(503).json({ error: 'سیاست بودجه AI تنظیم نشده یا دفتر هزینه در دسترس نیست.' }); }
});
app.get('/api/admin/ai-costs', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  let policy: ReturnType<typeof readCostPolicy> | null = null;
  try { policy = readCostPolicy(); } catch { /* Show setup control. */ }
  let exchange: Record<string, unknown> | null = null;
  try {
    const q = await getExchangeQuote();
    exchange = { ...q, effectiveTomanPerUsd: effectiveTomanPerUsd(q, policy?.fxSafetyMarginPct ?? 10, policy?.tomanPerUsd) };
  } catch { /* Unavailable quotes never authorize model calls. */ }
  try {
    const totals = costLedger.summary('');
    res.json({ configured: Boolean(policy), policy, exchange, globalBudgetToman: policy?.globalBudgetToman ?? 0,
      globalSpentOrReservedToman: totals.globalSpentToman, unreportedCount: totals.unreportedCount, windowDays: 30, customerTotalToman: totals.customerTotalToman, serviceFeePct: SERVICE_FEE_PERCENT, taxPct: TAX_PERCENT });
  } catch { res.status(503).json({ error: 'دفتر هزینه در دسترس نیست؛ درخواست مدل متوقف است.' }); }
});
app.put('/api/admin/ai-cost-policy', requireAuth, requireAdmin, (req: Request, res: Response) => {
  try {
    const policy = saveCostPolicy(req.body);
    res.json({ policy });
  } catch {
    res.status(400).json({ error: 'بودجه، ضریب درآمد، سقف توکن یا تعرفه اختصاصی نامعتبر است.' });
  }
});


// User Service Desk (strictly scoped to authenticated user's own account)
app.get('/api/account/service-desk', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد شوید.' });
    return;
  }
  res.json(buildUserServiceDesk(user.id));
});

app.post('/api/account/sessions/revoke-others', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد شوید.' });
    return;
  }
  const removed = revokeOtherUserSessions(user.id, req.authRawToken);
  res.json({ ok: true, removed, serviceDesk: buildUserServiceDesk(user.id) });
});

app.post('/api/account/purchases', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد شوید.' });
    return;
  }
  const planId = String(req.body?.planId || '').trim();
  const gatewayId = String(req.body?.gatewayId || '').trim() as
    | 'zarinpal'
    | 'zibal'
    | 'idpay'
    | 'payping'
    | 'stripe';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : '';
  const wantSandboxComplete = req.body?.completeSandbox === true;

  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(400).json({ error: 'پلن انتخاب‌شده فعال یا معتبر نیست.' });
    return;
  }

  if (plan.priceToman <= 0) {
    const subRes = upsertUserSubscription({
      userId: user.id,
      planId: plan.id,
      status: 'active',
      note: note || 'فعال‌سازی پلن پایه رایگان',
    });
    if (!subRes.ok) {
      res.status(400).json({ error: subRes.error });
      return;
    }
    const refreshedUser = {
      ...user,
      subscriptionSummary: resolveUserSubscriptionSummary(user),
    };
    res.status(200).json({
      purchase: null,
      serviceDesk: buildUserServiceDesk(user.id),
      user: refreshedUser,
    });
    return;
  }

  const gateway = getPaymentGatewaysPublic().find((g) => g.id === gatewayId && g.enabled);
  if (!gateway) {
    res.status(400).json({ error: 'درگاه پرداخت انتخاب‌شده در حال حاضر فعال نیست.' });
    return;
  }
  if (plan.priceToman < gateway.minAmountToman) {
    res.status(400).json({
      error: `حداقل مبلغ قابل پردازش در ${gateway.name} برابر ${gateway.minAmountToman.toLocaleString('fa-IR')} تومان است.`,
    });
    return;
  }

  if (wantSandboxComplete && (process.env.NODE_ENV === 'production' || !gateway.sandbox)) {
    res.status(400).json({ error: 'فعال‌سازی آزمایشی در این محیط مجاز نیست.' });
    return;
  }
  const isInstantSandbox = wantSandboxComplete;
  const result = recordPurchase({
    userId: user.id,
    userName: user.name,
    userIdentifier: user.username || user.email || user.id,
    planId: plan.id,
    amountToman: plan.priceToman,
    gatewayId: gateway.id,
    status: isInstantSandbox ? 'paid' : 'pending',
    note:
      note ||
      (isInstantSandbox
        ? `پرداخت موفق آزمایشی (${gateway.name})`
        : `سفارش کاربر از صفحه اشتراک‌ها (${gateway.sandbox ? 'درگاه آزمایشی' : 'درگاه بانکی'})`),
  });

  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }

  const refreshedUser = {
    ...user,
    subscriptionSummary: resolveUserSubscriptionSummary(user),
  };
  res.status(201).json({
    purchase: result.purchase,
    serviceDesk: buildUserServiceDesk(user.id),
    user: refreshedUser,
  });
});

// Per-user server workspace persistence
app.get('/api/workspace', requireAuth, handleGetWorkspace);
app.put('/api/workspace', requireAuth, handlePutWorkspace);

// Admin dashboard & modular control endpoints (exclusively for /admin)
app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: Request, res: Response) => {
  res.json(buildAdminOverview());
});

app.put('/api/admin/quotas/global', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const tokenLimit = Number(req.body?.globalTokenLimit);
  const requestLimit = Number(req.body?.globalRequestLimit);
  if (!Number.isFinite(tokenLimit) || tokenLimit < 1000 || !Number.isFinite(requestLimit) || requestLimit < 1) {
    res.status(400).json({ error: 'مقادیر سقف توکن و درخواست معتبر نیستند.' });
    return;
  }
  const updated = updateGlobalQuotas(tokenLimit, requestLimit);
  updatePlatformControlSettings({
    defaultAccountQuotaTokens: updated.globalTokenLimit,
    defaultAccountQuotaRequests: updated.globalRequestLimit,
  });
  res.json(buildAdminOverview());
});

app.put('/api/admin/platform', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const updated = updatePlatformControlSettings(req.body || {});
  if (
    typeof req.body?.defaultAccountQuotaTokens === 'number' ||
    typeof req.body?.defaultAccountQuotaRequests === 'number'
  ) {
    updateGlobalQuotas(updated.defaultAccountQuotaTokens, updated.defaultAccountQuotaRequests);
  }
  res.json(buildAdminOverview());
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const created = await createUserByAdmin({
    name: String(req.body?.name || ''),
    identifier: String(req.body?.identifier || ''),
    password: String(req.body?.password || ''),
    role: req.body?.role === 'admin' ? 'admin' : 'user',
    accountType: req.body?.accountType === 'researcher' ? 'researcher' : 'student',
    profile: req.body?.profile,
  });
  if (!created.ok) {
    res.status(created.status).json({ error: created.error });
    return;
  }
  res.status(201).json({ user: created.user, overview: buildAdminOverview() });
});

app.put('/api/admin/users/:userId', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  if (!targetUserId) {
    res.status(400).json({ error: 'شناسه کاربر نامعتبر است.' });
    return;
  }
  if (targetUserId === req.authUser?.id && (req.body?.disabled === true || req.body?.role === 'user')) {
    res.status(400).json({ error: 'نمی‌توانید حساب مدیر فعلی خود را غیرفعال یا محدود کنید.' });
    return;
  }
  if (
    req.body?.role === 'admin' ||
    req.body?.role === 'user' ||
    typeof req.body?.disabled === 'boolean' ||
    req.body?.accountType === 'student' ||
    req.body?.accountType === 'researcher' ||
    typeof req.body?.name === 'string' ||
    (req.body?.profile && typeof req.body.profile === 'object')
  ) {
    const flagRes = updateUserAdminFlags(targetUserId, {
      role: req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : undefined,
      disabled: typeof req.body?.disabled === 'boolean' ? req.body.disabled : undefined,
      accountType:
        req.body?.accountType === 'student' || req.body?.accountType === 'researcher'
          ? req.body.accountType
          : undefined,
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      profile: req.body?.profile && typeof req.body.profile === 'object' ? req.body.profile : undefined,
    });
    if (!flagRes.ok) {
      res.status(flagRes.status).json({ error: flagRes.error });
      return;
    }
  }
  if ('customTokenLimit' in (req.body || {}) || 'customRequestLimit' in (req.body || {})) {
    const tLim = req.body.customTokenLimit === null || req.body.customTokenLimit === '' ? null : Number(req.body.customTokenLimit);
    const rLim = req.body.customRequestLimit === null || req.body.customRequestLimit === '' ? null : Number(req.body.customRequestLimit);
    updateUserQuotaOverride(
      targetUserId,
      tLim !== null && Number.isFinite(tLim) ? tLim : null,
      rLim !== null && Number.isFinite(rLim) ? rLim : null,
    );
  }
  res.json(buildAdminOverview());
});

app.post('/api/admin/users/:userId/revoke-sessions', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  const result = revokeUserSessionsByAdmin(targetUserId);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});

app.delete('/api/admin/users/:userId', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  const result = deleteUserAccountByAdmin(targetUserId, req.authUser?.id || '');
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});

app.post('/api/admin/users/:userId/reset-usage', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  if (!targetUserId) {
    res.status(400).json({ error: 'شناسه کاربر نامعتبر است.' });
    return;
  }
  const removed = resetUserTodayUsage(targetUserId);
  res.json({ ok: true, removed, overview: buildAdminOverview() });
});

app.get('/api/admin/users/:userId/dossier', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  const dossier = buildAdminUserDossier(targetUserId);
  if (!dossier) {
    res.status(404).json({ error: 'پرونده کاربر مورد نظر یافت نشد.' });
    return;
  }
  res.json(dossier);
});

// Subscription Plans & User Subscriptions
app.post('/api/admin/plans', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = upsertPlan({ ...(req.body || {}), id: undefined });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ plan: result.plan, overview: buildAdminOverview() });
});

app.put('/api/admin/plans/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = upsertPlan({ ...(req.body || {}), id: String(req.params.id || '') });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan, overview: buildAdminOverview() });
});

app.delete('/api/admin/plans/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = deletePlanById(String(req.params.id || ''));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});

app.put('/api/admin/subscriptions/:userId', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const targetUserId = String(req.params.userId || '');
  const result = upsertUserSubscription({
    userId: targetUserId,
    planId: String(req.body?.planId || ''),
    status: req.body?.status,
    expiresAt: req.body?.expiresAt,
    autoRenew: req.body?.autoRenew,
    note: req.body?.note,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ subscription: result.subscription, overview: buildAdminOverview() });
});

// Purchases & Invoices
app.post('/api/admin/purchases', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const userId = String(req.body?.userId || '');
  const user = listAllPublicUsers().find((u) => u.id === userId);
  if (!user) {
    res.status(404).json({ error: 'کاربر انتخاب‌شده یافت نشد.' });
    return;
  }
  const result = recordPurchase({
    userId: user.id,
    userName: user.name,
    userIdentifier: user.username || user.email || user.id,
    planId: String(req.body?.planId || ''),
    amountToman: typeof req.body?.amountToman === 'number' ? req.body.amountToman : undefined,
    gatewayId: req.body?.gatewayId,
    trackingCode: req.body?.trackingCode,
    status: req.body?.status,
    note: req.body?.note,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ purchase: result.purchase, overview: buildAdminOverview() });
});

app.put('/api/admin/purchases/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const status = req.body?.status;
  if (status !== 'paid' && status !== 'pending' && status !== 'failed' && status !== 'refunded') {
    res.status(400).json({ error: 'وضعیت تراکنش معتبر نیست.' });
    return;
  }
  const result = updatePurchaseStatus(String(req.params.id || ''), status, req.body?.note);
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ purchase: result.purchase, overview: buildAdminOverview() });
});

app.get('/api/admin/purchases/export.csv', requireAuth, requireAdmin, (_req: Request, res: Response) => {
  const cfg = readAdminConfig();
  const csv = buildPurchasesCsv(cfg.purchases);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="chat-article-purchases.csv"');
  res.send(csv);
});

// AI Chat Providers & Encrypted Keys (GapGPT only)
app.put('/api/admin/providers/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const rawId = String(req.params.id || '').trim().toLowerCase();
  if (rawId !== 'gapgpt') {
    res.status(400).json({ error: 'تنها درگاه GapGPT برای مدل‌های هوش مصنوعی پشتیبانی می‌شود.' });
    return;
  }
  const result = updateChatApiProvider('gapgpt', {
    baseUrl: req.body?.baseUrl,
    enabled: req.body?.enabled,
    isDefault: true,
    priority: 1,
    notes: req.body?.notes,
    apiKey: req.body?.apiKey,
    clearSecret: req.body?.clearSecret,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ provider: result.provider, overview: buildAdminOverview() });
});

// Payment Gateways & Encrypted Merchant/Webhook Keys
app.put('/api/admin/gateways/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const gatewayId = String(req.params.id || '') as 'zarinpal' | 'zibal' | 'idpay' | 'payping' | 'stripe';
  const result = updatePaymentGateway(gatewayId, {
    enabled: req.body?.enabled,
    sandbox: req.body?.sandbox,
    callbackPath: req.body?.callbackPath,
    commissionPct: req.body?.commissionPct,
    minAmountToman: req.body?.minAmountToman,
    notes: req.body?.notes,
    merchantSecret: req.body?.merchantSecret,
    webhookSecret: req.body?.webhookSecret,
    clearSecrets: req.body?.clearSecrets,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ gateway: result.gateway, overview: buildAdminOverview() });
});

// Targeted User Alerts & Warnings
app.post('/api/admin/alerts', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = upsertUserAlertRule({ ...(req.body || {}), id: undefined });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ alert: result.alert, overview: buildAdminOverview() });
});

app.put('/api/admin/alerts/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = upsertUserAlertRule({ ...(req.body || {}), id: String(req.params.id || '') });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ alert: result.alert, overview: buildAdminOverview() });
});

app.delete('/api/admin/alerts/:id', requireAuth, requireAdmin, (req: Request, res: Response) => {
  const result = deleteUserAlertRule(String(req.params.id || ''));
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});

// Real CrossRef DOI / bibliographic verification endpoint
app.post('/api/citations/verify', requireAuth, async (req: Request, res: Response) => {
  const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 12) : [];
  if (entries.length === 0) {
    res.status(400).json({ error: 'منبعی برای بررسی ارسال نشده است.' });
    return;
  }

  const doiRe = /\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i;

  const verifyOne = async (rawInput: unknown) => {
    const raw = String(rawInput || '').trim().slice(0, 1000);
    if (!raw) return { raw: '', status: 'error', message: 'مدخل خالی' };
    const doiMatch = raw.match(doiRe);
    const doi = doiMatch ? doiMatch[1].replace(/[.,;)\]]+$/, '') : undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const headers = { 'User-Agent': 'ChatArticleResearchWorkspace/1.0 (mailto:research@example.org)' };
      const url = doi
        ? `https://api.crossref.org/works/${encodeURIComponent(doi)}`
        : `https://api.crossref.org/works?rows=1&query.bibliographic=${encodeURIComponent(raw.slice(0, 260))}`;
      const crRes = await fetch(url, { headers, signal: controller.signal });
      if (crRes.status === 404) {
        return { raw, status: 'not_found', doi, message: 'در CrossRef یافت نشد.' };
      }
      if (!crRes.ok) {
        return { raw, status: 'error', doi, message: `پاسخ نامعتبر CrossRef (${crRes.status})` };
      }
      const data = (await crRes.json()) as {
        message?: {
          items?: Array<Record<string, unknown>>;
          DOI?: string;
          title?: string[];
          author?: Array<{ family?: string; given?: string }>;
          issued?: { 'date-parts'?: number[][] };
          'container-title'?: string[];
          volume?: string;
          issue?: string;
          page?: string;
          URL?: string;
        };
      };
      const item = doi ? data.message : data.message?.items?.[0];
      if (!item || !item.DOI) {
        return { raw, status: 'not_found', message: 'تطبیق معتبری در CrossRef یافت نشد.' };
      }
      const title = Array.isArray(item.title) ? String(item.title[0] || '') : '';
      const authors = Array.isArray(item.author)
        ? (item.author as Array<{ family?: string; given?: string }>)
            .slice(0, 8)
            .map((a) => [a.family, a.given ? `${a.given[0]}.` : ''].filter(Boolean).join(', '))
            .filter(Boolean)
        : [];
      const issued = item.issued as { 'date-parts'?: number[][] } | undefined;
      const year = issued?.['date-parts']?.[0]?.[0];
      const journalArr = item['container-title'] as string[] | undefined;

      return {
        raw,
        status: doi && String(item.DOI).toLowerCase() === doi.toLowerCase() ? 'verified' : 'candidate',
        doi: String(item.DOI),
        title,
        authors,
        year: typeof year === 'number' ? year : undefined,
        journal: Array.isArray(journalArr) ? String(journalArr[0] || '') : '',
        volume: item.volume ? String(item.volume) : '',
        issue: item.issue ? String(item.issue) : '',
        pages: item.page ? String(item.page) : '',
        url: item.URL ? String(item.URL) : `https://doi.org/${String(item.DOI)}`,
      };
    } catch {
      return {
        raw,
        status: 'error',
        doi,
        message: 'خطا یا اتمام زمان در اتصال به CrossRef.',
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const results = await Promise.all(entries.map((entry: unknown) => verifyOne(entry)));
  res.json({ results });
});

// All billable model calls share the same server-owned budget and reservation policy.
async function reserveModelCall(req: AuthenticatedRequest, res: Response, options: {
  displayModelId: string; model: string; systemInstruction: string;
  inputSteps: Array<Record<string, unknown>>; chatId: string; chatTitle: string;
}) {
  const user = req.authUser;
  if (!user) { res.status(401).json({ error: 'ابتدا وارد شوید.' }); return null; }
  const summary = user.subscriptionSummary ?? resolveUserSubscriptionSummary(user);
  if (user.role !== 'admin' && getModelPowerRankServer(options.displayModelId) > summary.allowedPowerRank) {
    res.status(403).json({ error: 'این مدل در اشتراک فعلی شما فعال نیست.' }); return null;
  }
  let costReservation: ReturnType<typeof costLedger.reserve> | undefined;
  try {
    const policy = readCostPolicy();
    const tariff = await resolveModelTariff(policy, options.model);
    if (res.destroyed || req.aborted) return null;
    const inputLimit = estimateInputLimit(options.systemInstruction, options.inputSteps, tariff);
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const userBudget = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    const limits = getEffectiveLimitsForUser(user.id, user.accountType);
    const today = getUserTodayTotals(user.id);
    const remainingMoney = Math.min(policy.globalBudgetToman - totals.globalSpentToman, maxCostForRetailBudget(userBudget - totals.userSpentToman));
    const inputCost = calculateCost(tariff, inputLimit, 0);
    const affordableOutput = Math.floor(Math.max(0, remainingMoney - inputCost) * 1_000_000 / tariff.outputTomanPerMillion);
    const outputLimit = Math.min(tariff.maxOutputTokens, affordableOutput, limits.tokenLimit - today.todayTokens - inputLimit);
    if (outputLimit < 1) {
      res.status(429).json({ error: 'بودجه مالی یا سهمیه روزانه برای ورودی و پاسخ این درخواست کافی نیست.' }); return null;
    }
    costReservation = costLedger.reserve({
      userId: user.id, model: options.model, tariff, inputLimit, outputLimit,
      globalBudgetToman: policy.globalBudgetToman, userBudgetToman: userBudget,
    });
    const quotaMultiplier = getEffectiveModelMultiplier(options.displayModelId, getModelConfig(options.displayModelId).quotaMultiplier);
    const retailReserved = retailPrice(costReservation.reservedToman);
    const usage = reserveUsage({
      customerCostToman: retailReserved.totalToman, customerTaxToman: retailReserved.taxToman,
      userId: user.id, chatId: options.chatId, chatTitle: options.chatTitle,
      modelId: options.displayModelId, estimatedInputTokens: inputLimit, reservedOutputTokens: outputLimit, quotaMultiplier,
    });
    if (!usage.ok) {
      costLedger.cancelUnsent(costReservation.id);
      res.status(429).json({ error: usage.error }); return null;
    }
    const costId = costReservation.id;
    let settled = false;
    return {
      outputLimit,
      settle(status: 'completed' | 'aborted' | 'error', reported?: ProviderUsage) {
        if (settled) return;
        // Leave the budget held on an I/O failure. Never substitute zero for unknown provider usage.
        const cost = costLedger.settle(costId, reported);
        settled = true;
        const inputTokens = cost.usage?.inputTokens ?? inputLimit;
        const outputTokens = cost.usage?.outputTokens ?? outputLimit;
        const retail = retailPrice(cost.chargedToman);
        const accounting = cost.state === 'reported' ? 'reported' : 'unreported';
        finalizeUsage(usage.recordId, inputTokens, outputTokens, quotaMultiplier, status, { customerCostToman: retail.totalToman, customerTaxToman: retail.taxToman, accounting });
        return { inputTokens, outputTokens, accounting, chargedToman: retail.totalToman, taxToman: retail.taxToman };
      }
    };
  } catch (err) {
    if (costReservation) {
      try { costLedger.cancelUnsent(costReservation.id); } catch { /* Fail closed, retaining the reservation. */ }
    }
    console.error('AI cost preflight failed:', err instanceof Error ? err.message : 'Unknown error');
    res.status(503).json({ error: 'مدل به‌دلیل نبود تعرفه یا نرخ تتر معتبر، محدودیت ورودی یا خطای دفتر هزینه موقتاً قابل استفاده نیست.' });
    return null;
  }
}

// One-click AI assistant for Analysis Tools & Paper Builder
app.post('/api/article/assist', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const adminCfg = readAdminConfig();
  if (adminCfg.platform.maintenanceMode && req.authUser?.role !== 'admin') {
    res.status(503).json({ error: adminCfg.platform.maintenanceMessage });
    return;
  }

  const mode = String(req.body?.mode || 'fix_issues');
  const text = String(req.body?.text || '').slice(0, 40000);
  const style = String(req.body?.style || 'APA 7th').slice(0, 40);
  const sectionHeading = String(req.body?.sectionHeading || '').slice(0, 120);
  const journalName = String(req.body?.journalName || '').slice(0, 120);
  const evaluationContext = String(req.body?.evaluationContext || '').trim().slice(0, 1200);

  if (!text.trim() && mode !== 'write_section') {
    res.status(400).json({ error: 'متنی برای پردازش ارسال نشده است.' });
    return;
  }

  const userSummary = req.authUser?.subscriptionSummary ?? (req.authUser ? resolveUserSubscriptionSummary(req.authUser) : undefined);
  const maxRank = req.authUser?.role === 'admin' ? 5 : userSummary?.allowedPowerRank ?? 1;
  const preferredModelId = mode === 'peer_review' ? 'gpt-6-1-terra' : 'claude-haiku-5-5';
  const modelId = [preferredModelId, ...AI_MODELS.filter(m => m.powerRank <= maxRank).sort((a,b) => b.powerRank - a.powerRank).map(m => m.id)]
    .find(id => getModelPowerRankServer(id) <= maxRank && !isModelDisabledByAdmin(id));
  if (!modelId || isModelDisabledByAdmin(modelId)) {
    res.status(403).json({ error: 'مدل دستیار مقاله توسط مدیر سیستم غیرفعال شده است.' });
    return;
  }
  const gapGptApiKey = requireGapGptKey(adminCfg, res);
  if (!gapGptApiKey) return;

  const contextBlock = evaluationContext
    ? `\n\nمشخصات تنظیم‌شده ارزیابی:\n${evaluationContext}\n`
    : '';

  let prompt = '';
  let systemInstruction =
    'تو یک ویراستار و داور متخصص مقالات علمی هستی. هرگز عدد، آمار، نام نویسنده یا منبع جعلی نساز. خروجی را تمیز و بدون مقدمه‌چینی اضافی ارائه بده.';

  if (mode === 'format_citations') {
    prompt = `فهرست منابع زیر را دقیقاً مطابق شیوه‌نامه ${style} بازآرایی و یکدست کن. هیچ منبع، سال یا DOI جدیدی اختراع نکن و فقط موارد موجود را اصلاح کن:\n\n${text}`;
  } else if (mode === 'peer_review') {
    prompt = `متن زیر را مانند یک داور علمی${journalName ? ` برای مجله ${journalName}` : ''} دقیقاً بر اساس تنظیمات ارزیابی زیر بررسی کن.${contextBlock}\nخروجی را با بخش‌های «ارزیابی کلی و انطباق با نوع پژوهش»، «ایرادهای اساسی (Major)»، «ایرادهای جزئی (Minor)» و «چک‌لیست عملی اصلاح» ارائه بده:\n\n${text}`;
  } else if (mode === 'write_section') {
    prompt = `برای بخش «${sectionHeading || 'بخش مقاله'}»${journalName ? ` متناسب با مجله ${journalName}` : ''} یک پیش‌نویس علمی و استاندارد با حفظ داده‌های ارائه‌شده بنویس. برای داده‌های مفقود از [مقدار] استفاده کن.${contextBlock}\nمتن فعلی / زمینه مقاله:\n${text}`;
  } else {
    prompt = `متن زیر را از نظر لحن علمی، وضوح جملات، نیم‌فاصله و ویراستاری فارسی/انگلیسی مطابق تنظیمات ارزیابی زیر اصلاح کن.${contextBlock}ادعاها، اعداد و ارجاع‌ها را تغییر نده و فقط نسخه اصلاح‌شده کامل را برگردان:\n\n${text}`;
  }

  const model = GAPGPT_CHAT_MODELS.get(modelId);
  if (!model) { res.status(400).json({ error: 'مدل دستیار مقاله در فهرست مدل‌های فعال نیست.' }); return; }
  const input = [{ type: 'user_input', content: [{ type: 'text', text: prompt }] }];
  const guard = await reserveModelCall(req, res, {
    displayModelId: modelId, model, systemInstruction, inputSteps: input,
    chatId: `assist-${mode}`, chatTitle: mode === 'peer_review' ? 'گزارش داوری AI' : 'دستیار مقاله',
  });
  if (!guard) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  let reported: ProviderUsage | undefined;
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });
  try {
    let output = '';
    for await (const delta of streamGapGptChat(gapGptApiKey, model, systemInstruction, input, guard.outputLimit,
      usage => { reported = usage; }, controller.signal)) {
      output += delta;
    }
    const usage = guard.settle('completed', reported);
    if (!res.destroyed) res.json({ result: output.trim(), usage });
  } catch {
    try { guard.settle(controller.signal.aborted ? 'aborted' : 'error', reported); } catch (err) { console.error('AI cost settlement failed', err); }
    if (!res.destroyed) res.status(502).json({ error: 'خطا در اجرای دستیار هوش مصنوعی؛ تلاش مجدد خودکار انجام نشد.' });
  } finally {
    clearTimeout(timer);
  }
});

// Parse Word (.docx), Excel (.xlsx/.xls/.csv), and plain text/markdown notes safely
app.post('/api/files/parse', requireAuth, async (req: Request, res: Response) => {
  try {
    const rawName = sanitizeFileName(req.body?.name);
    const mimeType = String(req.body?.mimeType || '').toLowerCase();
    const base64Data = String(req.body?.data || '');

    if (!base64Data) {
      res.status(400).json({ error: 'داده فایل ارسال نشده است.' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.byteLength > 15 * 1024 * 1024) {
      res.status(413).json({ error: 'حجم فایل بیشتر از ۱۵ مگابایت است.' });
      return;
    }

    const ext = path.extname(rawName).toLowerCase();

    if (
      ext === '.docx' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value.trim().slice(0, 120000);
      res.json({
        name: rawName,
        kind: 'document',
        extractedText: text || 'متنی از این فایل Word استخراج نشد.',
      });
      return;
    }

    if (
      ext === '.xlsx' ||
      ext === '.xls' ||
      ext === '.csv' ||
      mimeType.includes('spreadsheet') ||
      mimeType === 'application/vnd.ms-excel' ||
      mimeType === 'text/csv'
    ) {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetSections: string[] = [];
      for (const sheetName of workbook.SheetNames.slice(0, 6)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        const md = buildMarkdownTable(rows);
        if (md) {
          sheetSections.push(`### برگه: ${sheetName}\n\n${md}`);
        }
      }
      const extractedText = sheetSections.join('\n\n').slice(0, 120000);
      res.json({
        name: rawName,
        kind: 'spreadsheet',
        extractedText: extractedText || 'جدولی در فایل اکسل یافت نشد.',
      });
      return;
    }

    if (
      ext === '.txt' ||
      ext === '.md' ||
      ext === '.markdown' ||
      ext === '.json' ||
      ext === '.rtf' ||
      ext === '.tex' ||
      mimeType.startsWith('text/')
    ) {
      const text = buffer.toString('utf8').replace(/\0/g, '').trim().slice(0, 120000);
      res.json({
        name: rawName,
        kind: 'note',
        extractedText: text,
      });
      return;
    }

    res.status(415).json({ error: 'فرمت فایل برای استخراج متنی پشتیبانی نمی‌شود.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطا در خواندن فایل.';
    res.status(500).json({ error: `خطا در پردازش فایل: ${message}` });
  }
});

interface IncomingAttachment {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'document' | 'spreadsheet' | 'note';
  data?: string;
  extractedText?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

function buildContentBlocks(msg: IncomingMessage, imageMimes = ALLOWED_IMAGE_MIMES): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];
  const textParts: string[] = [];

  if (Array.isArray(msg.attachments)) {
    for (const att of msg.attachments.slice(0, 8)) {
      const safeName = sanitizeFileName(att.name);
      const mime = String(att.mimeType || '').toLowerCase();

      if (att.kind === 'image' && att.data && imageMimes.has(mime)) {
        blocks.push({
          type: 'image',
          mime_type: mime,
          data: att.data,
        });
        textParts.push(`[تصویر پیوست‌شده: ${safeName}]`);
      } else if (att.kind === 'pdf' && att.data && ALLOWED_DOC_MIMES.has(mime)) {
        blocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: att.data,
        });
        textParts.push(`[فایل PDF پیوست‌شده: ${safeName}]`);
      } else if (att.extractedText) {
        textParts.push(
          `--- پیوست: ${safeName} ---\n${String(att.extractedText).slice(0, 80000)}\n--- پایان پیوست ---`,
        );
      }
    }
  }

  const combinedText = [msg.content || '', ...textParts].filter(Boolean).join('\n\n').trim();
  if (combinedText) {
    blocks.push({
      type: 'text',
      text: combinedText,
    });
  }
  return blocks;
}

const GEMMA_MODEL = 'gapgpt-gemma-26b-a4b';
const DEEPSEEK_FLASH_MODEL = 'gapgpt/deepseek-v4.1-flash';
const ASTRA_MODEL = 'gpt-6.3-astra';
const HAIKU_MODEL = 'claude-haiku-5-5';
const GAPGPT_TEXT_ONLY_MODELS = new Set([
  GEMMA_MODEL,
  DEEPSEEK_FLASH_MODEL,
  'qwen3.8-flash',
  'kimi-3',
  'glm-5.4',
  'deepseek-v4-pro',
  'deepseek-v4.1-flash',
  ASTRA_MODEL,
  HAIKU_MODEL,
  'claude-fable-5-2',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-helium',
  'gemini-3.1-pro-preview',
  'gemini-4-argon',
  'gemini-4-carbon',
  'grok-4.7',
]);
const GAPGPT_CHAT_MODELS = new Map<string, string>(AI_MODELS.map(({ id, apiModel }) => [id, apiModel]));
const GAPGPT_IMAGE_MIMES = new Set([...ALLOWED_IMAGE_MIMES, 'image/webp', 'image/gif']);

function requireGapGptKey(adminCfg: ReturnType<typeof readAdminConfig>, res: Response): string | null {
  const provider = adminCfg.providers.find((entry) => entry.id === 'gapgpt');
  if (!provider?.enabled) {
    res.status(503).json({ error: 'درگاه GapGPT فعال نیست.' });
    return null;
  }
  const gapGptApiKey = getGapGptApiKey();
  if (!gapGptApiKey) {
    res.status(503).json({ error: 'کلید API درگاه GapGPT در پنل مدیریت تنظیم نشده است.' });
    return null;
  }
  if (!isSupportedGapUrl(provider.baseUrl)) {
    res.status(503).json({ error: 'نشانی درگاه GapGPT باید https://api.gapgpt.ir/v1 باشد.' });
    return null;
  }
  return gapGptApiKey;
}

async function* streamGapGptChat(
  apiKey: string,
  model: string,
  systemInstruction: string,
  inputSteps: Array<Record<string, unknown>>,
  maxOutputTokens: number,
  onUsage: (usage: ProviderUsage) => void,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const messages = inputSteps.map((step) => {
    const blocks = step.content as Array<Record<string, unknown>>;
    return {
      role: step.type === 'user_input' ? 'user' : 'assistant',
      content: blocks.length === 1 && blocks[0].type === 'text'
        ? blocks[0].text
        : blocks.map((block) =>
            block.type === 'image'
              ? { type: 'image_url', image_url: { url: `data:${block.mime_type};base64,${block.data}` } }
              : { type: 'text', text: block.text },
          ),
    };
  });

  const response = await fetch(`${GAPGPT_BASE_URL}/chat/completions`, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: systemInstruction
        ? [{ role: 'system', content: systemInstruction }, ...messages]
        : messages,
      stream: true,
      max_tokens: maxOutputTokens,
      stream_options: { include_usage: true },
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`درخواست به GapGPT ناموفق بود (${response.status}).`);
  }

  const body = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
  const lines = createInterface({ input: body, crlfDelay: Infinity });
  try {
    let completed = false;
    let outputBytes = 0;
    for await (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      if (!data) continue;
      const event = JSON.parse(data) as {
        error?: unknown;
        usage?: unknown;
        choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>;
      };
      if (event.error) throw new Error('GapGPT هنگام تولید پاسخ خطا داد.');
      const choice = event.choices?.[0];
      const usage = parseProviderUsage(event.usage);
      if (usage && (!event.choices?.length || choice?.finish_reason || completed)) onUsage(usage);
      if (choice?.delta?.content) {
        outputBytes += Buffer.byteLength(choice.delta.content, 'utf8');
        // Secondary memory guard; provider max_tokens is the primary generation bound.
        if (outputBytes > maxOutputTokens * 64) throw new Error('پاسخ مدل از سقف ایمن داده عبور کرد.');
        yield choice.delta.content;
      }
      if (choice?.finish_reason) completed = true;
    }
    if (!completed) throw new Error('پاسخ جریانی GapGPT پیش از تکمیل قطع شد.');
  } finally {
    lines.close();
    body.destroy();
  }
}

// SSE streaming article chat endpoint
app.post('/api/article/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const adminCfg = readAdminConfig();
  if (adminCfg.platform.maintenanceMode && req.authUser?.role !== 'admin') {
    res.status(503).json({ error: adminCfg.platform.maintenanceMessage });
    return;
  }

  const displayModelId = String(req.body?.modelId || DEFAULT_MODEL_ID).slice(0, 64);
  if (isModelDisabledByAdmin(displayModelId)) {
    res.status(403).json({
      error: `مدل انتخاب‌شده (${displayModelId}) موقتاً توسط مدیر سیستم غیرفعال شده است. لطفاً مدل دیگری را انتخاب کنید.`,
    });
    return;
  }

  const userSubSummary =
    req.authUser?.subscriptionSummary ??
    (req.authUser ? resolveUserSubscriptionSummary(req.authUser) : undefined);
  const modelPowerRank = getModelPowerRankServer(displayModelId);
  if (
    req.authUser?.role !== 'admin' &&
    userSubSummary &&
    modelPowerRank > userSubSummary.allowedPowerRank
  ) {
    res.status(403).json({
      error: `مدل انتخاب‌شده (${displayModelId}) در اشتراک فعلی شما (${userSubSummary.badgeLabel}) فعال نیست. برای استفاده از این مدل، از بخش اشتراک‌ها پلن خود را ارتقا دهید یا مدل سازگار دیگری برگزینید.`,
    });
    return;
  }

  const model = GAPGPT_CHAT_MODELS.get(displayModelId);
  if (!model) {
    res.status(400).json({ error: 'مدل انتخاب‌شده در فهرست مدل‌های فعال دانورا نیست.' });
    return;
  }

  const systemInstruction = String(req.body?.systemInstruction || '').slice(0, 32000);
  const messages: IncomingMessage[] = Array.isArray(req.body?.messages)
    ? req.body.messages.slice(-24)
    : [];

  if (messages.length === 0) {
    res.status(400).json({ error: 'پیامی برای ارسال وجود ندارد.' });
    return;
  }

  const gapGptApiKey = requireGapGptKey(adminCfg, res);
  if (!gapGptApiKey) return;

  // Convert conversation history to GapGPT message content.
  const inputSteps: Array<Record<string, unknown>> = [];

  for (const msg of messages) {
    if (msg.role === 'user') {
      if (
        GAPGPT_TEXT_ONLY_MODELS.has(model) &&
        Array.isArray(msg.attachments) &&
        msg.attachments.some((attachment) => attachment.data && (
          attachment.kind === 'image' || attachment.kind === 'pdf'
        ))
      ) {
        res.status(400).json({ error: 'مدل انتخاب‌شده فقط متن می‌پذیرد. متن پیوست را در پیام وارد کنید.' });
        return;
      }
      const content = buildContentBlocks(msg, GAPGPT_IMAGE_MIMES);
      if (content.some((block) => block.type === 'document')) {
        res.status(400).json({ error: 'مدل انتخاب‌شده فایل PDF نمی‌پذیرد. متن فایل را در پیام وارد کنید.' });
        return;
      }
      if (content.length > 0) {
        inputSteps.push({ type: 'user_input', content });

      }
    } else if (msg.role === 'assistant' && typeof msg.content === 'string' && msg.content.trim()) {
      inputSteps.push({
        type: 'model_output',
        content: [{ type: 'text', text: msg.content }],
      });
    }
  }

  if (inputSteps.length === 0) {
    res.status(400).json({ error: 'محتوای معتبری برای پردازش یافت نشد.' });
    return;
  }

  const guard = await reserveModelCall(req, res, {
    displayModelId, model, systemInstruction, inputSteps,
    chatId: String(req.body?.chatId || 'chat'), chatTitle: String(req.body?.chatTitle || 'گفت‌وگوی مقاله'),
  });
  if (!guard) return;

  // Set up SSE headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  let closed = false;
  let providerUsage: ProviderUsage | undefined;
  const upstreamAbort = new AbortController();
  const timer = setTimeout(() => upstreamAbort.abort(), 120_000);
  res.on('close', () => {
    if (res.writableEnded) return;
    closed = true;
    upstreamAbort.abort();
  });

  const emitDelta = (delta: string) => {
    sendEvent({ type: 'delta', text: delta });
  };

  try {
    for await (const delta of streamGapGptChat(gapGptApiKey, model, systemInstruction, inputSteps, guard.outputLimit, usage => { providerUsage = usage; }, upstreamAbort.signal)) {
      if (closed) break;
      emitDelta(delta);
    }

    const usage = guard.settle(closed ? 'aborted' : 'completed', providerUsage);
    if (!closed) {
      sendEvent({ type: 'done', usage });
      res.end();
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'خطای نامشخص در ارتباط با مدل.';
    let userMsg = rawMsg;
    if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      userMsg = 'سهمیه مصرفی مدل موقتاً تکمیل شده است (429). لطفاً مدل سبک‌تر را امتحان کنید یا سهمیه کلید را بررسی نمایید.';
    } else if (/401|403|PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
      userMsg = 'دسترسی کلید API رد شد. لطفاً وضعیت کلید را در بخش Settings > Secrets بررسی کنید.';
    } else if (/404|NOT_FOUND/i.test(rawMsg)) {
      userMsg = `مدل انتخاب‌شده (${model}) در دسترس نیست. لطفاً مدل دیگری را انتخاب کنید.`;
    }
    try { guard.settle(upstreamAbort.signal.aborted ? 'aborted' : 'error', providerUsage); } catch (settlementError) { console.error('AI cost settlement failed', settlementError); }
    if (!closed) {
      sendEvent({ type: 'error', error: userMsg });
      res.end();
    }
  } finally {
    clearTimeout(timer);
  }
});

// Mount Vite in dev or serve static dist in production
async function startServer() {
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
    console.log(`DANORA Research Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
