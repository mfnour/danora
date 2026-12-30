import type {
  AccountType,
  AuthUser,
  AuthUserSubscriptionSummary,
  ModelTierId,
  SubscriptionPlan,
  UserSubscriptionRecord,
} from '../types';
import { AI_MODELS, getModelConfig } from '../data/defaults';

export const DEFAULT_FREE_PLAN_ID_BY_ROLE: Record<AccountType, string> = {
  student: 'plan-student-free',
  researcher: 'plan-researcher-free',
};

export function resolvePlanBadgeLabel(plan?: Pick<SubscriptionPlan, 'name' | 'badgeLabel' | 'priceToman'> | null): string {
  if (!plan || plan.priceToman <= 0) {
    return 'اشتراک رایگان';
  }
  return plan.badgeLabel?.trim() || plan.name;
}

export function buildDefaultSubscriptionSummary(user?: Pick<AuthUser, 'role' | 'accountType'> | null): AuthUserSubscriptionSummary {
  if (user?.role === 'admin') {
    return {
      planId: 'admin-unlimited',
      planName: 'دسترسی کامل مدیریت',
      badgeLabel: 'مدیریت کل',
      isFree: false,
      status: 'active',
      allowedPowerRank: 5,
      dailyTokenLimit: 1_000_000,
      dailyRequestLimit: 1000,
    };
  }
  const isResearcher = user?.accountType === 'researcher';
  return {
    planId: isResearcher ? 'plan-researcher-free' : 'plan-student-free',
    planName: isResearcher ? 'پژوهشگر پایه (رایگان)' : 'پایه دانشجویی (رایگان)',
    badgeLabel: 'اشتراک رایگان',
    isFree: true,
    status: 'active',
    allowedPowerRank: 3,
    dailyTokenLimit: isResearcher ? 80_000 : 60_000,
    dailyRequestLimit: isResearcher ? 120 : 100,
  };
}

export function resolveEffectiveUserSubscription(
  user?: Pick<AuthUser, 'role' | 'accountType' | 'subscriptionSummary'> | null,
  plan?: SubscriptionPlan | null,
  subscription?: UserSubscriptionRecord | null,
): AuthUserSubscriptionSummary {
  if (user?.role === 'admin') {
    return buildDefaultSubscriptionSummary(user);
  }
  if (plan && (!subscription || subscription.status === 'active' || subscription.status === 'trial')) {
    const isFree = plan.priceToman <= 0;
    return {
      planId: plan.id,
      planName: plan.name,
      badgeLabel: resolvePlanBadgeLabel(plan),
      isFree,
      status: subscription?.status || 'active',
      allowedPowerRank: plan.allowedPowerRank,
      dailyTokenLimit: plan.dailyTokenLimit,
      dailyRequestLimit: plan.dailyRequestLimit,
      expiresAt: subscription?.expiresAt,
    };
  }
  if (user?.subscriptionSummary) {
    return user.subscriptionSummary;
  }
  return buildDefaultSubscriptionSummary(user);
}

export function filterPlansForAccountType(
  plans: SubscriptionPlan[],
  accountType?: AccountType,
  role?: 'admin' | 'user',
  includeAll: boolean = false,
): SubscriptionPlan[] {
  const activePlans = plans.filter((p) => p.active);
  if (includeAll || role === 'admin') {
    return [...activePlans].sort((a, b) => a.priceToman - b.priceToman);
  }
  const target: AccountType = accountType === 'researcher' ? 'researcher' : 'student';
  const tailored = activePlans.filter(
    (p) =>
      p.targetAudience === target ||
      (target === 'researcher' && p.targetAudience === 'institution'),
  );
  if (tailored.length === 0) {
    return [...activePlans].sort((a, b) => a.priceToman - b.priceToman);
  }
  return [...tailored].sort((a, b) => a.priceToman - b.priceToman);
}

export function isModelAllowedByPowerRank(
  modelId: ModelTierId,
  allowedPowerRank: 1 | 2 | 3 | 4 | 5,
  role?: 'admin' | 'user',
): boolean {
  if (role === 'admin') return true;
  const cfg = getModelConfig(modelId);
  return cfg.powerRank <= allowedPowerRank;
}

export function getBestAllowedModelId(
  preferredModelId: ModelTierId,
  allowedPowerRank: 1 | 2 | 3 | 4 | 5,
  disabledModels: ModelTierId[] = [],
  role?: 'admin' | 'user',
): ModelTierId {
  const disabledSet = new Set(disabledModels);
  const effectiveMax = role === 'admin' ? 5 : allowedPowerRank;
  const preferred = getModelConfig(preferredModelId);
  if (!disabledSet.has(preferred.id) && preferred.powerRank <= effectiveMax) {
    return preferred.id;
  }
  const candidates = AI_MODELS.filter(
    (m) => !disabledSet.has(m.id) && m.powerRank <= effectiveMax,
  ).sort((a, b) => b.powerRank - a.powerRank || b.levelScore - a.levelScore);
  return candidates[0]?.id || 'gapgpt-gemma-26b-a4b';
}

export function describeAllowedModelsSummary(allowedPowerRank: 1 | 2 | 3 | 4 | 5): string {
  const count = AI_MODELS.filter((m) => m.powerRank <= allowedPowerRank).length;
  if (allowedPowerRank >= 5) return `دسترسی کامل به تمام ${count.toLocaleString('fa-IR')} مدل (تا سطح عالی ۴.۰)`;
  if (allowedPowerRank === 4) return `${count.toLocaleString('fa-IR')} مدل تخصصی (تا سطح خوب ۳.۰)`;
  if (allowedPowerRank === 3) return `${count.toLocaleString('fa-IR')} مدل استاندارد (تا سطح متوسط ۲.۰)`;
  return `${count.toLocaleString('fa-IR')} مدل پایه و سریع`;
}
