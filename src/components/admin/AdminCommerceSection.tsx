import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminOverview,
  PurchaseStatus,
  SubscriptionCycle,
  SubscriptionPlan,
  UserSubscriptionRecord,
} from '../../types';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';

interface AdminCommerceSectionProps {
  mode: 'subscriptions' | 'purchases';
  overview: AdminOverview;
  onOverviewUpdated: (next: AdminOverview) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CYCLE_LABEL: Record<SubscriptionCycle, string> = {
  monthly: 'ماهانه',
  quarterly: 'فصلی (۳ ماهه)',
  yearly: 'سالانه',
};

const PURCHASE_STATUS_LABEL: Record<PurchaseStatus, string> = {
  paid: 'پرداخت موفق',
  pending: 'در انتظار تأیید',
  failed: 'ناموفق',
  refunded: 'بازگشت وجه',
};

export function AdminCommerceSection({
  mode,
  overview,
  onOverviewUpdated,
  onNotify,
}: AdminCommerceSectionProps) {
  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [planAudience, setPlanAudience] = useState<'student' | 'researcher' | 'institution'>('student');
  const [planDesc, setPlanDesc] = useState('');
  const [planPrice, setPlanPrice] = useState('0');
  const [planCycle, setPlanCycle] = useState<SubscriptionCycle>('monthly');
  const [planTokens, setPlanTokens] = useState('150000');
  const [planRequests, setPlanRequests] = useState('250');
  const [planRank, setPlanRank] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [planFeatures, setPlanFeatures] = useState('');
  const [planActive, setPlanActive] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);

