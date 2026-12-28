import type {
  GatewayFinancialBreakdown,
  PaymentGatewayConfig,
  PlanFinancialBreakdown,
  PurchaseRecord,
  SubscriptionPlan,
  UserSubscriptionRecord,
} from './src/types';

export interface UserFinancialSummary {
  totalPaidToman: number;
  pendingAmountToman: number;
  refundedAmountToman: number;
  paidPurchasesCount: number;
  totalPurchasesCount: number;
  lastPurchaseAt: string | null;
  lastGatewayName: string | null;
}

export interface GlobalFinancialSummary {
  paidRevenueToman: number;
  estimatedVatToman: number;
  estimatedGatewayFeesToman: number;
  netRevenueToman: number;
  pendingAmountToman: number;
  refundedAmountToman: number;
  paidPurchasesCount: number;
  pendingPurchasesCount: number;
  failedPurchasesCount: number;
  refundedPurchasesCount: number;
  arpuToman: number;
  gatewayBreakdown: GatewayFinancialBreakdown[];
  planBreakdown: PlanFinancialBreakdown[];
  perUser: Record<string, UserFinancialSummary>;
}

export function computeFinancialAnalytics(params: {
  purchases: PurchaseRecord[];
  gateways: PaymentGatewayConfig[];
  plans: SubscriptionPlan[];
  subscriptions: UserSubscriptionRecord[];
  totalUsers: number;
  vatPercentage: number;
  nowMs?: number;
}): GlobalFinancialSummary {
  const vatRate = Math.max(0, Math.min(50, Number(params.vatPercentage) || 0));
  const nowMs = params.nowMs ?? Date.now();

  const gwMap = new Map<string, GatewayFinancialBreakdown>();
  for (const g of params.gateways) {
    gwMap.set(g.id, {
      gatewayId: g.id,
      gatewayName: g.name,
      enabled: g.enabled,
      sandbox: g.sandbox,
      commissionPct: g.commissionPct,
      paidCount: 0,
      paidToman: 0,
      pendingCount: 0,
      pendingToman: 0,
      failedCount: 0,
      refundedCount: 0,
      refundedToman: 0,
      estimatedFeeToman: 0,
    });
  }

  const planMap = new Map<string, PlanFinancialBreakdown>();
  for (const p of params.plans) {
    planMap.set(p.id, {
      planId: p.id,
      planName: p.name,
      priceToman: p.priceToman,
      activeSubscribers: 0,
      paidPurchaseCount: 0,
      revenueToman: 0,
    });
  }

  for (const s of params.subscriptions) {
    const isActiveStatus = s.status === 'active' || s.status === 'trial';
    const expiresMs = new Date(s.expiresAt).getTime();
    if (!isActiveStatus || (Number.isFinite(expiresMs) && expiresMs < nowMs)) continue;
    const row = planMap.get(s.planId);
    if (row) row.activeSubscribers += 1;
  }

  const perUser: Record<string, UserFinancialSummary> = {};
  let paidRevenueToman = 0;
  let estimatedGatewayFeesToman = 0;
  let pendingAmountToman = 0;
  let refundedAmountToman = 0;
  let paidPurchasesCount = 0;
  let pendingPurchasesCount = 0;
  let failedPurchasesCount = 0;
  let refundedPurchasesCount = 0;

  const sortedPurchases = [...params.purchases].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  for (const p of sortedPurchases) {
    const amt = Math.max(0, Number(p.amountToman) || 0);
    if (!perUser[p.userId]) {
      perUser[p.userId] = {
        totalPaidToman: 0,
        pendingAmountToman: 0,
        refundedAmountToman: 0,
        paidPurchasesCount: 0,
        totalPurchasesCount: 0,
        lastPurchaseAt: p.createdAt,
        lastGatewayName: p.gatewayName,
      };
    }
    const uSummary = perUser[p.userId];
    uSummary.totalPurchasesCount += 1;

    const gwRow = gwMap.get(p.gatewayId);
    const planRow = planMap.get(p.planId);

    if (p.status === 'paid') {
      paidRevenueToman += amt;
      paidPurchasesCount += 1;
      uSummary.totalPaidToman += amt;
      uSummary.paidPurchasesCount += 1;
      if (gwRow) {
        gwRow.paidCount += 1;
        gwRow.paidToman += amt;
        const fee = Math.round((amt * (gwRow.commissionPct || 0)) / 100);
        gwRow.estimatedFeeToman += fee;
        estimatedGatewayFeesToman += fee;
      }
      if (planRow) {
        planRow.paidPurchaseCount += 1;
        planRow.revenueToman += amt;
      }
    } else if (p.status === 'pending') {
      pendingAmountToman += amt;
      pendingPurchasesCount += 1;
      uSummary.pendingAmountToman += amt;
      if (gwRow) {
        gwRow.pendingCount += 1;
        gwRow.pendingToman += amt;
      }
    } else if (p.status === 'refunded') {
      refundedAmountToman += amt;
      refundedPurchasesCount += 1;
      uSummary.refundedAmountToman += amt;
      if (gwRow) {
        gwRow.refundedCount += 1;
        gwRow.refundedToman += amt;
      }
    } else if (p.status === 'failed') {
      failedPurchasesCount += 1;
      if (gwRow) gwRow.failedCount += 1;
    }
  }

  // VAT is treated as included or derived portion of gross sales: gross * vat / (100 + vat)
  const estimatedVatToman =
    vatRate > 0 ? Math.round((paidRevenueToman * vatRate) / (100 + vatRate)) : 0;
  const netRevenueToman = Math.max(
    0,
    paidRevenueToman - estimatedVatToman - estimatedGatewayFeesToman,
  );
  const arpuToman =
    params.totalUsers > 0 ? Math.round(paidRevenueToman / params.totalUsers) : 0;

  return {
    paidRevenueToman,
    estimatedVatToman,
    estimatedGatewayFeesToman,
    netRevenueToman,
    pendingAmountToman,
    refundedAmountToman,
    paidPurchasesCount,
    pendingPurchasesCount,
    failedPurchasesCount,
    refundedPurchasesCount,
    arpuToman,
    gatewayBreakdown: Array.from(gwMap.values()),
    planBreakdown: Array.from(planMap.values()),
    perUser,
  };
}
