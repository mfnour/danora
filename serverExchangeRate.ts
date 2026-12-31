/** Public Wallex order book market stats; USDTTMN is explicitly quoted in toman, not rial. */
export const WALLEX_MARKETS_URL = 'https://api.wallex.ir/v1/markets';
export const FX_TTL_MS = 30_000;
export type ExchangeQuote = { buyToman: number; lastToman: number; fetchedAt: number; source: 'Wallex USDTTMN' };
let quote: ExchangeQuote | undefined;
let pending: Promise<ExchangeQuote> | undefined;

function positive(v: unknown): number {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > 1e12) throw new Error('نرخ تتر نامعتبر است.');
  return n;
}

export function parseWallexQuote(payload: unknown, now = Date.now()): ExchangeQuote {
  const data = payload as { success?: boolean; result?: { symbols?: Record<string, {
    symbol?: string; baseAsset?: string; quoteAsset?: string;
    stats?: { askPrice?: unknown; bidPrice?: unknown; lastPrice?: unknown };
  }> } };
  const market = data?.result?.symbols?.USDTTMN;
  if (data?.success !== true || market?.symbol !== 'USDTTMN' || market.baseAsset !== 'USDT' || market.quoteAsset !== 'TMN') {
    throw new Error('بازار تتر/تومان معتبر نیست.');
  }
  const ask = positive(market.stats?.askPrice), bid = positive(market.stats?.bidPrice), last = positive(market.stats?.lastPrice);
  if (ask < bid || ask / bid > 1.1 || Math.max(ask, last) / Math.min(ask, last) > 1.1) {
    throw new Error('اختلاف قیمت بازار تتر غیرعادی است.');
  }
  return { buyToman: Math.ceil(Math.max(ask, last)), lastToman: last, fetchedAt: now, source: 'Wallex USDTTMN' };
}

export async function getExchangeQuote(): Promise<ExchangeQuote> {
  if (quote && Date.now() - quote.fetchedAt < FX_TTL_MS) return quote;
  if (!pending) {
    pending = (async () => {
      const response = await fetch(WALLEX_MARKETS_URL, {
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(8_000), redirect: 'error',
      });
      if (!response.ok) throw new Error(`Wallex: HTTP ${response.status}`);
      quote = parseWallexQuote(await response.json());
      return quote;
    })().finally(() => { pending = undefined; });
  }
  return pending;
}
export function effectiveTomanPerUsd(q: ExchangeQuote, safetyMarginPct = 10, costFloorToman = 0): number {
  if (!Number.isFinite(safetyMarginPct) || safetyMarginPct < 0 || safetyMarginPct > 100 ||
      !Number.isFinite(costFloorToman) || costFloorToman < 0) throw new Error('تنظیم تبدیل ارز نامعتبر است.');
  return Math.ceil(Math.max(q.buyToman * (100 + safetyMarginPct) / 100, costFloorToman));
}
