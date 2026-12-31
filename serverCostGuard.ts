import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getGapPricing, PRICE_TTL_MS, tokenPriceFor } from './serverGapPricing.ts';
import { effectiveTomanPerUsd, getExchangeQuote, FX_TTL_MS } from './serverExchangeRate.ts';

export type ModelTariff = {
  inputTomanPerMillion: number;
  outputTomanPerMillion: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  imageInputTokensUpperBound?: number;
  validUntil: string;
  usdInputRate?: number;
  usdOutputRate?: number;
  effectiveFxToman?: number;
  fxFetchedAt?: string;
};
export type CostPolicy = {
  globalBudgetToman: number;
  freeUserBudgetToman: number;
  adminBudgetToman: number;
  paidRevenueFraction: number;
  // Effective upper-bound toman paid per USD of provider credit, including fees.
  tomanPerUsd?: number; // Optional known recharge-cost floor, never a stale fallback
  fxSafetyMarginPct?: number;
  maxInputTokens?: number;
  maxOutputTokens?: number;
  models: Record<string, ModelTariff>;
};
export type ProviderUsage = { inputTokens: number; outputTokens: number };
type CostEntry = {
  id: string; userId: string; model: string; createdAt: string;
  inputLimit: number; outputLimit: number; tariff: ModelTariff;
  reservedToman: number; chargedToman: number;
  customerReservedToman?: number; customerChargedToman?: number;
  usage?: ProviderUsage;
  state: 'reserved' | 'reported' | 'unreported' | 'cancelled';
};
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const isMoney = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e12;
const isPositiveInteger = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= 10_000_000;

export function parseCostPolicy(raw: string | undefined): CostPolicy {
  if (!raw) throw new Error('سیاست بودجه و تعرفه AI در سرور تنظیم نشده است.');
  const p = JSON.parse(raw) as CostPolicy;
  if (!p || !isMoney(p.globalBudgetToman) || p.globalBudgetToman <= 0 ||
    !isMoney(p.freeUserBudgetToman) || !isMoney(p.adminBudgetToman) ||
    typeof p.paidRevenueFraction !== 'number' || !Number.isFinite(p.paidRevenueFraction) ||
    p.paidRevenueFraction <= 0 || p.paidRevenueFraction > 1 ||
    !p.models || typeof p.models !== 'object' || Array.isArray(p.models) ||
    (p.tomanPerUsd !== undefined && (!isMoney(p.tomanPerUsd) || p.tomanPerUsd <= 0)) ||
    (p.fxSafetyMarginPct !== undefined && (typeof p.fxSafetyMarginPct !== 'number' || !Number.isFinite(p.fxSafetyMarginPct) || p.fxSafetyMarginPct < 0 || p.fxSafetyMarginPct > 100)) ||
    (p.maxInputTokens !== undefined && !isPositiveInteger(p.maxInputTokens)) ||
    (p.maxOutputTokens !== undefined && !isPositiveInteger(p.maxOutputTokens))) {
    throw new Error('سیاست هزینه AI نامعتبر است.');
  }
  return p;
}

export function getTariff(policy: CostPolicy, model: string, now = Date.now()): ModelTariff {
  if (!Object.hasOwn(policy.models, model)) throw new Error('تعرفه معتبر برای این مدل تنظیم نشده است.');
  const tariff = policy.models[model];
  if (!tariff || !isMoney(tariff.inputTomanPerMillion) || tariff.inputTomanPerMillion <= 0 ||
    !isMoney(tariff.outputTomanPerMillion) || tariff.outputTomanPerMillion <= 0 ||
    !isPositiveInteger(tariff.maxInputTokens) || !isPositiveInteger(tariff.maxOutputTokens) ||
    !Number.isFinite(Date.parse(tariff.validUntil)) || Date.parse(tariff.validUntil) <= now ||
    (tariff.imageInputTokensUpperBound !== undefined && !isPositiveInteger(tariff.imageInputTokensUpperBound))) {
    throw new Error('تعرفه یا سقف توکن این مدل نامعتبر یا منقضی است.');
  }
  return tariff;
}

