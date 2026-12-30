import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CreditCard,
  KeyRound,
  Loader2,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AdminOverview,
  AdminUserDossier,
  PurchaseStatus,
  UserSubscriptionRecord,
} from '../../types';
import { AI_MODELS } from '../../data/defaults';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';

interface AdminUserDossierModalProps {
  userId: string;
  overview: AdminOverview;
  onClose: () => void;
  onOverviewUpdated: (next: AdminOverview) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

type DossierTab = 'financial' | 'usage' | 'account';

const PURCHASE_STATUS_LABEL: Record<PurchaseStatus, string> = {
  paid: 'پرداخت موفق',
  pending: 'در انتظار تأیید',
  failed: 'ناموفق',
  refunded: 'بازگشت وجه',
};

export function AdminUserDossierModal({
  userId,
  overview,
  onClose,
  onOverviewUpdated,
  onNotify,
}: AdminUserDossierModalProps) {
  const [tab, setTab] = useState<DossierTab>('financial');
  const [dossier, setDossier] = useState<AdminUserDossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Quick subscription form
  const [subPlanId, setSubPlanId] = useState(overview.plans[0]?.id || '');
  const [subStatus, setSubStatus] = useState<UserSubscriptionRecord['status']>('active');
  const [subNote, setSubNote] = useState('');

  // Quick purchase form
  const [purPlanId, setPurPlanId] = useState(overview.plans[0]?.id || '');
  const [purGatewayId, setPurGatewayId] = useState(overview.paymentGateways[0]?.id || 'zarinpal');
  const [purAmount, setPurAmount] = useState('');
  const [purStatus, setPurStatus] = useState<PurchaseStatus>('paid');
  const [purNote, setPurNote] = useState('');

  // Custom quota draft
  const [customTokens, setCustomTokens] = useState('');
  const [customRequests, setCustomRequests] = useState('');

  const loadDossier = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/dossier`, {
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'بارگذاری پرونده کاربر ناموفق بود.');
      const typed = data as AdminUserDossier;
      setDossier(typed);
      setCustomTokens(typed.user.customTokenLimit ? String(typed.user.customTokenLimit) : '');
      setCustomRequests(typed.user.customRequestLimit ? String(typed.user.customRequestLimit) : '');
      if (typed.user.subscription?.planId) {
        setSubPlanId(typed.user.subscription.planId);
        setSubStatus(typed.user.subscription.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت پرونده کاربر.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadDossier();
  }, [loadDossier]);

  const handleAssignSubscription = async (e: FormEvent) => {
    e.preventDefault();
    if (!subPlanId || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({ planId: subPlanId, status: subStatus, note: subNote.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت اشتراک.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setSubNote('');
      await loadDossier();
      onNotify('اشتراک کاربر به‌روزرسانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت اشتراک.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePurchase = async (e: FormEvent) => {
    e.preventDefault();
    if (!purPlanId || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/purchases', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          userId,
          planId: purPlanId,
          gatewayId: purGatewayId,
          amountToman: purAmount.trim() ? Number(purAmount) : undefined,
          status: purStatus,
          note: purNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت تراکنش.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setPurAmount('');
      setPurNote('');
      await loadDossier();
      onNotify('تراکنش پرداخت برای کاربر ثبت شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت تراکنش.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePurchaseStatus = async (purchaseId: string, status: PurchaseStatus) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/purchases/${encodeURIComponent(purchaseId)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در تغییر وضعیت تراکنش.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      await loadDossier();
      onNotify('وضعیت تراکنش به‌روزرسانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveQuotas = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          customTokenLimit: customTokens.trim() ? Number(customTokens) : null,
          customRequestLimit: customRequests.trim() ? Number(customRequests) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره سهمیه.');
      onOverviewUpdated(data as AdminOverview);
      await loadDossier();
      onNotify('سهمیه اختصاصی کاربر ذخیره شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره سهمیه.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleResetUsage = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/reset-usage`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در بازنشانی مصرف.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      await loadDossier();
      onNotify('مصرف امروز کاربر صفر شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در بازنشانی مصرف.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeSessions = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/revoke-sessions`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در لغو نشست‌ها.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      await loadDossier();
      onNotify('تمام نشست‌های فعال این کاربر باطل شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در لغو نشست‌ها.', true);
    } finally {
      setBusy(false);
    }
  };