  // Assign subscription state
  const [subUserId, setSubUserId] = useState(overview.users[0]?.id || '');
  const [subPlanId, setSubPlanId] = useState(overview.plans[0]?.id || '');
  const [subStatus, setSubStatus] = useState<UserSubscriptionRecord['status']>('active');
  const [subNote, setSubNote] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  // Purchases state
  const [purchaseFilter, setPurchaseFilter] = useState<'all' | PurchaseStatus>('all');
  const [purchaseUserFilter, setPurchaseUserFilter] = useState<string>('all');
  const [purchaseQuery, setPurchaseQuery] = useState('');
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purUserId, setPurUserId] = useState(overview.users[0]?.id || '');
  const [purPlanId, setPurPlanId] = useState(overview.plans[0]?.id || '');
  const [purAmount, setPurAmount] = useState('');
  const [purGatewayId, setPurGatewayId] = useState(overview.paymentGateways[0]?.id || 'zarinpal');
  const [purStatus, setPurStatus] = useState<PurchaseStatus>('paid');
  const [purNote, setPurNote] = useState('');
  const [savingPurchase, setSavingPurchase] = useState(false);

  const openPlanEditor = (plan?: SubscriptionPlan) => {
    if (plan) {
      setEditingPlanId(plan.id);
      setPlanName(plan.name);
      setPlanAudience(plan.targetAudience);
      setPlanDesc(plan.description);
      setPlanPrice(String(plan.priceToman));
      setPlanCycle(plan.billingCycle);
      setPlanTokens(String(plan.dailyTokenLimit));
      setPlanRequests(String(plan.dailyRequestLimit));
      setPlanRank(plan.allowedPowerRank);
      setPlanFeatures(plan.features.join('\n'));
      setPlanActive(plan.active);
    } else {
      setEditingPlanId(null);
      setPlanName('');
      setPlanAudience('student');
      setPlanDesc('');
      setPlanPrice('190000');
      setPlanCycle('monthly');
      setPlanTokens('180000');
      setPlanRequests('250');
      setPlanRank(4);
      setPlanFeatures('');
      setPlanActive(true);
    }
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (savingPlan) return;
    setSavingPlan(true);
    try {
      const url = editingPlanId
        ? `/api/admin/plans/${encodeURIComponent(editingPlanId)}`
        : '/api/admin/plans';
      const method = editingPlanId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          name: planName.trim(),
          targetAudience: planAudience,
          description: planDesc.trim(),
          priceToman: Number(planPrice) || 0,
          billingCycle: planCycle,
          dailyTokenLimit: Number(planTokens) || 60000,
          dailyRequestLimit: Number(planRequests) || 100,
          allowedPowerRank: planRank,
          features: planFeatures
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
          active: planActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره پلن.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setPlanModalOpen(false);
      onNotify(editingPlanId ? 'پلن اشتراک ویرایش شد.' : 'پلن اشتراک جدید ایجاد شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره پلن.', true);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      const res = await fetch(`/api/admin/plans/${encodeURIComponent(planId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در حذف پلن.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      onNotify('پلن اشتراک حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف پلن.', true);
    }
  };

  const handleAssignSubscription = async (e: FormEvent) => {
    e.preventDefault();
    if (!subUserId || !subPlanId || savingSub) return;
    setSavingSub(true);
    try {
      const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(subUserId)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          planId: subPlanId,
          status: subStatus,
          note: subNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت اشتراک کاربر.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setSubNote('');
      onNotify('اشتراک کاربر با موفقیت به‌روزرسانی و سهمیه اعمال شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت اشتراک کاربر.', true);
    } finally {
      setSavingSub(false);
    }
  };

  const handleCreatePurchase = async (e: FormEvent) => {
    e.preventDefault();
    if (!purUserId || !purPlanId || savingPurchase) return;
    setSavingPurchase(true);
    try {
      const res = await fetch('/api/admin/purchases', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          userId: purUserId,
          planId: purPlanId,
          amountToman: purAmount.trim() ? Number(purAmount) : undefined,
          gatewayId: purGatewayId,
          status: purStatus,
          note: purNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ثبت تراکنش.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setPurchaseModalOpen(false);
      setPurAmount('');
      setPurNote('');
      onNotify('تراکنش خرید در دفتر کل ثبت شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت تراکنش.', true);
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleUpdatePurchaseStatus = async (purchaseId: string, status: PurchaseStatus) => {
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
      onNotify('وضعیت تراکنش به‌روزرسانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت تراکنش.', true);
    }
  };

  const filteredPurchases = useMemo(() => {
    const q = purchaseQuery.trim().toLowerCase();
    return overview.purchases.filter((p) => {
      if (purchaseFilter !== 'all' && p.status !== purchaseFilter) return false;
      if (purchaseUserFilter !== 'all' && p.userId !== purchaseUserFilter) return false;
      if (!q) return true;
      return (
        p.userName.toLowerCase().includes(q) ||
        p.userIdentifier.toLowerCase().includes(q) ||
        p.trackingCode.toLowerCase().includes(q) ||
        p.planName.toLowerCase().includes(q)
      );
    });
  }, [overview.purchases, purchaseFilter, purchaseUserFilter, purchaseQuery]);

  if (mode === 'subscriptions') {
    return (
      <div className="space-y-5">
        {/* Plans header + list */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              پلن‌های اشتراک و سهمیه پایه
            </h2>
            <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
              تخصیص یک پلن فعال به هر کاربر به‌صورت خودکار سقف توکن و درخواست روزانه او را تنظیم می‌کند.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openPlanEditor()}
            className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
          >
            <Plus className="h-4 w-4" />
            <span>پلن جدید</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {overview.plans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      {plan.name}
                    </h3>
                    <div className="mt-0.5 text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
                      {plan.targetAudience === 'student'
                        ? 'مخاطب: دانشجو'
                        : plan.targetAudience === 'researcher'
                          ? 'مخاطب: پژوهشگر / استاد'
                          : 'مخاطب: سازمانی / آزمایشگاه'}{' '}
                      · {CYCLE_LABEL[plan.billingCycle]} ·{' '}
                      <span className={plan.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
                        {plan.active ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>
                  </div>
                  <div className="text-left tabular-nums">
                    <div className="text-[15px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                      {plan.priceToman === 0
                        ? 'رایگان'
                        : `${formatPersianNumber(plan.priceToman)} تومان`}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-[12.5px] leading-6 text-[#57506B] dark:text-[#B9B2CE]">
                  {plan.description}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 border-y border-[#F2EEF9] py-2 text-[12px] tabular-nums dark:border-[#262138]">
                  <span>سقف توکن: {formatPersianNumber(plan.dailyTokenLimit)}</span>
                  <span>سقف درخواست: {formatPersianNumber(plan.dailyRequestLimit)}</span>
                  <span>حداکثر قدرت مدل: سطح {formatPersianNumber(plan.allowedPowerRank)} از ۵</span>
                </div>
                {plan.features.length > 0 && (
                  <ul className="mt-2.5 space-y-1 text-[12px] text-[#5C5570] dark:text-[#ABA4BE]">
                    {plan.features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => openPlanEditor(plan)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6EA] px-2.5 py-1 text-[12px] font-medium hover:border-[#7C3AED] dark:border-[#322C47]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>ویرایش</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeletePlan(plan.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Assign Subscription to User */}
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            اختصاص یا تغییر اشتراک کاربر
          </h3>
          <form onSubmit={handleAssignSubscription} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={subUserId}
              onChange={(e) => setSubUserId(e.target.value)}
              className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              {overview.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.username || u.email || u.id})
                </option>
              ))}
            </select>
            <select
              value={subPlanId}
              onChange={(e) => setSubPlanId(e.target.value)}
              className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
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
              className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              <option value="active">فعال</option>
              <option value="trial">دوره آزمایشی</option>
              <option value="expired">منقضی‌شده</option>
              <option value="cancelled">لغوشده</option>
            </select>
            <input
              value={subNote}
              onChange={(e) => setSubNote(e.target.value)}
              placeholder="یادداشت مدیریتی (اختیاری)"
              className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
            />
            <button
              type="submit"
              disabled={savingSub}
              className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
            >
              {savingSub ? 'در حال ثبت...' : 'اعمال اشتراک'}
            </button>
          </form>

          {/* Active Subscriptions List */}
          <div className="mt-4 overflow-x-auto border-t border-[#F0ECF8] pt-3 dark:border-[#262138]">
            <table className="w-full text-right text-[12.5px]">
              <thead className="text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
                <tr>
                  <th className="py-2 font-semibold">کاربر</th>
                  <th className="py-2 font-semibold">پلن</th>
                  <th className="py-2 font-semibold">وضعیت</th>
                  <th className="py-2 font-semibold">تاریخ انقضا</th>
                  <th className="py-2 font-semibold">یادداشت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F0FA] dark:divide-[#242034]">
                {overview.subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#7D7692]">
                      هنوز اشتراک اختصاصی‌شده‌ای ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  overview.subscriptions.map((s) => {
                    const owner = overview.users.find((u) => u.id === s.userId);
                    return (
                      <tr key={s.userId}>
                        <td className="py-2.5 font-medium">{owner?.name || s.userId}</td>
                        <td className="py-2.5">{s.planName}</td>
                        <td className="py-2.5">
                          {s.status === 'active'
                            ? 'فعال'
                            : s.status === 'trial'
                              ? 'آزمایشی'
                              : s.status === 'expired'
                                ? 'منقضی'
                                : 'لغوشده'}
                        </td>
                        <td className="py-2.5 tabular-nums">
                          {new Date(s.expiresAt).toLocaleDateString('fa-IR')}
                        </td>
                        <td className="py-2.5 text-[#736B88]">{s.note || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Plan Editor Modal */}
        {planModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
            onClick={() => setPlanModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-[15px] font-bold">
                  {editingPlanId ? 'ویرایش پلن اشتراک' : 'ایجاد پلن اشتراک جدید'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-lg p-1 text-[#736B88]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSavePlan} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">نام پلن</label>
                    <input
                      required
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">مخاطب هدف</label>
                    <select
                      value={planAudience}
                      onChange={(e) =>
                        setPlanAudience(e.target.value as 'student' | 'researcher' | 'institution')
                      }
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="student">دانشجو</option>
                      <option value="researcher">پژوهشگر / استاد</option>
                      <option value="institution">آزمایشگاه / سازمان</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">توضیحات</label>
                  <input
                    value={planDesc}
                    onChange={(e) => setPlanDesc(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">مبلغ (تومان)</label>
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={planPrice}
                      onChange={(e) => setPlanPrice(e.target.value)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">دوره صورت‌حساب</label>
                    <select
                      value={planCycle}
                      onChange={(e) => setPlanCycle(e.target.value as SubscriptionCycle)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="monthly">ماهانه</option>
                      <option value="quarterly">فصلی</option>
                      <option value="yearly">سالانه</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">سطح دسترسی مدل</label>
                    <select
                      value={planRank}
                      onChange={(e) => setPlanRank(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value={1}>سطح ۱ (کم)</option>
                      <option value={2}>سطح ۲ (سبک)</option>
                      <option value={3}>سطح ۳ (متوسط)</option>
                      <option value={4}>سطح ۴ (خوب)</option>
                      <option value={5}>سطح ۵ (همه مدل‌ها)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">سقف توکن روزانه</label>
                    <input
                      type="number"
                      min={1000}
                      dir="ltr"
                      value={planTokens}
                      onChange={(e) => setPlanTokens(e.target.value)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium">سقف درخواست روزانه</label>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={planRequests}
                      onChange={(e) => setPlanRequests(e.target.value)}
                      className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">
                    ویژگی‌های پلن (هر خط یک مورد)
                  </label>
                  <textarea
                    rows={3}
                    value={planFeatures}
                    onChange={(e) => setPlanFeatures(e.target.value)}
                    className="w-full rounded-xl border border-[#DCD6EA] bg-white p-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <label className="flex items-center gap-2 text-[12.5px]">
                  <input
                    type="checkbox"
                    checked={planActive}
                    onChange={(e) => setPlanActive(e.target.checked)}
                    className="accent-[#6D28D9]"
                  />
                  <span>این پلن برای کاربران فعال باشد</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPlanModalOpen(false)}
                    className="h-9.5 rounded-xl border border-[#DCD6EA] px-4 text-[12.5px]"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingPlan}
                    className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white"
                  >
                    {savingPlan ? 'در حال ذخیره...' : 'ذخیره پلن'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Purchases & Invoices section
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[11.5px] text-[#736B88]">فروش ناخالص تأییدشده</div>
          <div className="mt-1 text-[19px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
            {formatPersianNumber(overview.paidRevenueToman)} تومان
          </div>
          <div className="mt-1 text-[11px] text-[#7D7692]">
            {formatPersianNumber(overview.paidPurchasesCount)} تراکنش موفق
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[11.5px] text-[#736B88]">درآمد خالص (پس از مالیات و کارمزد)</div>
          <div className="mt-1 text-[19px] font-bold tabular-nums">
            {formatPersianNumber(overview.netRevenueToman)} تومان
          </div>
          <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
            مالیات: {formatPersianNumber(overview.estimatedVatToman)} · کارمزد:{' '}
            {formatPersianNumber(overview.estimatedGatewayFeesToman)} تومان
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[11.5px] text-[#736B88]">در انتظار / بازگشت وجه</div>
          <div className="mt-1 text-[19px] font-bold tabular-nums">
            {formatPersianNumber(overview.pendingAmountToman)} تومان
          </div>
          <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
            بازگشت وجه: {formatPersianNumber(overview.refundedAmountToman)} تومان (
            {formatPersianNumber(overview.refundedPurchasesCount)} مورد)
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[11.5px] text-[#736B88]">تنظیمات مالیات و پیشوند فاکتور</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[16px] font-bold tabular-nums">
            <span>مالیات {formatPersianNumber(overview.platform.vatPercentage)}٪</span>
            <span className="text-[#9E96B4]">·</span>
            <span dir="ltr" className="inline-block font-mono">
              {overview.platform.invoicePrefix}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#7D7692]">
            ARPU کل: {formatPersianNumber(overview.arpuToman)} تومان
          </div>
        </div>
      </div>

      {/* Breakdown by Gateway & Plan */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <h3 className="text-[13.5px] font-bold">عملکرد مالی درگاه‌های پرداخت</h3>
          <div className="mt-2.5 space-y-1.5 text-[12px]">
            {overview.gatewayBreakdown.map((g) => (
              <div
                key={g.gatewayId}
                className="flex items-center justify-between border-b border-[#F3EFFA] pb-1.5 dark:border-[#252036]"
              >
                <span className="font-medium">
                  {g.gatewayName}{' '}
                  <span className="text-[11px] text-[#7D7692]">({formatPersianNumber(g.commissionPct)}٪ کارمزد)</span>
                </span>
                <span className="tabular-nums text-[#544E68] dark:text-[#C5BED8]">
                  {formatPersianNumber(g.paidToman)} تومان · {formatPersianNumber(g.paidCount)} موفق ·{' '}
                  {formatPersianNumber(g.pendingCount)} در انتظار
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <h3 className="text-[13.5px] font-bold">فروش و مشترکین به تفکیک پلن</h3>
          <div className="mt-2.5 space-y-1.5 text-[12px]">
            {overview.planBreakdown.map((pl) => (
              <div
                key={pl.planId}
                className="flex items-center justify-between border-b border-[#F3EFFA] pb-1.5 dark:border-[#252036]"
              >
                <span className="font-medium">
                  {pl.planName}{' '}
                  <span className="text-[11px] text-[#7D7692]">
                    ({formatPersianNumber(pl.activeSubscribers)} مشترک فعال)
                  </span>
                </span>
                <span className="tabular-nums text-[#544E68] dark:text-[#C5BED8]">
                  {formatPersianNumber(pl.revenueToman)} تومان ({formatPersianNumber(pl.paidPurchaseCount)} خرید)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={purchaseQuery}
            onChange={(e) => setPurchaseQuery(e.target.value)}
            placeholder="جستجوی کاربر یا کد رهگیری..."
            className="h-9.5 w-52 rounded-xl border border-[#DCD6EA] bg-[#FAF8FE] px-3 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#2E2942] dark:bg-[#1C1829]"
          />
          <select
            value={purchaseUserFilter}
            onChange={(e) => setPurchaseUserFilter(e.target.value)}
            aria-label="فیلتر بر اساس کاربر"
            className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#2E2942] dark:bg-[#1C1829]"
          >
            <option value="all">همه کاربران</option>
            {overview.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.username || u.email || u.id})
              </option>
            ))}
          </select>
          <select
            value={purchaseFilter}
            onChange={(e) => setPurchaseFilter(e.target.value as 'all' | PurchaseStatus)}
            className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#2E2942] dark:bg-[#1C1829]"
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="paid">پرداخت موفق</option>
            <option value="pending">در انتظار تأیید</option>
            <option value="failed">ناموفق</option>
            <option value="refunded">بازگشت وجه</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/admin/purchases/export.csv"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12px] font-medium hover:border-[#7C3AED] dark:border-[#322C47] dark:bg-[#1C1829]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>خروجی CSV</span>
          </a>
          <button
            type="button"
            onClick={() => setPurchaseModalOpen(true)}
            className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت خرید / فاکتور</span>
          </button>
        </div>
      </div>

      {/* Purchases Ledger */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12.5px]">
            <thead className="border-b border-[#EFEBF7] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
              <tr>
                <th className="px-4 py-3 font-semibold">کد رهگیری</th>
                <th className="px-3 py-3 font-semibold">کاربر</th>
                <th className="px-3 py-3 font-semibold">پلن</th>
                <th className="px-3 py-3 font-semibold">درگاه</th>
                <th className="px-3 py-3 font-semibold">مبلغ</th>
                <th className="px-3 py-3 font-semibold">وضعیت</th>
                <th className="px-3 py-3 font-semibold">تاریخ</th>
                <th className="px-4 py-3 text-left font-semibold">مدیریت وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#7D7692]">
                    <Receipt className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    تراکنش مالی ثبت نشده است.
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF8FE] dark:hover:bg-[#1C182A]">
                    <td dir="ltr" className="px-4 py-3 text-right font-mono text-[12px] font-semibold">
                      {p.trackingCode}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{p.userName}</div>
                      <div dir="ltr" className="text-right font-mono text-[11px] text-[#736B88]">
                        {p.userIdentifier}
                      </div>
                    </td>
                    <td className="px-3 py-3">{p.planName}</td>
                    <td className="px-3 py-3 text-[#5C5570] dark:text-[#ABA4BE]">
                      <span className="inline-flex items-center gap-1">
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>{p.gatewayName}</span>
                      </span>
                    </td>
                    <td className="px-3 py-3 font-semibold tabular-nums">
                      {formatPersianNumber(p.amountToman)} تومان
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={
                          p.status === 'paid'
                            ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                            : p.status === 'pending'
                              ? 'font-semibold text-amber-700 dark:text-amber-400'
                              : 'font-semibold text-rose-700 dark:text-rose-400'
                        }
                      >
                        {PURCHASE_STATUS_LABEL[p.status]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11.5px] text-[#736B88] tabular-nums">
                      {new Date(p.createdAt).toLocaleString('fa-IR')}
                    </td>
                    <td className="px-4 py-3 text-left whitespace-nowrap">
                      <select
                        value={p.status}
                        onChange={(e) =>
                          void handleUpdatePurchaseStatus(p.id, e.target.value as PurchaseStatus)
                        }
                        aria-label={`تغییر وضعیت تراکنش ${p.trackingCode}`}
                        className="h-8 rounded-lg border border-[#DCD6EA] bg-white px-2 text-[11.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                      >
                        <option value="paid">تأیید‌شده (پرداخت موفق)</option>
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

      {/* Create Manual Purchase Modal */}
      {purchaseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
          onClick={() => setPurchaseModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[15px] font-bold">ثبت تراکنش خرید دستی</h3>
              <button
                type="button"
                onClick={() => setPurchaseModalOpen(false)}
                className="rounded-lg p-1 text-[#736B88]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePurchase} className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium">کاربر</label>
                <select
                  value={purUserId}
                  onChange={(e) => setPurUserId(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                >
                  {overview.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.username || u.email || u.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">پلن اشتراک</label>
                  <select
                    value={purPlanId}
                    onChange={(e) => setPurPlanId(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  >
                    {overview.plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">درگاه پرداخت</label>
                  <select
                    value={purGatewayId}
                    onChange={(e) => setPurGatewayId(e.target.value as typeof purGatewayId)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  >
                    {overview.paymentGateways.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">مبلغ (اختیاری)</label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={purAmount}
                    onChange={(e) => setPurAmount(e.target.value)}
                    placeholder="پیش‌فرض پلن"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">وضعیت</label>
                  <select
                    value={purStatus}
                    onChange={(e) => setPurStatus(e.target.value as PurchaseStatus)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                  >
                    <option value="paid">پرداخت موفق (فعال‌سازی فوری اشتراک)</option>
                    <option value="pending">در انتظار تأیید</option>
                    <option value="failed">ناموفق</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">توضیحات</label>
                <input
                  value={purNote}
                  onChange={(e) => setPurNote(e.target.value)}
                  placeholder="مثلاً واریز کارت به کارت / فاکتور سازمانی"
                  className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPurchaseModalOpen(false)}
                  className="h-9.5 rounded-xl border border-[#DCD6EA] px-4 text-[12.5px]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={savingPurchase}
                  className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white"
                >
                  {savingPurchase ? 'در حال ثبت...' : 'ثبت تراکنش'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