// Use only fresh official USD pricing and a fresh toman market quote. Optional verified
// manual rates provide floors (never a way to bypass the live quote).
export async function resolveModelTariff(policy: CostPolicy, model: string): Promise<ModelTariff> {
  const override = Object.hasOwn(policy.models, model) ? getTariff(policy, model) : undefined;
  if (!policy.maxInputTokens || !policy.maxOutputTokens) throw new Error('سقف توکن سرور تنظیم نشده است.');
  const [snapshot, exchange] = await Promise.all([getGapPricing(), getExchangeQuote()]);
  const exchangeToman = effectiveTomanPerUsd(exchange, policy.fxSafetyMarginPct ?? 10, policy.tomanPerUsd);
  const rate = tokenPriceFor(snapshot.data, model);
  const tariff: ModelTariff = {
    inputTomanPerMillion: Math.max(Math.ceil(rate.inputUsd * exchangeToman), override?.inputTomanPerMillion ?? 0),
    outputTomanPerMillion: Math.max(Math.ceil(rate.outputUsd * exchangeToman), override?.outputTomanPerMillion ?? 0),
    maxInputTokens: Math.min(272_000, policy.maxInputTokens, override?.maxInputTokens ?? policy.maxInputTokens),
    maxOutputTokens: Math.min(policy.maxOutputTokens, override?.maxOutputTokens ?? policy.maxOutputTokens),
    imageInputTokensUpperBound: override?.imageInputTokensUpperBound,
    validUntil: new Date(Math.min(snapshot.fetchedAt + PRICE_TTL_MS, exchange.fetchedAt + FX_TTL_MS, override ? Date.parse(override.validUntil) : Infinity)).toISOString(),
    usdInputRate: rate.inputUsd, usdOutputRate: rate.outputUsd, effectiveFxToman: exchangeToman, fxFetchedAt: new Date(exchange.fetchedAt).toISOString(),
  };
  return getTariff({ ...policy, models: { [model]: tariff } }, model);
}

// Charge conservatively in whole toman. Rates refer to the actual upstream model ID.
export function calculateCost(tariff: ModelTariff, inputTokens: number, outputTokens: number): number {
  if (!Number.isSafeInteger(inputTokens) || inputTokens < 0 ||
      !Number.isSafeInteger(outputTokens) || outputTokens < 0) throw new Error('مصرف توکن نامعتبر است.');
  const cost = Math.ceil(inputTokens * tariff.inputTomanPerMillion / 1_000_000 +
    outputTokens * tariff.outputTomanPerMillion / 1_000_000);
  if (!Number.isSafeInteger(cost)) throw new Error('هزینه نامعتبر است.');
  return cost;
}

export const SERVICE_FEE_PERCENT = 7;
export const TAX_PERCENT = 10;
export function retailPrice(baseCostToman: number) {
  if (!Number.isSafeInteger(baseCostToman) || baseCostToman < 0) throw new Error('مبلغ نامعتبر است.');
  const preTaxToman = Math.ceil(baseCostToman * (100 + SERVICE_FEE_PERCENT) / 100);
  const taxToman = Math.ceil(preTaxToman * TAX_PERCENT / 100);
  return { preTaxToman, taxToman, totalToman: preTaxToman + taxToman };
}
export function maxCostForRetailBudget(budget: number): number {
  // Invert rounded fee/tax without undershooting the required reservation.
  let candidate = Math.max(0, Math.floor(budget / 1.177));
  while (candidate > 0 && retailPrice(candidate).totalToman > budget) candidate--;
  return candidate;
}

