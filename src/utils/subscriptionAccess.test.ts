import test from 'node:test';
import assert from 'node:assert/strict';
import type { SubscriptionPlan } from '../types';
import {
  buildDefaultSubscriptionSummary,
  describeAllowedModelsSummary,
  filterPlansForAccountType,
  getBestAllowedModelId,
  isModelAllowedByPowerRank,
  resolveEffectiveUserSubscription,
} from './subscriptionAccess';
import { selectModelForPrompt } from './modelRouter';

const SAMPLE_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan-student-free',
    name: 'پایه دانشجویی',
    badgeLabel: 'اشتراک رایگان',
    targetAudience: 'student',
    description: 'رایگان دانشجو',
    priceToman: 0,
    billingCycle: 'monthly',
    dailyTokenLimit: 60000,
    dailyRequestLimit: 100,
    allowedPowerRank: 3,
    features: [],
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'plan-student-pro',
    name: 'پرو دانشجویی (پایان‌نامه)',
    badgeLabel: 'پرو دانشجویی',
    targetAudience: 'student',
    description: 'پرو دانشجو',
    priceToman: 190000,
    billingCycle: 'monthly',
    dailyTokenLimit: 250000,
    dailyRequestLimit: 300,
    allowedPowerRank: 4,
    features: [],
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'plan-researcher-free',
    name: 'پژوهشگر پایه',
    badgeLabel: 'اشتراک رایگان',
    targetAudience: 'researcher',
    description: 'رایگان پژوهشگر',
    priceToman: 0,
    billingCycle: 'monthly',
    dailyTokenLimit: 80000,
    dailyRequestLimit: 120,
    allowedPowerRank: 3,
    features: [],
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'plan-researcher-pro',
    name: 'پژوهشگر Q1',
    badgeLabel: 'پژوهشگر Q1',
    targetAudience: 'researcher',
    description: 'حرفه‌ای پژوهشگر',
    priceToman: 590000,
    billingCycle: 'monthly',
    dailyTokenLimit: 650000,
    dailyRequestLimit: 650,
    allowedPowerRank: 5,
    features: [],
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'plan-institution-lab',
    name: 'آزمایشگاه و گروه پژوهشی',
    badgeLabel: 'گروه پژوهشی',
    targetAudience: 'institution',
    description: 'سازمانی',
    priceToman: 1490000,
    billingCycle: 'quarterly',
    dailyTokenLimit: 1800000,
    dailyRequestLimit: 1800,
    allowedPowerRank: 5,
    features: [],
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

test('default summary shows اشتراک رایگان for both student and researcher free accounts with different quotas', () => {
  const studentSummary = buildDefaultSubscriptionSummary({ role: 'user', accountType: 'student' });
  const researcherSummary = buildDefaultSubscriptionSummary({ role: 'user', accountType: 'researcher' });

  assert.equal(studentSummary.badgeLabel, 'اشتراک رایگان');
  assert.equal(studentSummary.isFree, true);
  assert.equal(researcherSummary.badgeLabel, 'اشتراک رایگان');
  assert.equal(researcherSummary.isFree, true);
  assert.ok(researcherSummary.dailyTokenLimit > studentSummary.dailyTokenLimit);
});

test('filterPlansForAccountType differentiates student vs researcher pricing and plans', () => {
  const studentPlans = filterPlansForAccountType(SAMPLE_PLANS, 'student', 'user', false);
  const researcherPlans = filterPlansForAccountType(SAMPLE_PLANS, 'researcher', 'user', false);

  assert.deepEqual(
    studentPlans.map((p) => p.id),
    ['plan-student-free', 'plan-student-pro'],
  );
  assert.deepEqual(
    researcherPlans.map((p) => p.id),
    ['plan-researcher-free', 'plan-researcher-pro', 'plan-institution-lab'],
  );
});

test('paid plan resolves custom badgeLabel and unlocks higher model power ranks', () => {
  const effective = resolveEffectiveUserSubscription(
    { role: 'user', accountType: 'student' },
    SAMPLE_PLANS[1],
    {
      userId: 'u1',
      planId: 'plan-student-pro',
      planName: 'پرو دانشجویی (پایان‌نامه)',
      status: 'active',
      startedAt: '2026-01-01T00:00:00.000Z',
      expiresAt: '2027-01-01T00:00:00.000Z',
      autoRenew: false,
    },
  );
  assert.equal(effective.isFree, false);
  assert.equal(effective.badgeLabel, 'پرو دانشجویی');
  assert.equal(effective.allowedPowerRank, 4);
  assert.equal(isModelAllowedByPowerRank('claude-sonnet-5-5', effective.allowedPowerRank), true);
  assert.equal(isModelAllowedByPowerRank('gpt-6-3-astra', effective.allowedPowerRank), false);
});

test('getBestAllowedModelId clamps premium models down cleanly for free users and preserves admin access', () => {
  assert.equal(getBestAllowedModelId('gpt-6-3-astra', 3, [], 'user'), 'gpt-6-1-terra');
  assert.equal(getBestAllowedModelId('gpt-6-3-astra', 3, [], 'admin'), 'gpt-6-3-astra');
  assert.ok(describeAllowedModelsSummary(5).includes('۲۱'));
});

test('selectModelForPrompt respects maxPowerRank cap for free plans', () => {
  const capped = selectModelForPrompt('نقد و داوری عمیق این مقاله Q1 را انجام بده', [], 3);
  assert.equal(capped.modelId, 'gpt-6-1-terra');

  const uncapped = selectModelForPrompt('نقد و داوری عمیق این مقاله Q1 را انجام بده', [], 5);
  assert.equal(uncapped.modelId, 'gpt-6-3-astra');
});
