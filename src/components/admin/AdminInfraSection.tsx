import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AdminOverview,
  AlertSeverity,
  AlertTarget,
  ChatApiProviderConfig,
  ModelTierId,
  PaymentGatewayConfig,
} from '../../types';
import { AI_MODELS } from '../../data/defaults';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';

interface AdminInfraSectionProps {
  mode: 'usage' | 'ai_apis' | 'payments' | 'alerts';
  overview: AdminOverview;
  onOverviewUpdated: (next: AdminOverview) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminInfraSection({
  mode,
  overview,
  onOverviewUpdated,
  onNotify,
}: AdminInfraSectionProps) {
  // Global quota state
  const [globalTokens, setGlobalTokens] = useState(String(overview.globalTokenLimit));
  const [globalRequests, setGlobalRequests] = useState(String(overview.globalRequestLimit));
  const [savingGlobal, setSavingGlobal] = useState(false);

  // Provider draft state
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>({});
  const [providerUrls, setProviderUrls] = useState<Record<string, string>>(() =>
    Object.fromEntries(overview.aiProviders.map((p) => [p.id, p.baseUrl])),
  );
  const [savingProviderId, setSavingProviderId] = useState<string | null>(null);

  // Gateway draft state
  const [gwMerchants, setGwMerchants] = useState<Record<string, string>>({});
  const [gwWebhooks, setGwWebhooks] = useState<Record<string, string>>({});
  const [gwCallbacks, setGwCallbacks] = useState<Record<string, string>>(() =>
    Object.fromEntries(overview.paymentGateways.map((g) => [g.id, g.callbackPath])),
  );
  const [gwCommissions, setGwCommissions] = useState<Record<string, string>>(() =>
    Object.fromEntries(overview.paymentGateways.map((g) => [g.id, String(g.commissionPct)])),
  );
  const [savingGatewayId, setSavingGatewayId] = useState<string | null>(null);

  // Alert creation state
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertSeverity, setAlertSeverity] = useState<AlertSeverity>('info');
  const [alertTarget, setAlertTarget] = useState<AlertTarget>('all');
  const [alertUserId, setAlertUserId] = useState(overview.users[0]?.id || '');
  const [alertActionLabel, setAlertActionLabel] = useState('');
  const [alertActionUrl, setAlertActionUrl] = useState('');
  const [alertDismissible, setAlertDismissible] = useState(true);
  const [savingAlert, setSavingAlert] = useState(false);

  // Auto quota warning settings
  const [autoQuotaEnabled, setAutoQuotaEnabled] = useState(overview.platform.autoAlertQuotaWarning);
  const [quotaThreshold, setQuotaThreshold] = useState(
    String(overview.platform.quotaWarningThresholdPct),
  );

