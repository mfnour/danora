import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFinancialAnalytics } from './serverAdminMetrics';
import type {
  PaymentGatewayConfig,
  PurchaseRecord,
  SubscriptionPlan,
  UserSubscriptionRecord,
} from './src/types';

test('computeFinancialAnalytics computes global net revenue, VAT, gateway fees, plan breakdown, and per-user totals', () => {
  const gateways: PaymentGatewayConfig[] = [
    {
      id: 'zarinpal',
      name: 'زرین‌پال',
      enabled: true,
      sandbox: false,
      callbackPath: '/cb/zp',
      commissionPct: 1,
      minAmountToman: 1000,
      notes: '',
      hasMerchantSecret: true,
      merchantMasked: '••••1234',
      hasWebhookSecret: false,
      webhookMasked: '',
      secretSource: 'vault',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'stripe',
      name: 'Stripe',
      enabled: true,
      sandbox: false,
      callbackPath: '/cb/st',
      commissionPct: 3,
      minAmountToman: 1000,
      notes: '',
      hasMerchantSecret: true,
      merchantMasked: '••••9999',
      hasWebhookSecret: false,
      webhookMasked: '',
      secretSource: 'vault',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const plans: SubscriptionPlan[] = [
    {
      id: 'p1',
      name: 'پرو دانشجویی',
      targetAudience: 'student',
      description: '',
      priceToman: 220000,
      billingCycle: 'monthly',
      dailyTokenLimit: 250000,
      dailyRequestLimit: 300,
      allowedPowerRank: 5,
      features: [],
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];

  const subscriptions: UserSubscriptionRecord[] = [
    {
      userId: 'u1',
      planId: 'p1',
      planName: 'پرو دانشجویی',
      status: 'active',
      startedAt: '2026-01-01T00:00:00Z',
      expiresAt: '2099-01-01T00:00:00Z',
      autoRenew: true,
    },
  ];

  const purchases: PurchaseRecord[] = [
    {
      id: 'pur1',
      userId: 'u1',
      userName: 'سارا',
      userIdentifier: 'sara',
      planId: 'p1',
      planName: 'پرو دانشجویی',
      amountToman: 220000,
      gatewayId: 'zarinpal',
      gatewayName: 'زرین‌پال',
      trackingCode: 'CA-1',
      status: 'paid',
      createdAt: '2026-02-01T10:00:00Z',
    },
    {
      id: 'pur2',
      userId: 'u1',
      userName: 'سارا',
      userIdentifier: 'sara',
      planId: 'p1',
      planName: 'پرو دانشجویی',
      amountToman: 100000,
      gatewayId: 'stripe',
      gatewayName: 'Stripe',
      trackingCode: 'CA-2',
      status: 'pending',
      createdAt: '2026-02-02T10:00:00Z',
    },
    {
      id: 'pur3',
      userId: 'u2',
      userName: 'علی',
      userIdentifier: 'ali',
      planId: 'p1',
      planName: 'پرو دانشجویی',
      amountToman: 50000,
      gatewayId: 'zarinpal',
      gatewayName: 'زرین‌پال',
      trackingCode: 'CA-3',
      status: 'refunded',
      createdAt: '2026-02-03T10:00:00Z',
    },
  ];

  const res = computeFinancialAnalytics({
    purchases,
    gateways,
    plans,
    subscriptions,
    totalUsers: 2,
    vatPercentage: 10,
    nowMs: new Date('2026-02-10T00:00:00Z').getTime(),
  });

  assert.equal(res.paidRevenueToman, 220000);
  assert.equal(res.estimatedVatToman, 20000);
  assert.equal(res.estimatedGatewayFeesToman, 2200);
  assert.equal(res.netRevenueToman, 197800);
  assert.equal(res.pendingAmountToman, 100000);
  assert.equal(res.refundedAmountToman, 50000);
  assert.equal(res.paidPurchasesCount, 1);
  assert.equal(res.pendingPurchasesCount, 1);
  assert.equal(res.refundedPurchasesCount, 1);
  assert.equal(res.arpuToman, 110000);

  assert.equal(res.perUser.u1.totalPaidToman, 220000);
  assert.equal(res.perUser.u1.pendingAmountToman, 100000);
  assert.equal(res.perUser.u1.totalPurchasesCount, 2);
  assert.equal(res.perUser.u1.lastGatewayName, 'Stripe');
  assert.equal(res.perUser.u2.refundedAmountToman, 50000);

  const zp = res.gatewayBreakdown.find((g) => g.gatewayId === 'zarinpal')!;
  assert.equal(zp.paidToman, 220000);
  assert.equal(zp.estimatedFeeToman, 2200);
  assert.equal(zp.refundedCount, 1);
  assert.equal(res.planBreakdown[0].activeSubscribers, 1);
  assert.equal(res.planBreakdown[0].revenueToman, 220000);
});