// Conservative upper estimate, not an authoritative tokenizer. No image can be billed using a guessed text rate.
export function estimateInputLimit(system: string, steps: Array<Record<string, unknown>>, tariff: ModelTariff): number {
  let tokens = 128 + Buffer.byteLength(system, 'utf8');
  for (const step of steps) {
    tokens += 64;
    if (!Array.isArray(step.content)) throw new Error('ساختار پیام نامعتبر است.');
    for (const block of step.content) {
      if (block.type === 'text' && typeof block.text === 'string') {
        tokens += 16 + Buffer.byteLength(block.text, 'utf8');
      } else if (block.type === 'image') {
        if (!tariff.imageInputTokensUpperBound) throw new Error('سقف هزینه ورودی تصویر برای این مدل تنظیم نشده است.');
        tokens += tariff.imageInputTokensUpperBound;
      } else {
        throw new Error('نوع ورودی بدون تعرفه معتبر است.');
      }
    }
  }
  if (tokens > 272_000) throw new Error('برآورد ورودی از سقف تعرفه پایه (۲۷۲ هزار توکن) بیشتر است.');
  if (tokens > tariff.maxInputTokens) throw new Error('حجم ورودی از سقف امن این مدل بیشتر است؛ متن را به چند بخش تقسیم کنید.');
  return tokens;
}

export function monthlyUserBudget(policy: CostPolicy, user: {
  role?: string; planPriceToman?: number; billingCycle?: string;
}): number {
  if (user.role === 'admin') return Math.floor(policy.adminBudgetToman);
  const price = user.planPriceToman;
  if (price === undefined || !isMoney(price) || price <= 0) return Math.floor(policy.freeUserBudgetToman);
  const months = user.billingCycle === 'yearly' ? 12 : user.billingCycle === 'quarterly' ? 3 : 1;
  return Math.floor(price * policy.paidRevenueFraction / months);
}

export class CostLedger {
  constructor(private readonly filename: string) {}

  private read(): CostEntry[] {
    if (!fs.existsSync(this.filename)) return [];
    // Never fall back to an empty ledger on corruption.
    const data = JSON.parse(fs.readFileSync(this.filename, 'utf8'));
    if (!Array.isArray(data) || !data.every((x: CostEntry) => x && typeof x.id === 'string' &&
      typeof x.userId === 'string' && typeof x.model === 'string' && Number.isFinite(Date.parse(x.createdAt)) &&
      isMoney(x.reservedToman) && isMoney(x.chargedToman) &&
      isPositiveInteger(x.inputLimit) && isPositiveInteger(x.outputLimit) &&
      ['reserved','reported','unreported','cancelled'].includes(x.state))) throw new Error('دفتر هزینه نامعتبر است.');
    return data;
  }