  const u = dossier?.user;
  const maxDayTokens = dossier ? Math.max(1, ...dossier.last7Days.map((d) => d.tokens)) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="پرونده کامل کاربر"
        className="flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#E5E0F0] bg-[#FAF9FD] shadow-2xl dark:border-[#2C273F] dark:bg-[#14121D]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EAE5F3] bg-white px-5 py-3.5 dark:border-[#27223A] dark:bg-[#181524]">
          <div className="min-w-0">
            <h3 className="truncate text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              پرونده مالی، مصرفی و پرداختی: {u?.name || '...'}
            </h3>
            {u && (
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
                <span dir="ltr" className="font-mono">
                  {u.username || u.email || u.id}
                </span>
                <span>·</span>
                <span>
                  {u.role === 'admin'
                    ? 'مدیر سیستم'
                    : u.accountType === 'researcher'
                      ? 'پنل پژوهشگر / استاد'
                      : 'پنل دانشجو'}
                </span>
                {u.profile?.university && (
                  <>
                    <span>·</span>
                    <span>{u.profile.university}</span>
                  </>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پرونده کاربر"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6480] hover:bg-[#F2EEF9] dark:hover:bg-[#262138]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex items-center gap-1 border-b border-[#EAE5F3] bg-white px-5 py-2 dark:border-[#27223A] dark:bg-[#181524]">
          <button
            type="button"
            onClick={() => setTab('financial')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
              tab === 'financial'
                ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                : 'text-[#625B77] hover:bg-[#F4F0FB] dark:text-[#ABA4BE] dark:hover:bg-[#221E33]'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>مالی، پرداخت‌ها و اشتراک</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('usage')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
              tab === 'usage'
                ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                : 'text-[#625B77] hover:bg-[#F4F0FB] dark:text-[#ABA4BE] dark:hover:bg-[#221E33]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>مصارف و مدل‌ها</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
              tab === 'account'
                ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#2B214A] dark:text-[#DDD6FE]'
                : 'text-[#625B77] hover:bg-[#F4F0FB] dark:text-[#ABA4BE] dark:hover:bg-[#221E33]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>هویت، فضای کار و نشست‌ها</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex h-56 items-center justify-center gap-2 text-[13px] text-[#736B88]">
              <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" />
              <span>در حال بارگذاری پرونده کاربر...</span>
            </div>
          ) : error || !dossier || !u ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-700">
              {error || 'اطلاعات کاربر در دسترس نیست.'}
            </div>
          ) : tab === 'financial' ? (
            <div className="space-y-4">
              {/* User financial KPI strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">جمع پرداخت موفق</div>
                  <div className="mt-1 text-[17px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {formatPersianNumber(u.totalPaidToman)} تومان
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    {formatPersianNumber(u.paidPurchasesCount)} فاکتور تأییدشده
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">مبلغ در انتظار / بازگشتی</div>
                  <div className="mt-1 text-[17px] font-bold tabular-nums">
                    {formatPersianNumber(u.pendingAmountToman)} تومان
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    بازگشت وجه: {formatPersianNumber(u.refundedAmountToman)} تومان
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">اشتراک فعال</div>
                  <div className="mt-1 truncate text-[15px] font-bold">
                    {u.subscription ? u.subscription.planName : 'پایه (پیش‌فرض)'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    {u.subscription
                      ? `انقضا: ${new Date(u.subscription.expiresAt).toLocaleDateString('fa-IR')}`
                      : 'سهمیه پیش‌فرض سرور'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">آخرین تراکنش و درگاه</div>
                  <div className="mt-1 truncate text-[14px] font-bold">
                    {u.lastGatewayName || '—'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    {u.lastPurchaseAt ? new Date(u.lastPurchaseAt).toLocaleDateString('fa-IR') : 'بدون خرید'}
                  </div>
                </div>
              </div>

              {/* Assign Subscription & Record Purchase forms side-by-side */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <form
                  onSubmit={handleAssignSubscription}
                  className="rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]"
                >
                  <h4 className="text-[13.5px] font-bold">تغییر / تخصیص اشتراک کاربر</h4>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <select
                      value={subPlanId}
                      onChange={(e) => setSubPlanId(e.target.value)}
                      aria-label="انتخاب پلن اشتراک"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      {overview.plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={subStatus}
                      onChange={(e) => setSubStatus(e.target.value as UserSubscriptionRecord['status'])}
                      aria-label="وضعیت اشتراک"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="active">فعال</option>
                      <option value="trial">آزمایشی</option>
                      <option value="expired">منقضی</option>
                      <option value="cancelled">لغوشده</option>
                    </select>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      value={subNote}
                      onChange={(e) => setSubNote(e.target.value)}
                      placeholder="یادداشت اشتراک..."
                      aria-label="یادداشت اشتراک"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[#DCD6EA] bg-white px-2.5 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-9 shrink-0 rounded-lg bg-[#6D28D9] px-3.5 text-[12px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
                    >
                      اعمال
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={handleCreatePurchase}
                  className="rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]"
                >
                  <h4 className="flex items-center gap-1.5 text-[13.5px] font-bold">
                    <Plus className="h-4 w-4 text-[#6D28D9]" />
                    <span>ثبت پرداخت / فاکتور برای این کاربر</span>
                  </h4>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      value={purPlanId}
                      onChange={(e) => setPurPlanId(e.target.value)}
                      aria-label="پلن فاکتور"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      {overview.plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={purGatewayId}
                      onChange={(e) => setPurGatewayId(e.target.value as typeof purGatewayId)}
                      aria-label="درگاه پرداخت"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      {overview.paymentGateways.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={purStatus}
                      onChange={(e) => setPurStatus(e.target.value as PurchaseStatus)}
                      aria-label="وضعیت پرداخت"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="paid">پرداخت موفق</option>
                      <option value="pending">در انتظار</option>
                      <option value="failed">ناموفق</option>
                    </select>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <input
                      type="number"
                      min={0}
                      value={purAmount}
                      onChange={(e) => setPurAmount(e.target.value)}
                      placeholder="مبلغ (پیش‌فرض پلن)"
                      aria-label="مبلغ به تومان"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2.5 text-right text-[12px] placeholder:text-right dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                    <input
                      value={purNote}
                      onChange={(e) => setPurNote(e.target.value)}
                      placeholder="توضیحات فاکتور..."
                      aria-label="توضیحات فاکتور"
                      className="h-9 min-w-0 rounded-lg border border-[#DCD6EA] bg-white px-2.5 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-9 shrink-0 rounded-lg bg-[#6D28D9] px-3.5 text-[12px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
                    >
                      ثبت
                    </button>
                  </div>
                </form>
              </div>

              {/* Per-user purchases table */}
              <div className="overflow-hidden rounded-xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#191625]">
                <div className="border-b border-[#EFEBF7] px-4 py-2.5 dark:border-[#2A243C]">
                  <h4 className="text-[13.5px] font-bold">
                    تاریخچه تراکنش‌ها و پرداخت‌های کاربر ({formatPersianNumber(dossier.purchases.length)})
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-[12px]">
                    <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1D1A2B] dark:text-[#9F98B4]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">کد رهگیری</th>
                        <th className="px-3 py-2 font-semibold">پلن</th>
                        <th className="px-3 py-2 font-semibold">درگاه</th>
                        <th className="px-3 py-2 font-semibold">مبلغ</th>
                        <th className="px-3 py-2 font-semibold">وضعیت</th>
                        <th className="px-3 py-2 font-semibold">تاریخ</th>
                        <th className="px-3 py-2 text-left font-semibold">تغییر وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                      {dossier.purchases.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-[#7D7692]">
                            <Receipt className="mx-auto mb-1.5 h-5 w-5 opacity-50" />
                            برای این کاربر هنوز پرداختی ثبت نشده است.
                          </td>
                        </tr>
                      ) : (
                        dossier.purchases.map((p) => (
                          <tr key={p.id}>
                            <td dir="ltr" className="px-3 py-2 text-right font-mono font-semibold">
                              {p.trackingCode}
                            </td>
                            <td className="px-3 py-2">{p.planName}</td>
                            <td className="px-3 py-2">{p.gatewayName}</td>
                            <td className="px-3 py-2 font-semibold tabular-nums">
                              {formatPersianNumber(p.amountToman)} تومان
                            </td>
                            <td className="px-3 py-2">{PURCHASE_STATUS_LABEL[p.status]}</td>
                            <td className="px-3 py-2 text-[#736B88] tabular-nums">
                              {new Date(p.createdAt).toLocaleDateString('fa-IR')}
                            </td>
                            <td className="px-3 py-2 text-left">
                              <select
                                value={p.status}
                                disabled={busy}
                                onChange={(e) =>
                                  void handleUpdatePurchaseStatus(p.id, e.target.value as PurchaseStatus)
                                }
                                className="h-7.5 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[11.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                              >
                                <option value="paid">موفق</option>
                                <option value="pending">در انتظار</option>
                                <option value="failed">ناموفق</option>
                                <option value="refunded">بازگشت وجه</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : tab === 'usage' ? (
            <div className="space-y-4">
              {/* Per-user usage KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">مصرف امروز</div>
                  <div className="mt-1 text-[17px] font-bold tabular-nums">
                    {formatPersianNumber(u.todayTokens)} توکن
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    {formatPersianNumber(u.todayRequests)} از {formatPersianNumber(u.effectiveRequestLimit)} درخواست
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">مصرف ۷ روز گذشته</div>
                  <div className="mt-1 text-[17px] font-bold tabular-nums">
                    {formatPersianNumber(u.last7DaysTokens)} توکن
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692]">
                    سقف مؤثر روزانه: {formatPersianNumber(u.effectiveTokenLimit)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">مصرف کل تا امروز</div>
                  <div className="mt-1 text-[17px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {formatPersianNumber(u.allTimeTokens)} توکن
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D7692] tabular-nums">
                    ورودی {formatPersianNumber(u.allTimeInputTokens)} · خروجی {formatPersianNumber(u.allTimeOutputTokens)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">کل درخواست‌ها و مدل محبوب</div>
                  <div className="mt-1 text-[17px] font-bold tabular-nums">
                    {formatPersianNumber(u.allTimeRequests)} پیام
                  </div>
                  <div dir="ltr" className="mt-0.5 truncate text-right font-mono text-[11px] text-[#7D7692]">
                    {u.favoriteModelId || '—'}
                  </div>
                </div>
              </div>

              {/* Quota override + reset */}
              <form
                onSubmit={handleSaveQuotas}
                className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]"
              >
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium">سقف توکن سفارشی</label>
                    <input
                      type="number"
                      min={1000}
                      dir="ltr"
                      value={customTokens}
                      onChange={(e) => setCustomTokens(e.target.value)}
                      placeholder="پیش‌فرض پلن/سراسر"
                      className="h-9 w-40 rounded-lg border border-[#DCD6EA] bg-white px-2.5 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11.5px] font-medium">سقف درخواست سفارشی</label>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={customRequests}
                      onChange={(e) => setCustomRequests(e.target.value)}
                      placeholder="پیش‌فرض پلن/سراسر"
                      className="h-9 w-36 rounded-lg border border-[#DCD6EA] bg-white px-2.5 text-left font-mono text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#6D28D9] px-3.5 text-[12px] font-semibold text-white hover:bg-[#5B21B6]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>ذخیره سهمیه</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResetUsage()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCD6EA] px-3 text-[12px] font-medium hover:border-[#7C3AED] dark:border-[#322C47]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>صفر کردن مصرف امروز</span>
                </button>
              </form>

              {/* 7-day chart + per-model breakdown */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]">
                  <h4 className="text-[13.5px] font-bold">روند مصرف ۷ روزه این کاربر</h4>
                  <div className="mt-3 flex h-36 items-end gap-2">
                    {dossier.last7Days.map((d) => {
                      const h = Math.max(6, Math.round((d.tokens / maxDayTokens) * 100));
                      return (
                        <div key={d.dateKey} className="flex flex-1 flex-col items-center gap-1">
                          <span className="text-[10px] text-[#736B88] tabular-nums">
                            {formatPersianNumber(d.tokens)}
                          </span>
                          <div className="flex h-20 w-full items-end rounded-md bg-[#F4F0FB] p-0.5 dark:bg-[#1F1A2E]">
                            <div
                              className="w-full rounded bg-[#6D28D9] dark:bg-[#8B5CF6]"
                              style={{ height: `${d.tokens > 0 ? h : 5}%` }}
                            />
                          </div>
                          <span className="truncate text-[10.5px] text-[#5C5570] dark:text-[#ABA4BE]">
                            {d.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]">
                  <h4 className="text-[13.5px] font-bold">تفکیک مصرف بر اساس مدل</h4>
                  <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pl-1">
                    {AI_MODELS.map((m) => {
                      const stat = dossier.byModel[m.id] || { tokens: 0, messages: 0 };
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between border-b border-[#F3EFFA] pb-1 text-[11.5px] dark:border-[#262138]"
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

              {/* Per-user recent logs */}
              <div className="overflow-hidden rounded-xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#191625]">
                <div className="border-b border-[#EFEBF7] px-4 py-2.5 dark:border-[#2A243C]">
                  <h4 className="text-[13.5px] font-bold">آخرین درخواست‌های ثبت‌شده کاربر</h4>
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-right text-[11.5px]">
                    <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1D1A2B]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">زمان</th>
                        <th className="px-3 py-2 font-semibold">عنوان</th>
                        <th className="px-3 py-2 font-semibold">مدل</th>
                        <th className="px-3 py-2 font-semibold">ورودی / خروجی</th>
                        <th className="px-3 py-2 font-semibold">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                      {dossier.recentLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-[#7D7692]">
                            هنوز مصرفی برای این کاربر ثبت نشده است.
                          </td>
                        </tr>
                      ) : (
                        dossier.recentLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="px-3 py-2 text-[#736B88] tabular-nums">
                              {new Date(log.timestamp).toLocaleString('fa-IR')}
                            </td>
                            <td className="max-w-[180px] truncate px-3 py-2">{log.chatTitle}</td>
                            <td dir="ltr" className="px-3 py-2 text-right font-mono">
                              {log.modelId}
                            </td>
                            <td className="px-3 py-2 tabular-nums">
                              {formatPersianNumber(log.inputTokens)} / {formatPersianNumber(log.outputTokens)}
                            </td>
                            <td className="px-3 py-2">{log.status || 'completed'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Account & Workspace operational KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">گفتگوها و مقالات</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[18px] font-bold tabular-nums">
                    <BookOpen className="h-4 w-4 text-[#6D28D9]" />
                    <span>{formatPersianNumber(u.workspaceChatsCount)}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">کتابخانه‌ها</div>
                  <div className="mt-1 text-[18px] font-bold tabular-nums">
                    {formatPersianNumber(u.workspaceLibrariesCount)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">نشست‌های فعال</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[18px] font-bold tabular-nums">
                    <Activity className="h-4 w-4 text-emerald-600" />
                    <span>{formatPersianNumber(u.activeSessionsCount)}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E0F0] bg-white p-3.5 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[11px] text-[#736B88]">تاریخ عضویت</div>
                  <div className="mt-1 text-[13.5px] font-bold tabular-nums">
                    {new Date(u.createdAt).toLocaleDateString('fa-IR')}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]">
                <h4 className="mb-3 text-[13.5px] font-bold">اطلاعات هویتی و تحصیلی ثبت‌شده</h4>
                <div className="grid grid-cols-1 gap-2.5 text-[12.5px] sm:grid-cols-2 md:grid-cols-3">
                  <div>
                    <span className="text-[#736B88]">نام کامل: </span>
                    <span className="font-semibold">{u.name}</span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">نوع پنل: </span>
                    <span className="font-semibold">
                      {u.accountType === 'researcher' ? 'پژوهشگر / استاد' : 'دانشجو'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">مقطع / مرتبه: </span>
                    <span className="font-semibold">{u.profile?.academicLevel || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">دانشگاه: </span>
                    <span className="font-semibold">{u.profile?.university || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">رشته و گرایش: </span>
                    <span className="font-semibold">
                      {[u.profile?.major, u.profile?.specialization].filter(Boolean).join(' · ') || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">وضعیت تحصیلی: </span>
                    <span className="font-semibold">{u.profile?.educationStatus || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">سال ورود / فراغت: </span>
                    <span className="font-semibold tabular-nums">{u.profile?.entryYear || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">شماره همراه: </span>
                    <span dir="ltr" className="font-mono font-semibold">
                      {u.profile?.phone || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#736B88]">کد ملی: </span>
                    <span dir="ltr" className="font-mono font-semibold">
                      {u.profile?.nationalIdMasked || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {!u.isEnvAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#191625]">
                  <div className="text-[12.5px]">
                    <div className="font-bold">کنترل دسترسی و نشست‌های امنیتی</div>
                    <div className="text-[11.5px] text-[#736B88]">
                      پذیرش قوانین:{' '}
                      {u.acceptedLegalAt
                        ? new Date(u.acceptedLegalAt).toLocaleDateString('fa-IR')
                        : 'ثبت‌نشده'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRevokeSessions()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCD6EA] px-3 text-[12px] font-medium hover:border-[#7C3AED] dark:border-[#322C47]"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>خروج اجباری (لغو نشست‌ها)</span>
                    </button>
                    <span
                      className={`inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[12px] font-semibold ${
                        u.disabled
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>{u.disabled ? 'مسدودشده' : 'حساب فعال'}</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