  // Model multipliers draft
  const [multipliersDraft, setMultipliersDraft] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const m of AI_MODELS) {
      out[m.id] = String(overview.platform.modelMultipliers[m.id] ?? m.quotaMultiplier);
    }
    return out;
  });

  const saveGlobalQuotas = async (e: FormEvent) => {
    e.preventDefault();
    setSavingGlobal(true);
    try {
      const res = await fetch('/api/admin/quotas/global', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          globalTokenLimit: Number(globalTokens),
          globalRequestLimit: Number(globalRequests),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره سهمیه سراسری.');
      onOverviewUpdated(data as AdminOverview);
      onNotify('سقف سراسری توکن و درخواست با موفقیت به‌روزرسانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره سهمیه.', true);
    } finally {
      setSavingGlobal(false);
    }
  };

  const updateProvider = async (
    p: ChatApiProviderConfig,
    extra: Record<string, unknown>,
    successMsg: string,
  ) => {
    setSavingProviderId(p.id);
    try {
      const res = await fetch(`/api/admin/providers/${encodeURIComponent(p.id)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify(extra),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تنظیمات ارائه‌دهنده.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setProviderKeys((prev) => ({ ...prev, [p.id]: '' }));
      onNotify(successMsg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات.', true);
    } finally {
      setSavingProviderId(null);
    }
  };

  const updatePlatformPatch = async (patch: Record<string, unknown>, msg: string) => {
    try {
      const res = await fetch('/api/admin/platform', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تنظیمات پلتفرم.');
      onOverviewUpdated(data as AdminOverview);
      onNotify(msg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات.', true);
    }
  };

  const updateGateway = async (
    g: PaymentGatewayConfig,
    extra: Record<string, unknown>,
    successMsg: string,
  ) => {
    setSavingGatewayId(g.id);
    try {
      const res = await fetch(`/api/admin/gateways/${encodeURIComponent(g.id)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify(extra),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تنظیمات درگاه.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setGwMerchants((prev) => ({ ...prev, [g.id]: '' }));
      setGwWebhooks((prev) => ({ ...prev, [g.id]: '' }));
      onNotify(successMsg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات درگاه.', true);
    } finally {
      setSavingGatewayId(null);
    }
  };

  const handleCreateAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (savingAlert) return;
    setSavingAlert(true);
    try {
      const res = await fetch('/api/admin/alerts', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          title: alertTitle.trim(),
          message: alertMessage.trim(),
          severity: alertSeverity,
          target: alertTarget,
          targetUserId: alertTarget === 'specific' ? alertUserId : undefined,
          actionLabel: alertActionLabel.trim() || undefined,
          actionUrl: alertActionUrl.trim() || undefined,
          dismissible: alertDismissible,
          active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت هشدار.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setAlertTitle('');
      setAlertMessage('');
      setAlertActionLabel('');
      setAlertActionUrl('');
      onNotify('هشدار / اطلاعیه با موفقیت منتشر شد و در پنل کاربران نمایش داده می‌شود.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت هشدار.', true);
    } finally {
      setSavingAlert(false);
    }
  };

  const toggleAlertActive = async (id: string, currentActive: boolean, title: string, message: string) => {
    try {
      const res = await fetch(`/api/admin/alerts/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({ title, message, active: !currentActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در تغییر وضعیت هشدار.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      onNotify(currentActive ? 'هشدار غیرفعال شد.' : 'هشدار فعال شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت.', true);
    }
  };

  const deleteAlert = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/alerts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در حذف هشدار.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      onNotify('هشدار حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف هشدار.', true);
    }
  };

  if (mode === 'usage') {
    const maxDayTokens = Math.max(1, ...overview.globalLast7Days.map((d) => d.tokens));
    const sortedUsersByUsage = [...overview.users].sort(
      (a, b) => b.allTimeTokens - a.allTimeTokens || b.todayTokens - a.todayTokens,
    );
    return (
      <div className="space-y-5">
        {/* Global Consumption KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="text-[11.5px] text-[#736B88]">مصرف امروز کل سرور</div>
            <div className="mt-1 text-[19px] font-bold tabular-nums">
              {formatPersianNumber(overview.totalTodayTokens)} توکن
            </div>
            <div className="mt-1 text-[11px] text-[#7D7692]">
              {formatPersianNumber(overview.totalTodayRequests)} درخواست · {formatPersianNumber(overview.activeTodayUsers)} کاربر فعال
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="text-[11.5px] text-[#736B88]">مصرف ۷ روز گذشته</div>
            <div className="mt-1 text-[19px] font-bold tabular-nums">
              {formatPersianNumber(overview.last7DaysTotalTokens)} توکن
            </div>
            <div className="mt-1 text-[11px] text-[#7D7692]">
              {formatPersianNumber(overview.last7DaysTotalRequests)} درخواست در هفته جاری
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="text-[11.5px] text-[#736B88]">مصرف کل تجمیعی</div>
            <div className="mt-1 text-[19px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
              {formatPersianNumber(overview.allTimeTotalTokens)} توکن
            </div>
            <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
              ورودی {formatPersianNumber(overview.allTimeInputTokens)} · خروجی {formatPersianNumber(overview.allTimeOutputTokens)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="text-[11.5px] text-[#736B88]">کل درخواست‌ها و واحد سهمیه</div>
            <div className="mt-1 text-[19px] font-bold tabular-nums">
              {formatPersianNumber(overview.allTimeTotalRequests)} پیام
            </div>
            <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
              واحد سهمیه محاسبه‌شده: {formatPersianNumber(Math.round(overview.allTimeQuotaUnits))}
            </div>
          </div>
        </div>

        <form
          onSubmit={saveGlobalQuotas}
          className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]"
        >
          <h3 className="text-[14.5px] font-bold">سهمیه سراسری پیش‌فرض کاربران</h3>
          <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
            برای حساب‌هایی که پلن اشتراک یا سقف سفارشی مجزا ندارند، این حدود اعمال می‌شود.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium">سقف روزانه توکن</label>
              <input
                type="number"
                min={1000}
                dir="ltr"
                value={globalTokens}
                onChange={(e) => setGlobalTokens(e.target.value)}
                className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium">سقف روزانه درخواست</label>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={globalRequests}
                onChange={(e) => setGlobalRequests(e.target.value)}
                className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingGlobal}
                className="inline-flex h-9.5 w-full items-center justify-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
              >
                <Save className="h-4 w-4" />
                <span>{savingGlobal ? 'در حال ذخیره...' : 'ذخیره سهمیه سراسری'}</span>
              </button>
            </div>
          </div>
        </form>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 7-day global chart */}
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <h3 className="text-[14px] font-bold">روند مصرف سراسری ۷ روز گذشته</h3>
            <div className="mt-4 flex h-44 items-end gap-2.5">
              {overview.globalLast7Days.map((d) => {
                const h = Math.max(6, Math.round((d.tokens / maxDayTokens) * 100));
                return (
                  <div key={d.dateKey} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10.5px] text-[#736B88] tabular-nums">
                      {formatPersianNumber(d.tokens)}
                    </span>
                    <div className="flex h-28 w-full items-end rounded-lg bg-[#F4F0FB] p-1 dark:bg-[#1F1A2E]">
                      <div
                        className="w-full rounded-md bg-[#6D28D9] transition-all dark:bg-[#8B5CF6]"
                        style={{ height: `${d.tokens > 0 ? h : 4}%` }}
                      />
                    </div>
                    <span className="truncate text-[11px] text-[#5C5570] dark:text-[#ABA4BE]">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-model breakdown */}
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <h3 className="text-[14px] font-bold">مصرف تجمیعی بر اساس مدل</h3>
            <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pl-1">
              {AI_MODELS.map((m) => {
                const stat = overview.globalByModel[m.id] || { tokens: 0, messages: 0 };
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between border-b border-[#F3EFFA] pb-1.5 text-[12px] dark:border-[#262138]"
                  >
                    <span dir="ltr" className="font-mono font-semibold">
                      {m.name}
                    </span>
                    <span className="text-[#5C5570] tabular-nums dark:text-[#ABA4BE]">
                      {formatPersianNumber(stat.tokens)} توکن · {formatPersianNumber(stat.messages)} پیام
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Per-user usage breakdown */}
        <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="border-b border-[#EFEBF7] px-4 py-3 dark:border-[#2A243C]">
            <h3 className="text-[14px] font-bold">مصرف و سهمیه به تفکیک هر کاربر</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[12px]">
              <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">کاربر</th>
                  <th className="px-3 py-2.5 font-semibold">مصرف امروز</th>
                  <th className="px-3 py-2.5 font-semibold">مصرف ۷ روزه</th>
                  <th className="px-3 py-2.5 font-semibold">مصرف کل (ورودی / خروجی)</th>
                  <th className="px-3 py-2.5 font-semibold">مدل پرمصرف</th>
                  <th className="px-4 py-2.5 font-semibold">سقف مؤثر روزانه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                {sortedUsersByUsage.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAF8FE] dark:hover:bg-[#1C182A]">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{u.name}</div>
                      <div dir="ltr" className="text-right font-mono text-[10.5px] text-[#736B88]">
                        {u.username || u.email || u.id}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {formatPersianNumber(u.todayTokens)} توکن · {formatPersianNumber(u.todayRequests)} درخواست
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {formatPersianNumber(u.last7DaysTokens)} توکن
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      <div className="font-semibold">{formatPersianNumber(u.allTimeTokens)} توکن</div>
                      <div className="text-[10.5px] text-[#736B88]">
                        {formatPersianNumber(u.allTimeInputTokens)} / {formatPersianNumber(u.allTimeOutputTokens)}
                      </div>
                    </td>
                    <td dir="ltr" className="px-3 py-2.5 text-right font-mono text-[11.5px]">
                      {u.favoriteModelId || '—'}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {formatPersianNumber(u.effectiveTokenLimit)} توکن /{' '}
                      {formatPersianNumber(u.effectiveRequestLimit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Global recent logs */}
        <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="border-b border-[#EFEBF7] px-4 py-3 dark:border-[#2A243C]">
            <h3 className="text-[14px] font-bold">آخرین درخواست‌های ثبت‌شده در سرور</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[12px]">
              <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">زمان</th>
                  <th className="px-3 py-2.5 font-semibold">کاربر</th>
                  <th className="px-3 py-2.5 font-semibold">عنوان</th>
                  <th className="px-3 py-2.5 font-semibold">مدل</th>
                  <th className="px-3 py-2.5 font-semibold">توکن (ورودی / خروجی)</th>
                  <th className="px-4 py-2.5 font-semibold">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                {overview.globalRecentLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#7D7692]">
                      هنوز درخواست پردازش‌شده‌ای ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  overview.globalRecentLogs.slice(0, 40).map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 text-[#736B88] tabular-nums">
                        {new Date(log.timestamp).toLocaleString('fa-IR')}
                      </td>
                      <td className="px-3 py-2.5 font-medium">{log.userName}</td>
                      <td className="max-w-[200px] truncate px-3 py-2.5">{log.chatTitle}</td>
                      <td dir="ltr" className="px-3 py-2.5 text-right font-mono">
                        {log.modelId}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {formatPersianNumber(log.inputTokens)} / {formatPersianNumber(log.outputTokens)}
                      </td>
                      <td className="px-4 py-2.5">{log.status || 'completed'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'ai_apis') {
    const disabledSet = new Set(overview.platform.disabledModels);
    const gapgptProvider = overview.aiProviders.find((p) => p.id === 'gapgpt') || overview.aiProviders[0];
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E5E0F0] bg-[#FAF8FE] px-4 py-3 text-[12.5px] leading-6 text-[#4C1D95] dark:border-[#322952] dark:bg-[#1E1930] dark:text-[#DDD6FE]">
          <ShieldCheck className="ml-1.5 inline h-4 w-4" />
          مدل‌های هوش مصنوعی پلتفرم صرفاً از طریق درگاه یکپارچه GapGPT متصل می‌شوند. کلید API به‌صورت نوشتن-فقط (Write-Only) و با رمزنگاری AES-256-GCM در خزانه سرور ذخیره می‌شود و هرگز به مرورگر بازگردانده نمی‌شود.
        </div>

        {gapgptProvider && (
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 sm:p-6 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  {gapgptProvider.name}
                  <span className="mr-2 text-[12px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                    · درگاه انحصاری مدل‌ها
                  </span>
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#736B88] dark:text-[#9D95B4]">
                  {gapgptProvider.label}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                <span
                  className={
                    gapgptProvider.hasSecret
                      ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                      : 'font-medium text-amber-700 dark:text-amber-400'
                  }
                >
                  {gapgptProvider.hasSecret ? (
                    <span className="inline-flex items-center gap-1">
                      <span>
                        {gapgptProvider.secretSource === 'env' ? 'کلید محیطی' : 'خزانه امن'}
                      </span>
                      <span dir="ltr" className="font-mono">
                        ({gapgptProvider.secretMasked})
                      </span>
                    </span>
                  ) : (
                    'بدون کلید'
                  )}
                </span>
                <button
                  type="button"
                  disabled={savingProviderId === gapgptProvider.id}
                  onClick={() =>
                    void updateProvider(
                      gapgptProvider,
                      { enabled: !gapgptProvider.enabled },
                      gapgptProvider.enabled
                        ? 'درگاه GapGPT غیرفعال شد.'
                        : 'درگاه GapGPT فعال شد.',
                    )
                  }
                  className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    gapgptProvider.enabled
                      ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                      : 'bg-[#F3F1F8] text-[#736B88] dark:bg-[#221E32]'
                  }`}
                >
                  {gapgptProvider.enabled ? 'فعال' : 'غیرفعال'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="gapgpt-base-url"
                  className="mb-1.5 block text-[12px] font-semibold text-[#554E6A] dark:text-[#C2BBD6]"
                >
                  آدرس درگاه (Base URL · HTTPS)
                </label>
                <input
                  id="gapgpt-base-url"
                  dir="ltr"
                  value={providerUrls[gapgptProvider.id] ?? gapgptProvider.baseUrl}
                  onChange={(e) =>
                    setProviderUrls((prev) => ({
                      ...prev,
                      [gapgptProvider.id]: e.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3.5 text-left font-mono text-[12.5px] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#120F1C]"
                />
              </div>

              <div>
                <label
                  htmlFor="gapgpt-api-key"
                  className="mb-1.5 block text-[12px] font-semibold text-[#554E6A] dark:text-[#C2BBD6]"
                >
                  کلید API جدید GapGPT (برای تغییر وارد کنید)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="gapgpt-api-key"
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    value={providerKeys[gapgptProvider.id] || ''}
                    onChange={(e) =>
                      setProviderKeys((prev) => ({
                        ...prev,
                        [gapgptProvider.id]: e.target.value,
                      }))
                    }
                    placeholder={
                      gapgptProvider.hasSecret
                        ? 'کلید تنظیم شده است (برای جایگزینی بنویسید)'
                        : 'sk-...'
                    }
                    className="h-10 flex-1 rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3.5 text-left font-mono text-[12.5px] placeholder:text-right placeholder:font-sans focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#120F1C]"
                  />
                  <button
                    type="button"
                    disabled={savingProviderId === gapgptProvider.id}
                    onClick={() =>
                      void updateProvider(
                        gapgptProvider,
                        {
                          baseUrl: providerUrls[gapgptProvider.id] ?? gapgptProvider.baseUrl,
                          ...(providerKeys[gapgptProvider.id]?.trim()
                            ? { apiKey: providerKeys[gapgptProvider.id].trim() }
                            : {}),
                        },
                        'تنظیمات درگاه GapGPT ذخیره شد.',
                      )
                    }
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>ذخیره</span>
                  </button>
                  {gapgptProvider.secretSource === 'vault' && (
                    <button
                      type="button"
                      disabled={savingProviderId === gapgptProvider.id}
                      onClick={() =>
                        void updateProvider(
                          gapgptProvider,
                          { clearSecret: true },
                          'کلید خزانه GapGPT پاک شد.',
                        )
                      }
                      className="h-10 shrink-0 rounded-xl border border-rose-200 px-3 text-[12px] font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                    >
                      حذف کلید
                    </button>
                  )}
                </div>
              </div>
            </div>

            {gapgptProvider.notes && (
              <p className="mt-3 text-[12px] leading-6 text-[#736B88] dark:text-[#9D95B4]">
                {gapgptProvider.notes}
              </p>
            )}
          </div>
        )}

        {/* 12-Model Matrix Control */}
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14.5px] font-bold">کنترل دسترسی و ضریب مصرف {formatPersianNumber(AI_MODELS.length)} مدل پلتفرم اصلی</h3>
              <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                مدل‌های غیرفعال‌شده در انتخاب‌گر گفت‌وگوی کاربران پنهان یا مسدود می‌شوند و ضرایب در سهمیه سرور اعمال می‌گردند.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const parsed: Record<string, number> = {};
                for (const m of AI_MODELS) {
                  const val = Number(multipliersDraft[m.id]);
                  if (Number.isFinite(val) && val >= 0.25 && val <= 10) parsed[m.id] = val;
                }
                void updatePlatformPatch({ modelMultipliers: parsed }, 'ضرایب تمام مدل‌ها ذخیره شد.');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 text-[12px] font-semibold text-white hover:bg-[#5B21B6]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>ذخیره ضرایب مدل‌ها</span>
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {AI_MODELS.map((m) => {
              const disabled = disabledSet.has(m.id);
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE5F3] px-3 py-2 dark:border-[#2B253E]"
                >
                  <div className="min-w-0">
                    <div dir="auto" className="truncate text-right font-mono text-[12px] font-semibold">
                      {m.name}
                    </div>
                    <div className="text-[11px] text-[#736B88]">{m.powerTier}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="10"
                      dir="ltr"
                      value={multipliersDraft[m.id] ?? String(m.quotaMultiplier)}
                      onChange={(e) =>
                        setMultipliersDraft((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      aria-label={`ضریب ${m.name}`}
                      className="h-8 w-16 rounded-lg border border-[#DCD6EA] bg-white px-2 text-center font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const nextDisabled: ModelTierId[] = disabled
                          ? overview.platform.disabledModels.filter((x) => x !== m.id)
                          : [...overview.platform.disabledModels, m.id];
                        void updatePlatformPatch(
                          { disabledModels: nextDisabled },
                          disabled ? `${m.name} فعال شد.` : `${m.name} غیرفعال شد.`,
                        );
                      }}
                      className={`h-8 rounded-lg px-2.5 text-[11.5px] font-semibold ${
                        disabled
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          : 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                      }`}
                    >
                      {disabled ? 'مسدود' : 'فعال'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'payments') {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E5E0F0] bg-[#FAF8FE] px-4 py-3 text-[12.5px] text-[#4C1D95] dark:border-[#322952] dark:bg-[#1E1930] dark:text-[#DDD6FE]">
          <CreditCard className="ml-1.5 inline h-4 w-4" />
          کلیدهای Merchant ID و Webhook Secret درگاه‌ها با رمزنگاری AES-256-GCM در خزانه امن سرور نگهداری می‌شوند و پس از ثبت فقط به‌صورت ماسک‌شده نمایش داده می‌شوند.
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {overview.paymentGateways.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-bold">{g.name}</h3>
                  <p className="text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">{g.notes}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingGatewayId === g.id}
                    onClick={() =>
                      void updateGateway(
                        g,
                        { sandbox: !g.sandbox },
                        g.sandbox ? `${g.name} در حالت عملیاتی قرار گرفت.` : `${g.name} در حالت تست (Sandbox) قرار گرفت.`,
                      )
                    }
                    className="rounded-lg border border-[#DCD6EA] px-2.5 py-1 text-[11px] font-medium dark:border-[#322C47]"
                  >
                    {g.sandbox ? 'تست (Sandbox)' : 'عملیاتی (Live)'}
                  </button>
                  <button
                    type="button"
                    disabled={savingGatewayId === g.id}
                    onClick={() =>
                      void updateGateway(
                        g,
                        { enabled: !g.enabled },
                        g.enabled ? `${g.name} غیرفعال شد.` : `${g.name} فعال شد.`,
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${
                      g.enabled
                        ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                        : 'bg-[#F3F1F8] text-[#736B88] dark:bg-[#221E32]'
                    }`}
                  >
                    {g.enabled ? 'فعال' : 'غیرفعال'}
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-[#6B6480]">مسیر بازگشت (Callback)</label>
                  <input
                    dir="ltr"
                    value={gwCallbacks[g.id] ?? g.callbackPath}
                    onChange={(e) =>
                      setGwCallbacks((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className="h-9 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6480]">کارمزد (٪)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={25}
                    dir="ltr"
                    value={gwCommissions[g.id] ?? String(g.commissionPct)}
                    onChange={(e) =>
                      setGwCommissions((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className="h-9 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6480]">
                    Merchant ID / API Key {g.hasMerchantSecret ? `(${g.merchantMasked})` : ''}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    value={gwMerchants[g.id] || ''}
                    onChange={(e) =>
                      setGwMerchants((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    placeholder={g.hasMerchantSecret ? 'تنظیم شده (برای تغییر بنویسید)' : 'شناسه پذیرنده'}
                    className="h-9 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6480]">
                    Webhook Secret {g.hasWebhookSecret ? `(${g.webhookMasked})` : ''}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    value={gwWebhooks[g.id] || ''}
                    onChange={(e) =>
                      setGwWebhooks((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    placeholder={g.hasWebhookSecret ? 'تنظیم شده' : 'کلید امضای وب‌هوک'}
                    className="h-9 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                {g.secretSource === 'vault' ? (
                  <button
                    type="button"
                    disabled={savingGatewayId === g.id}
                    onClick={() =>
                      void updateGateway(
                        g,
                        { clearSecrets: true },
                        `کلیدهای خزانه ${g.name} پاک شد.`,
                      )
                    }
                    className="text-[11.5px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                  >
                    حذف کلیدهای خزانه
                  </button>
                ) : (
                  <span className="text-[11px] text-[#78708D]">
                    وضعیت کلید: {g.secretSource === 'env' ? 'متغیر محیطی سرور' : 'خزانه داخلی'}
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingGatewayId === g.id}
                  onClick={() =>
                    void updateGateway(
                      g,
                      {
                        callbackPath: gwCallbacks[g.id] ?? g.callbackPath,
                        commissionPct: Number(gwCommissions[g.id]) || g.commissionPct,
                        ...(gwMerchants[g.id]?.trim() ? { merchantSecret: gwMerchants[g.id].trim() } : {}),
                        ...(gwWebhooks[g.id]?.trim() ? { webhookSecret: gwWebhooks[g.id].trim() } : {}),
                      },
                      `تنظیمات درگاه ${g.name} ذخیره شد.`,
                    )
                  }
                  className="inline-flex h-8.5 items-center gap-1 rounded-xl bg-[#6D28D9] px-3 text-[12px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>ذخیره درگاه</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Alerts & Warnings section
  return (
    <div className="space-y-5">
      {/* Automatic Quota Threshold Warning Settings */}
      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold">تنظیمات هشدار خودکار مصرف سهمیه</h3>
            <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
              هنگامی که مصرف روزانه کاربر به درصد تعیین‌شده برسد، هشدار خودکار در بالای فضای کاری او نمایش داده می‌شود.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                checked={autoQuotaEnabled}
                onChange={(e) => setAutoQuotaEnabled(e.target.checked)}
                className="accent-[#6D28D9]"
              />
              <span>فعال</span>
            </label>
            <div className="flex items-center gap-1.5 text-[12.5px]">
              <span>آستانه:</span>
              <input
                type="number"
                min={10}
                max={99}
                dir="ltr"
                value={quotaThreshold}
                onChange={(e) => setQuotaThreshold(e.target.value)}
                className="h-8.5 w-16 rounded-lg border border-[#DCD6EA] bg-white px-2 text-center font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
              />
              <span>٪</span>
            </div>
            <button
              type="button"
              onClick={() =>
                void updatePlatformPatch(
                  {
                    autoAlertQuotaWarning: autoQuotaEnabled,
                    quotaWarningThresholdPct: Number(quotaThreshold) || 80,
                  },
                  'تنظیمات هشدار خودکار ذخیره شد.',
                )
              }
              className="h-8.5 rounded-xl bg-[#6D28D9] px-3.5 text-[12px] font-semibold text-white hover:bg-[#5B21B6]"
            >
              ذخیره آستانه
            </button>
          </div>
        </div>
      </div>

      {/* Create Targeted Alert */}
      <form
        onSubmit={handleCreateAlert}
        className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]"
      >
        <h3 className="flex items-center gap-2 text-[14.5px] font-bold">
          <Bell className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
          <span>ارسال هشدار یا اطلاعیه به کاربران</span>
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium">عنوان هشدار</label>
            <input
              required
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
              placeholder="مثلاً اطلاعیه به‌روزرسانی یا اختلال موقت"
              className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium">نوع و شدت</label>
            <select
              value={alertSeverity}
              onChange={(e) => setAlertSeverity(e.target.value as AlertSeverity)}
              className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              <option value="info">اطلاع‌رسانی (آبی/بنفش)</option>
              <option value="warning">هشدار (نارنجی)</option>
              <option value="critical">بحرانی / فوری (قرمز)</option>
              <option value="promo">اطلاعیه اشتراک / ویژه</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium">جامعه هدف</label>
            <select
              value={alertTarget}
              onChange={(e) => setAlertTarget(e.target.value as AlertTarget)}
              className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              <option value="all">همه کاربران</option>
              <option value="student">فقط دانشجویان</option>
              <option value="researcher">فقط پژوهشگران و اساتید</option>
              <option value="specific">یک کاربر مشخص</option>
            </select>
          </div>
        </div>

        {alertTarget === 'specific' && (
          <div className="mt-3">
            <label className="mb-1 block text-[12px] font-medium">انتخاب کاربر مقصد</label>
            <select
              value={alertUserId}
              onChange={(e) => setAlertUserId(e.target.value)}
              className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              {overview.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.username || u.email || u.id})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-3">
          <label className="mb-1 block text-[12px] font-medium">متن پیام</label>
          <textarea
            required
            rows={2}
            value={alertMessage}
            onChange={(e) => setAlertMessage(e.target.value)}
            placeholder="متن دقیق هشدار که در بالای صفحه اصلی کاربران نمایش داده می‌شود..."
            className="w-full rounded-xl border border-[#DCD6EA] bg-white p-3 text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={alertActionLabel}
            onChange={(e) => setAlertActionLabel(e.target.value)}
            placeholder="متن دکمه اختیاری (مثلاً مشاهده جزئیات)"
            className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
          />
          <input
            dir="ltr"
            value={alertActionUrl}
            onChange={(e) => setAlertActionUrl(e.target.value)}
            placeholder="/rules"
            aria-label="لینک دکمه هشدار (اختیاری)"
            className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
          />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[12px]">
              <input
                type="checkbox"
                checked={alertDismissible}
                onChange={(e) => setAlertDismissible(e.target.checked)}
                className="accent-[#6D28D9]"
              />
              <span>قابل بستن</span>
            </label>
            <button
              type="submit"
              disabled={savingAlert}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
            >
              <Plus className="h-4 w-4" />
              <span>{savingAlert ? 'در حال ارسال...' : 'انتشار هشدار'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Existing Alerts List */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="border-b border-[#EFEBF7] px-4 py-3 dark:border-[#2A243C]">
          <h3 className="text-[14px] font-bold">فهرست هشدارهای ثبت‌شده ({formatPersianNumber(overview.alerts.length)})</h3>
        </div>
        <div className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
          {overview.alerts.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[#7D7692]">
              هنوز هشدار دستی ثبت نشده است.
            </div>
          ) : (
            overview.alerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle
                      className={`h-4 w-4 shrink-0 ${
                        a.severity === 'critical'
                          ? 'text-rose-600'
                          : a.severity === 'warning'
                            ? 'text-amber-600'
                            : 'text-[#6D28D9]'
                      }`}
                    />
                    <span className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">{a.title}</span>
                    <span className="text-[11.5px] text-[#736B88]">
                      · هدف:{' '}
                      {a.target === 'all'
                        ? 'همه کاربران'
                        : a.target === 'student'
                          ? 'دانشجویان'
                          : a.target === 'researcher'
                            ? 'پژوهشگران'
                            : 'کاربر مشخص'}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#57506B] dark:text-[#B9B2CE]">{a.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleAlertActive(a.id, a.active, a.title, a.message)}
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${
                      a.active
                        ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                        : 'bg-[#F3F1F8] text-[#736B88] dark:bg-[#221E32]'
                    }`}
                  >
                    {a.active ? 'فعال' : 'غیرفعال'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteAlert(a.id)}
                    aria-label={`حذف هشدار ${a.title}`}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
