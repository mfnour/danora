import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildPurchasesCsv,
  decryptSecret,
  encryptSecret,
  getActiveAlertsForUser,
  getChatProvidersPublic,
  maskSecretValue,
  resolveActiveSubscriptionForUser,
  updateChatApiProvider,
  validateHttpsProviderUrl,
} from './serverAdminStore.ts';
import type { PlatformControlSettings, SubscriptionPlan, UserAlertRule, UserSubscriptionRecord } from './src/types.ts';

test('AES-256-GCM vault round-trip encryption and masking', () => {
  const key = crypto.randomBytes(32);
  const secret = 'sk-test-secret-key-998877';
  const encrypted = encryptSecret(secret, key);
  assert.ok(encrypted.startsWith('v1:'));
  assert.equal(decryptSecret(encrypted, key), secret);
  assert.equal(decryptSecret(encrypted, crypto.randomBytes(32)), null);
  assert.equal(maskSecretValue(secret), '••••8877');
  assert.equal(maskSecretValue('123'), '••••');
  assert.equal(maskSecretValue(''), '');
});

test('validateHttpsProviderUrl rejects private/non-https URLs and accepts valid https endpoints', () => {
  assert.equal(validateHttpsProviderUrl('https://api.gapgpt.app/v1/').ok, true);
  assert.equal(validateHttpsProviderUrl('http://api.gapgpt.app/v1').ok, false);
  assert.equal(validateHttpsProviderUrl('https://127.0.0.1:8080/v1').ok, false);
  assert.equal(validateHttpsProviderUrl('https://localhost/v1').ok, false);
  assert.equal(validateHttpsProviderUrl('https://169.254.169.254/latest').ok, false);
  assert.equal(validateHttpsProviderUrl('https://192.168.1.5/v1').ok, false);
  assert.equal(validateHttpsProviderUrl('https://user:pass@api.openai.com/v1').ok, false);
});

test('resolveActiveSubscriptionForUser distinguishes active vs expired plans', () => {
  const plans: SubscriptionPlan[] = [
    {
      id: 'plan-pro',
      name: 'Pro',
      targetAudience: 'researcher',
      description: 'Pro',
      priceToman: 500000,
      billingCycle: 'monthly',
      dailyTokenLimit: 400000,
      dailyRequestLimit: 500,
      allowedPowerRank: 5,
      features: [],
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];
  const subs: UserSubscriptionRecord[] = [
    {
      userId: 'u1',
      planId: 'plan-pro',
      planName: 'Pro',
      status: 'active',
      startedAt: '2026-01-01T00:00:00Z',
      expiresAt: '2026-12-31T00:00:00Z',
      autoRenew: false,
    },
    {
      userId: 'u2',
      planId: 'plan-pro',
      planName: 'Pro',
      status: 'active',
      startedAt: '2025-01-01T00:00:00Z',
      expiresAt: '2025-02-01T00:00:00Z',
      autoRenew: false,
    },
  ];
  const now = new Date('2026-06-01T00:00:00Z').getTime();
  const r1 = resolveActiveSubscriptionForUser('u1', subs, plans, now);
  assert.equal(r1.plan?.id, 'plan-pro');
  assert.equal(r1.subscription?.status, 'active');

  const r2 = resolveActiveSubscriptionForUser('u2', subs, plans, now);
  assert.equal(r2.plan, null);
  assert.equal(r2.subscription?.status, 'expired');
});

test('getActiveAlertsForUser enforces audience targeting, expiry, and auto quota threshold', () => {
  const platform: PlatformControlSettings = {
    maintenanceMode: false,
    maintenanceMessage: '',
    allowRegistration: true,
    requireLegalAcceptance: true,
    defaultAccountQuotaTokens: 60000,
    defaultAccountQuotaRequests: 100,
    quotaWarningThresholdPct: 80,
    autoAlertQuotaWarning: true,
    vatPercentage: 10,
    invoicePrefix: 'CA',
    disabledModels: [],
    modelMultipliers: {},
  };
  const rules: UserAlertRule[] = [
    {
      id: 'a-student',
      title: 'اطلاعیه دانشجویی',
      message: 'پیام ویژه دانشجویان',
      severity: 'info',
      target: 'student',
      dismissible: true,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'a-researcher',
      title: 'اطلاعیه پژوهشگر',
      message: 'پیام ویژه پژوهشگران',
      severity: 'promo',
      target: 'researcher',
      dismissible: true,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'a-expired',
      title: 'منقضی',
      message: 'نباید نمایش داده شود',
      severity: 'warning',
      target: 'all',
      dismissible: true,
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      expiresAt: '2025-02-01T00:00:00Z',
    },
  ];
  const nowMs = new Date('2026-06-01T00:00:00Z').getTime();
  const studentAlerts = getActiveAlertsForUser({
    userId: 'u-stu',
    accountType: 'student',
    todayTokens: 50000,
    tokenLimit: 60000,
    todayRequests: 10,
    requestLimit: 100,
    alerts: rules,
    platform,
    nowMs,
  });
  assert.deepEqual(
    studentAlerts.map((a) => a.id),
    ['auto-quota-warning', 'a-student'],
  );
});

test('buildPurchasesCsv neutralizes spreadsheet formula injection', () => {
  const csv = buildPurchasesCsv([
    {
      id: 'p1',
      userId: 'u1',
      userName: '=CMD()',
      userIdentifier: 'ali',
      planId: 'plan-pro',
      planName: 'Pro',
      amountToman: 100000,
      gatewayId: 'zarinpal',
      gatewayName: 'ZarinPal',
      trackingCode: 'CA-1',
      status: 'paid',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ]);
  assert.ok(csv.includes('"\'=CMD()"'));
});

test('getChatProvidersPublic returns only gapgpt as default and rejects non-gapgpt updates', () => {
  const providers = getChatProvidersPublic();
  assert.equal(providers.length, 1);
  assert.equal(providers[0].id, 'gapgpt');
  assert.equal(providers[0].isDefault, true);
  assert.equal(providers[0].priority, 1);

  const rejected = updateChatApiProvider('openai' as 'gapgpt', { enabled: true });
  assert.equal(rejected.ok, false);
});
