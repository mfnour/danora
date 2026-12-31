import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Cpu,
  Database,
  ExternalLink,
  Filter,
  Info,
  Layers,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Table,
  Zap,
} from 'lucide-react';
import type { AppView, AuthUser } from '../types';
import { AI_MODELS } from '../data/defaults';
import { formatPersianNumber } from '../utils/articleLogic';

interface ModelsListViewProps {
  user: AuthUser;
  onSelectModelForChat: (modelName: string) => void;
  onNavigateView: (view: AppView) => void;
}

interface GapGptModelPricing {
  model_name: string;
  model_type: string;
  pricing_type: string;
  provider: string;
  inputTomanPerMillion?: number | null;
  outputTomanPerMillion?: number | null;
  inputTaxToman?: number | null; outputTaxToman?: number | null;
  uptime?: {
    ratio: number;
    days?: Array<{ date: string; ratio: number }>;
  };
  ttft?: {
    p50?: number;
    p80?: number;
    p90?: number;
  };
}

export function ModelsListView({
  user,
  onSelectModelForChat,
  onNavigateView,
}: ModelsListViewProps) {
  const [models, setModels] = useState<GapGptModelPricing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<string>('');
  const [exchange, setExchange] = useState<{ buyToman: number; fetchedAt: number } | null>(null);
  const [budgetConfigured, setBudgetConfigured] = useState(false);
  const priceLabel = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) ? `${formatPersianNumber(value)} تومان` : 'نامشخص';
  const selectedModelId = (name: string) => AI_MODELS.find(m => m.apiModel === name)?.id;

  const [search, setSearch] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'rows' | 'table'>('grid');
  const [onlyStable, setOnlyStable] = useState(false);

  const fetchPricing = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/models/pricing', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { data?: GapGptModelPricing[]; exchange?: typeof exchange; budgetConfigured?: boolean };
        if (Array.isArray(json.data)) {
          setModels(json.data);
          setExchange(json.exchange ?? null);
          setBudgetConfigured(Boolean(json.budgetConfigured));
          setLastSynced(new Date().toLocaleTimeString('fa-IR'));
        } else {
          setModels([]);
        }
      } else {
        setError('تعرفه یا نرخ تتر تازه در دسترس نیست؛ قیمت قبلی برای مصرف قابل اتکا نیست.');
        setExchange(null); setModels([]);
      }
    } catch {
      setError('خطای ارتباط با سرور یا سرویس قیمت‌گذاری.');
      setExchange(null); setModels([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPricing();
    const interval = window.setInterval(() => void fetchPricing(false), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const providers = useMemo(() => {
    return Array.from(new Set(models.map((m) => m.provider || 'سایر').filter(Boolean))).sort();
  }, [models]);

  const types = useMemo(() => {
    return Array.from(new Set(models.map((m) => m.model_type || 'text').filter(Boolean))).sort();
  }, [models]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return models.filter((m) => {
      if (selectedProvider !== 'all' && (m.provider || 'سایر') !== selectedProvider) return false;
      if (selectedType !== 'all' && (m.model_type || 'text') !== selectedType) return false;
      if (onlyStable && (m.uptime?.ratio ?? 1) < 0.98) return false;
      if (!q) return true;
      return (
        m.model_name.toLowerCase().includes(q) ||
        (m.provider && m.provider.toLowerCase().includes(q)) ||
        (m.model_type && m.model_type.toLowerCase().includes(q))
      );
    });
  }, [models, search, selectedProvider, selectedType, onlyStable]);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#201042] via-[#160B31] to-[#0E061F] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-violet-200 backdrop-blur-md">
              <Server className="h-3.5 w-3.5 text-violet-300" />
              <span>تعرفه رسمی GapGPT و نرخ تتر با به‌روزرسانی ۳۰ ثانیه‌ای</span>
            </div>
            <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
              مرکز کنترل و فهرست جامع مدل‌های هوش مصنوعی
            </h1>
            <p className="max-w-[720px] text-[13.5px] leading-relaxed text-violet-100/80">
              قیمت نهایی ورودی و خروجی هر یک میلیون توکن به تومان، شامل مالیات ۱۰٪، بر اساس نرخ خرید تتر. مبلغ مصرف طبق توکن گزارش‌شده و تعرفه زمان ارسال محاسبه می‌شود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void fetchPricing()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-[13px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>به‌روزرسانی ({lastSynced || 'هم‌اکنون'})</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('chat')}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-[13.5px] font-bold text-[#3B157A] shadow-lg transition-all hover:bg-violet-50"
            >
              <span>بازگشت به گفت‌وگو</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {exchange && <div className="mt-4 rounded-xl border border-[#E5E0F0] bg-white p-4 text-sm dark:bg-[#171422]">
        نرخ خرید تتر: <b>{formatPersianNumber(exchange.buyToman)} تومان</b>
        <span className="mr-2 text-xs text-[#736B88]">والکس · {new Date(exchange.fetchedAt).toLocaleTimeString('fa-IR')}</span>
        {!budgetConfigured && <p className="mt-2 text-amber-700">قیمت‌ها صرفاً پیش‌نمایش‌اند؛ مدیر هنوز سیاست بودجه را فعال نکرده است.</p>}
      </div>}
      {/* Filter & Layout Toolbar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative min-w-[240px] flex-1 max-w-[320px]">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7B7491]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی مدل، ارائه‌دهنده یا نوع..."
              aria-label="جستجوی مدل‌ها"
              className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3.5 py-2 pr-9 text-[12.5px] text-[#1D192B] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#F1EFF8]"
            />
          </div>

          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            aria-label="فیلتر ارائه‌دهنده"
            className="rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3 py-2 text-[12.5px] text-[#4E4861] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]"
          >
            <option value="all">همه ارائه‌دهندگان ({formatPersianNumber(models.length)})</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="فیلتر نوع مدل"
            className="rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3 py-2 text-[12.5px] text-[#4E4861] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]"
          >
            <option value="all">همه انواع (متن، صوت، تصویر...)</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 cursor-pointer text-[12.5px] font-medium text-[#5A5270] dark:text-[#ABA4BE] whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyStable}
              onChange={(e) => setOnlyStable(e.target.checked)}
              className="rounded border-[#DDD7EB] text-[#6D28D9] focus:ring-[#7C3AED]"
            />
            <span>فقط پایداری ۱۰۰٪</span>
          </label>
        </div>

        {/* Layout Switcher */}
        <div
          role="tablist"
          aria-label="انتخاب نوع نمایش"
          className="inline-flex items-center gap-1 rounded-xl bg-[#F2EEF9] p-1 dark:bg-[#1E1A2C]"
        >
          {(
            [
              { id: 'grid', label: 'کارتی', icon: LayoutGrid },
              { id: 'rows', label: 'سطری', icon: List },
              { id: 'table', label: 'جدولی', icon: Table },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = layoutMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLayoutMode(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#4C1D95] shadow-xs dark:bg-[#2F264A] dark:text-[#EDE9FE]'
                    : 'text-[#5C5570] hover:text-[#1D192B] dark:text-[#A69FBB]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Counter */}
      <div className="mt-4 flex items-center justify-between text-[12.5px] text-[#736B88] dark:text-[#9D95B4]">
        <span>
          نمایش {formatPersianNumber(filteredModels.length)} مدل از مجموع {formatPersianNumber(models.length)} مدل ثبت‌شده
        </span>
        {loading && <span className="text-[#6D28D9] dark:text-[#C4B5FD]">در حال به‌روزرسانی زنده...</span>}
      </div>

      {/* Loading state */}
      {loading && models.length === 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((k) => (
            <div
              key={k}
              className="h-44 animate-pulse rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]"
            />
          ))}
        </div>
      ) : filteredModels.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E5E0F0] bg-white p-12 text-center text-[13.5px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#9D95B4]">
          مدلی مطابق با فیلترهای جستجوی شما یافت نشد.
        </div>
      ) : (
        /* GRID LAYOUT (Default) */
        layoutMode === 'grid' && (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredModels.map((m, idx) => {
              const uptimeRatio = m.uptime?.ratio ?? 1;
              const uptimePct = Math.round(uptimeRatio * 100);
              const isStable = uptimePct >= 99;

              return (
                <article
                  key={idx}
                  className="flex flex-col justify-between rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md dark:border-[#2C273F] dark:bg-[#171422]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg bg-[#F3EEFD] px-2.5 py-1 font-mono text-[11px] font-bold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                        {m.provider || 'سایر'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          isStable
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        <span>پایداری {formatPersianNumber(uptimePct)}٪</span>
                      </span>
                    </div>

                    <h3
                      dir="ltr"
                      className="mt-3 font-mono text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA] truncate"
                    >
                      {m.model_name}
                    </h3>

                    <div className="mt-3 space-y-1.5 border-t border-[#F2EEF9] pt-3 text-[12px] tabular-nums dark:border-[#252036]">
                      <div className="flex items-center justify-between text-[#605877] dark:text-[#A49DB8]">
                        <span>ورودی (هر میلیون توکن):</span>
                        <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                          {priceLabel(m.inputTomanPerMillion)}
                          {m.inputTaxToman != null && <small className="block text-[10px] font-normal">مالیات: {priceLabel(m.inputTaxToman)}</small>}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#605877] dark:text-[#A49DB8]">
                        <span>خروجی (هر میلیون توکن):</span>
                        <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                          {priceLabel(m.outputTomanPerMillion)}
                          {m.outputTaxToman != null && <small className="block text-[10px] font-normal">مالیات: {priceLabel(m.outputTaxToman)}</small>}
                        </span>
                      </div>
                      {m.ttft?.p50 !== undefined && (
                        <div className="flex items-center justify-between text-[#605877] dark:text-[#A49DB8]">
                          <span>تاخیر پاسخ (TTFT):</span>
                          <span className="font-semibold text-[#4C1D95] dark:text-[#DDD6FE]">
                            {formatPersianNumber(m.ttft.p50)} ثانیه
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-2 border-t border-[#F2EEF9] dark:border-[#252036]">
                    <button
                      type="button"
                      disabled={!selectedModelId(m.model_name) || !budgetConfigured || m.inputTomanPerMillion == null || m.outputTomanPerMillion == null}
                      onClick={() => { const id = selectedModelId(m.model_name); if (id) onSelectModelForChat(id); }}
                      className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#DCD6EA] bg-[#FAF8FE] text-[12px] font-semibold text-[#4C1D95] transition-colors hover:border-[#C4B5FD] hover:bg-[#F3EFFD] dark:border-[#342E4B] dark:bg-[#1E1A2D] dark:text-[#DDD6FE]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>انتخاب مدل برای گفت‌وگو</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* ROW LIST LAYOUT */}
      {!loading && filteredModels.length > 0 && layoutMode === 'rows' && (
        <div className="mt-6 space-y-2.5">
          {filteredModels.map((m, idx) => {
            const uptimeRatio = m.uptime?.ratio ?? 1;
            const uptimePct = Math.round(uptimeRatio * 100);

            return (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0F0] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#171422]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#6D28D9] font-mono text-[12px] font-bold dark:bg-violet-950/40 dark:text-violet-300">
                    AI
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        dir="ltr"
                        className="font-mono text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]"
                      >
                        {m.model_name}
                      </span>
                      <span className="rounded-md bg-[#F3EEFD] px-2 py-0.5 text-[11px] font-semibold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                        {m.provider || 'سایر'}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                      <span>نوع: {m.model_type}</span>
                      <span>·</span>
                      <span className="tabular-nums">ورودی: {priceLabel(m.inputTomanPerMillion)} (مالیات: {priceLabel(m.inputTaxToman)})</span>
                      <span>·</span>
                      <span className="tabular-nums">خروجی: {priceLabel(m.outputTomanPerMillion)} (مالیات: {priceLabel(m.outputTaxToman)})</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11.5px] font-semibold text-emerald-800 tabular-nums dark:bg-emerald-950/40 dark:text-emerald-300">
                    پایداری {formatPersianNumber(uptimePct)}٪
                  </span>
                  <button
                    type="button"
                    disabled={!selectedModelId(m.model_name) || !budgetConfigured || m.inputTomanPerMillion == null || m.outputTomanPerMillion == null}
                      onClick={() => { const id = selectedModelId(m.model_name); if (id) onSelectModelForChat(id); }}
                    className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
                  >
                    انتخاب مدل
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW LAYOUT */}
      {!loading && filteredModels.length > 0 && layoutMode === 'table' && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[12.5px]">
              <thead className="border-b border-[#ECE7F4] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">نام مدل</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">ارائه‌دهنده / مدل مادر</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">نوع</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">قیمت ورودی</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">قیمت خروجی</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">پایداری (Uptime)</th>
                  <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                {filteredModels.map((m, idx) => {
                  const uptimeRatio = m.uptime?.ratio ?? 1;
                  const uptimePct = Math.round(uptimeRatio * 100);

                  return (
                    <tr key={idx} className="hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E] transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap font-mono font-bold text-[#1A1626] dark:text-[#F4F2FA]" dir="ltr">
                        {m.model_name}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-md bg-[#F3EEFD] px-2.5 py-1 text-[11.5px] font-semibold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                          {m.provider || 'سایر'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#554E6A] dark:text-[#B9B2CE]">
                        {m.model_type}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#3B344F] dark:text-[#DFDBF0]">
                        {priceLabel(m.inputTomanPerMillion)}<small className="block">مالیات: {priceLabel(m.inputTaxToman)}</small>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#3B344F] dark:text-[#DFDBF0]">
                        {priceLabel(m.outputTomanPerMillion)}<small className="block">مالیات: {priceLabel(m.outputTaxToman)}</small>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        {formatPersianNumber(uptimePct)}٪
                      </td>
                      <td className="px-4 py-3 text-left whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!selectedModelId(m.model_name) || !budgetConfigured || m.inputTomanPerMillion == null || m.outputTomanPerMillion == null}
                      onClick={() => { const id = selectedModelId(m.model_name); if (id) onSelectModelForChat(id); }}
                          className="rounded-lg border border-[#D7CBF9] bg-[#F5F1FE] px-3 py-1.5 text-[11.5px] font-medium text-[#5B21B6] hover:bg-[#EAE1FC] dark:border-[#4F3991] dark:bg-[#281F44] dark:text-[#DDD6FE]"
                        >
                          انتخاب
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