  private write(entries: CostEntry[]) {
    fs.mkdirSync(path.dirname(this.filename), { recursive: true, mode: 0o700 });
    const tmp = this.filename + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(entries), { mode: 0o600, flag: 'wx' });
      fs.renameSync(tmp, this.filename);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }

  private locked<T>(work: () => T): T {
    fs.mkdirSync(path.dirname(this.filename), { recursive: true, mode: 0o700 });
    const lock = this.filename + '.lock';
    const fd = fs.openSync(lock, 'wx', 0o600);
    try { return work(); } finally { fs.closeSync(fd); fs.unlinkSync(lock); }
  }

  private totals(entries: CostEntry[], userId: string, now: number) {
    // In-flight and uncertain transactions count against budgets indefinitely until reconciled
    // or the 30-day window has passed. A pending request never ages out while still reserved.
    const active = entries.filter(e => e.state !== 'cancelled' &&
      (e.state === 'reserved' || Date.parse(e.createdAt) >= now - WINDOW_MS));
    return {
      globalSpentToman: active.reduce((s,e) => s+e.chargedToman, 0),
      userSpentToman: active.filter(e => e.userId === userId).reduce((s,e) => s+(e.customerChargedToman ?? retailPrice(e.chargedToman).totalToman), 0),
      customerTotalToman: active.reduce((s,e) => s+(e.customerChargedToman ?? retailPrice(e.chargedToman).totalToman), 0),
      unreportedCount: active.filter(e => e.state === 'unreported' || e.state === 'reserved').length,
      unreportedUserCount: active.filter(e => e.userId === userId && (e.state === 'unreported' || e.state === 'reserved')).length,
    };
  }

  summary(userId: string, now = Date.now()) { return this.totals(this.read(), userId, now); }

  reserve(options: { userId: string; model: string; tariff: ModelTariff; inputLimit: number;
    outputLimit: number; globalBudgetToman: number; userBudgetToman: number; now?: number }): CostEntry {
    return this.locked(() => {
    const { userId, model, tariff, inputLimit, outputLimit, globalBudgetToman, userBudgetToman } = options;
    const now = options.now ?? Date.now();
    if (!isPositiveInteger(inputLimit) || !isPositiveInteger(outputLimit) ||
        inputLimit > tariff.maxInputTokens || outputLimit > tariff.maxOutputTokens) throw new Error('سقف توکن نامعتبر است.');
    const entries = this.read();
    const totals = this.totals(entries, userId, now);
    const cost = calculateCost(tariff, inputLimit, outputLimit);
    const customerCharge = retailPrice(cost).totalToman;
    if (totals.globalSpentToman + cost > globalBudgetToman) throw new Error('بودجه ۳۰ روزه هوش مصنوعی کل سامانه کافی نیست.');
    if (totals.userSpentToman + customerCharge > userBudgetToman) throw new Error('بودجه ۳۰ روزه هوش مصنوعی حساب شما برای این درخواست کافی نیست.');
    const entry: CostEntry = {
      id: crypto.randomUUID(), userId, model, createdAt: new Date(now).toISOString(),
      inputLimit, outputLimit, tariff: { ...tariff }, reservedToman: cost, chargedToman: cost, customerReservedToman: customerCharge, customerChargedToman: customerCharge, state: 'reserved',
    };
    this.write([...entries, entry]);
    return entry;
    });
  }

  settle(id: string, usage?: ProviderUsage): CostEntry {
    return this.locked(() => {
    const entries = this.read();
    const e = entries.find(x => x.id === id);
    if (!e) throw new Error('رزرو هزینه پیدا نشد.');
    if (e.state !== 'reserved') return e;
    if (usage) {
      e.chargedToman = calculateCost(e.tariff, usage.inputTokens, usage.outputTokens);
      e.customerChargedToman = retailPrice(e.chargedToman).totalToman;
      e.usage = usage;
      e.state = 'reported';
    } else {
      // No retry and no refund: the upstream may have billed this call anyway.
      e.state = 'unreported';
    }
    this.write(entries);
    return e;
    });
  }

  // Cancel only when the caller knows no upstream request was sent.
  cancelUnsent(id: string) {
    return this.locked(() => {
    const entries = this.read();
    const e = entries.find(x => x.id === id);
    if (e?.state !== 'reserved') return;
    e.state = 'cancelled'; e.chargedToman = 0; e.customerChargedToman = 0;
    this.write(entries);
    });
  }
}
export function parseProviderUsage(raw: unknown): ProviderUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const u = raw as Record<string, unknown>;
  const input = u.prompt_tokens, output = u.completion_tokens;
  if (typeof input !== 'number' || !Number.isSafeInteger(input) || input <= 0 ||
      typeof output !== 'number' || !Number.isSafeInteger(output) || output < 0) return undefined;
  if (typeof u.total_tokens === 'number' && u.total_tokens !== input + output) return undefined;
  return { inputTokens: input, outputTokens: output };
}

export const costLedger = new CostLedger(path.resolve(process.cwd(), '.data', 'ai-cost-ledger.json'));
const policyFile = path.resolve(process.cwd(), '.data', 'ai-cost-policy.json');
export function readCostPolicy(): CostPolicy {
  return parseCostPolicy(fs.existsSync(policyFile) ? fs.readFileSync(policyFile, 'utf8') : process.env.DANORA_AI_COST_POLICY);
}
export function saveCostPolicy(raw: unknown): CostPolicy {
  const policy = parseCostPolicy(JSON.stringify(raw));
  if (!policy.maxInputTokens || !policy.maxOutputTokens) throw new Error('سقف ورودی و خروجی باید مشخص باشد.');
  for (const model of Object.keys(policy.models)) getTariff(policy, model);
  fs.mkdirSync(path.dirname(policyFile), { recursive: true, mode: 0o700 });
  const tmp = policyFile + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(policy, null, 2), { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, policyFile);
  } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
  return policy;
}
