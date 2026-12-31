/** Public GapGPT price feed. Its official pricing page labels token rates USD per 1M tokens. */
export const GAPGPT_PRICING_URL = 'https://gapgpt.ir/api/v1/pricing';
export const PRICE_TTL_MS = 60_000;
export type GapPriceRow = {
  model_name: string; model_type: string; pricing_type: string;
  input_token_price: number | null; output_token_price: number | null; cached_input_price?: number | null;
  provider?: string; [key: string]: unknown;
};
type Snapshot = { data: GapPriceRow[]; fetchedAt: number };
let cache: Snapshot | undefined;
let pending: Promise<Snapshot> | undefined;
const finitePrice = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export function parseGapPricing(payload: unknown): GapPriceRow[] {
  const rows = Array.isArray(payload) ? payload : (payload as { data?: unknown })?.data;
  if (!Array.isArray(rows)) throw new Error('پاسخ تعرفه GapGPT معتبر نیست.');
  const valid = rows.filter((r): r is GapPriceRow =>
    !!r && typeof r.model_name === 'string' && typeof r.model_type === 'string' &&
    typeof r.pricing_type === 'string');
  if (!valid.length) throw new Error('فهرست تعرفه‌های GapGPT خالی است.');
  return valid;
}
export function tokenPriceFor(rows: GapPriceRow[], model: string) {
  const matches = rows.filter(r => r.model_name === model && r.model_type === 'text' && r.pricing_type === 'token');
  // Ambiguous, missing, zero, or non-token rates cannot authorize billing.
  if (matches.length !== 1 || !finitePrice(matches[0].input_token_price) ||
    !finitePrice(matches[0].output_token_price) ||
    matches[0].input_token_price <= 0 || matches[0].output_token_price <= 0) throw new Error('تعرفه توکنی معتبر این مدل موجود نیست.');
  return { inputUsd: matches[0].input_token_price, outputUsd: matches[0].output_token_price };
}
export async function getGapPricing(): Promise<Snapshot> {
  if (cache && Date.now() - cache.fetchedAt < PRICE_TTL_MS) return cache;
  if (!pending) {
    pending = (async () => {
      const res = await fetch(GAPGPT_PRICING_URL, {
        headers: { Accept: 'application/json' },
        redirect: 'error', signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`GapGPT pricing: HTTP ${res.status}`);
      const data = parseGapPricing(await res.json());
      cache = { data, fetchedAt: Date.now() };
      return cache;
    })().finally(() => { pending = undefined; });
  }
  return pending;
}
