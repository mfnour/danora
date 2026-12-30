import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, Receipt, Search } from 'lucide-react';
import type { AccountType, AuthUser, PurchaseStatus, SubscriptionPlan, UserServiceDesk } from '../../types';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';
import { filterPlansForAccountType } from '../../utils/subscriptionAccess';

interface UserFinancialTabProps {
  desk: UserServiceDesk;
  accountType?: AccountType;
  userRole?: 'admin' | 'user';
  onDeskUpdated: (next: UserServiceDesk) => void;
  onUserUpdated?: (user: AuthUser) => void;
  onOpenSubscriptions?: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CYCLE_LABELS: Record<SubscriptionPlan['billingCycle'], string> = {
  monthly: 'ماهانه',
  quarterly: 'فصلی (۳ ماهه)',
  yearly: 'سالانه',
};

const SUB_STATUS_LABELS: Record<string, string> = {
  active: 'فعال',
  trial: 'دوره آزمایشی',
  expired: 'منقضی‌شده',
  cancelled: 'لغوشده',
};

const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  paid: 'پرداخت موفق',
  pending: 'در انتظار پرداخت / تأیید',
  failed: 'ناموفق',
  refunded: 'بازگشت وجه',
};

export function UserFinancialTab({
  desk,
  accountType,
  userRole,
  onDeskUpdated,
  onUserUpdated,
  onOpenSubscriptions,
  onNotify,
}: UserFinancialTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseStatus>('all');

  const rolePlans = useMemo(
    () => filterPlansForAccountType(desk.availablePlans, accountType, userRole, false),
    [desk.availablePlans, accountType, userRole],
  );
  const paidPlans = useMemo(
    () => rolePlans.filter((p) => p.priceToman > 0),
    [rolePlans],
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    paidPlans[0]?.id || '',
  );
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>(
    desk.enabledGateways[0]?.id || '',
  );
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectivePlanId = paidPlans.some((p) => p.id === selectedPlanId)
    ? selectedPlanId
    : paidPlans[0]?.id || '';
  const effectiveGatewayId = desk.enabledGateways.some((g) => g.id === selectedGatewayId)
    ? selectedGatewayId
    : desk.enabledGateways[0]?.id || '';

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return desk.financial.purchases.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.trackingCode.toLowerCase().includes(q) ||
        p.planName.toLowerCase().includes(q) ||
        p.gatewayName.toLowerCase().includes(q)
      );
    });
  }, [desk.financial.purchases, search, statusFilter]);

  const handleRequestInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectivePlanId || !effectiveGatewayId || submitting) return;
    const selectedGw = desk.enabledGateways.find((g) => g.id === effectiveGatewayId);
    setSubmitting(true);
    try {
      const res = await fetch('/api/account/purchases', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          planId: effectivePlanId,
          gatewayId: effectiveGatewayId,
          completeSandbox: Boolean(selectedGw?.sandbox),
          note: orderNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'ثبت درخواست اشتراک ناموفق بود.');
      }
      if (data.serviceDesk) {
        onDeskUpdated(data.serviceDesk as UserServiceDesk);
      }
      if (data.user && onUserUpdated) {
        onUserUpdated(data.user as AuthUser);
      }
      setOrderNote('');
      onNotify(
        data.purchase?.status === 'paid'
          ? `اشتراک با کد رهگیری ${data.purchase?.trackingCode || ''} با موفقیت فعال شد.`
          : `فاکتور سفارش با کد رهگیری ${data.purchase?.trackingCode || ''} ثبت شد و در بخش سوابق مالی قابل پیگیری است.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت سفارش.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlanObj = paidPlans.find((p) => p.id === effectivePlanId) || null;
  const estimatedVat = selectedPlanObj
    ? Math.round((selectedPlanObj.priceToman * desk.vatPercentage) / (100 + desk.vatPercentage))
    : 0;

  return (
    <div className="space-y-6">
      {/* Financial KPI strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">جمع پرداختی‌های موفق</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
            {formatPersianNumber(desk.financial.totalPaidToman)} تومان
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            {formatPersianNumber(desk.financial.paidPurchasesCount)} تراکنش تأییدشده از{' '}
            {formatPersianNumber(desk.financial.totalPurchasesCount)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">در انتظار / بازگشت وجه</div>
          <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
            {formatPersianNumber(desk.financial.pendingAmountToman)} تومان
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            بازگشت وجه: {formatPersianNumber(desk.financial.refundedAmountToman)} تومان
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">اشتراک فعلی حساب</div>
          <div className="mt-1.5 truncate text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {desk.activePlan?.name || 'پایه (پیش‌فرض سرور)'}
          </div>
          <div className="mt-1 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            {desk.subscription
              ? `وضعیت: ${SUB_STATUS_LABELS[desk.subscription.status] || desk.subscription.status}`
              : 'سقف پیش‌فرض پلتفرم'}
            {desk.subscription?.expiresAt
              ? ` · تا ${new Date(desk.subscription.expiresAt).toLocaleDateString('fa-IR')}`
              : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">آخرین درگاه و مالیات</div>
          <div className="mt-1.5 truncate text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {desk.financial.lastGatewayName || '—'}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
            <span>مالیات {formatPersianNumber(desk.vatPercentage)}٪</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="inline-block font-mono">
              {desk.invoicePrefix}
            </span>
          </div>
        </div>
      </div>

      {/* Available Subscription Plans + Self-Service Invoice Request */}
      <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBF7] pb-3.5 dark:border-[#262236]">
          <div>
            <h2 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              پلن‌های اشتراک متناسب با حساب شما
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#736B88] dark:text-[#9D95B4]">
              مقایسه دقیق سقف روزانه توکن، درخواست و سطح دسترسی مدل‌ها همراه با خرید و فعال‌سازی
            </p>
          </div>
          {onOpenSubscriptions && (
            <button
              type="button"
              onClick={onOpenSubscriptions}
              className="rounded-xl border border-[#DCD6EA] bg-[#FAF8FE] px-3 py-1.5 text-[12px] font-semibold text-[#5B21B6] transition-colors hover:border-[#C4B5FD] hover:bg-[#F1ECFC] dark:border-[#342E4B] dark:bg-[#1E1A2D] dark:text-[#C4B5FD]"
            >
              باز کردن صفحه کامل اشتراک‌ها و مقایسه
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {rolePlans.map((plan) => {
            const isCurrent = desk.activePlan?.id === plan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#7C3AED] bg-[#F7F3FE] dark:border-[#8B5CF6] dark:bg-[#221A3B]'
                    : 'border-[#E6E1F0] bg-[#FCFBFE] dark:border-[#2B253E] dark:bg-[#1C1829]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      {plan.name}
                    </h3>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B21B6] dark:text-[#DDD6FE]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>فعال</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-[17px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {plan.priceToman === 0
                      ? 'رایگان'
                      : `${formatPersianNumber(plan.priceToman)} تومان`}
                    {plan.priceToman > 0 && (
                      <span className="mr-1 text-[11px] font-normal text-[#736B88] dark:text-[#9D95B4]">
                        / {CYCLE_LABELS[plan.billingCycle]}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#665F7B] dark:text-[#A49DB8]">
                    {plan.description}
                  </p>
                  <dl className="mt-3 space-y-1 border-t border-[#ECE7F5] pt-2.5 text-[11.5px] tabular-nums dark:border-[#2E2844]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7A7290]">سقف توکن روزانه</dt>
                      <dd className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(plan.dailyTokenLimit)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7A7290]">سقف درخواست</dt>
                      <dd className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(plan.dailyRequestLimit)} / روز
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7A7290]">سطح قدرت مدل</dt>
                      <dd className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        سطح {formatPersianNumber(plan.allowedPowerRank)} از ۵
                      </dd>
                    </div>
                  </dl>
                </div>

                {plan.priceToman > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`mt-3 w-full rounded-xl px-3 py-2 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      effectivePlanId === plan.id
                        ? 'bg-[#6D28D9] text-white'
                        : 'border border-[#DCD6EA] bg-white text-[#3C3552] hover:border-[#C4B5FD] dark:border-[#342E4B] dark:bg-[#171422] dark:text-[#DFDBF0]'
                    }`}
                  >
                    {effectivePlanId === plan.id ? 'انتخاب‌شده برای سفارش' : 'انتخاب این پلن'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Invoice / Order form */}
        {paidPlans.length > 0 && (
          <form
            onSubmit={(e) => void handleRequestInvoice(e)}
            className="mt-5 border-t border-[#EFEBF7] pt-4 dark:border-[#262236]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                <CreditCard className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                <span>صدور فاکتور و ثبت درخواست خرید اشتراک</span>
              </div>
              {selectedPlanObj && (
                <span className="text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                  مبلغ قابل پرداخت: {formatPersianNumber(selectedPlanObj.priceToman)} تومان (شامل{' '}
                  {formatPersianNumber(estimatedVat)} تومان ارزش افزوده محاسبه‌شده)
                </span>
              )}
            </div>

            {desk.enabledGateways.length === 0 ? (
              <p className="mt-2 text-[12px] text-amber-700 dark:text-amber-300">
                در حال حاضر درگاه پرداخت فعالی توسط مدیر سیستم پیکربندی نشده است.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                <select
                  value={effectivePlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  aria-label="انتخاب پلن اشتراک برای سفارش"
                  className="h-10 min-w-0 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#F4F2FA]"
                >
                  {paidPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatPersianNumber(p.priceToman)} تومان)
                    </option>
                  ))}
                </select>

                <select
                  value={effectiveGatewayId}
                  onChange={(e) => setSelectedGatewayId(e.target.value)}
                  aria-label="انتخاب درگاه پرداخت"
                  className="h-10 min-w-0 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#F4F2FA]"
                >
                  {desk.enabledGateways.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} {g.sandbox ? '(آزمایشی)' : ''}
                    </option>
                  ))}
                </select>

                <input
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="توضیحات اختیاری سفارش..."
                  aria-label="توضیحات سفارش"
                  className="h-10 min-w-0 rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#F4F2FA]"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 shrink-0 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60 whitespace-nowrap dark:bg-[#7C3AED]"
                >
                  {submitting ? 'در حال ثبت...' : 'ثبت فاکتور سفارش'}
                </button>
              </div>
            )}
          </form>
        )}
      </section>

      {/* Personal Billing & Purchase Ledger */}
      <section className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF7] px-5 py-3.5 dark:border-[#262236]">
          <div>
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              سوابق پرداخت‌ها و فاکتورهای من ({formatPersianNumber(filteredPurchases.length)})
            </h2>
            <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
              جزئیات کد رهگیری، درگاه پرداخت، مبلغ و وضعیت تأیید هر تراکنش
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#807896]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو کد رهگیری یا پلن..."
                aria-label="جستجو در فاکتورها"
                className="h-9 w-52 rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] pr-8 pl-2.5 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseStatus)}
              aria-label="فیلتر وضعیت فاکتور"
              className="h-9 rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-2.5 text-[12px] dark:border-[#322C47] dark:bg-[#1C1829]"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="paid">پرداخت موفق</option>
              <option value="pending">در انتظار</option>
              <option value="failed">ناموفق</option>
              <option value="refunded">بازگشت وجه</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12.5px]">
            <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1D1A2B] dark:text-[#9F98B4]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">کد رهگیری</th>
                <th className="px-4 py-2.5 font-semibold">پلن اشتراک</th>
                <th className="px-4 py-2.5 font-semibold">درگاه</th>
                <th className="px-4 py-2.5 font-semibold">مبلغ</th>
                <th className="px-4 py-2.5 font-semibold">وضعیت</th>
                <th className="px-4 py-2.5 font-semibold">تاریخ ثبت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#7D7692]">
                    <Receipt className="mx-auto mb-2 h-6 w-6 opacity-45" />
                    <div>هنوز تراکنش مالی برای حساب شما ثبت نشده است.</div>
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1D1A2B]"
                  >
                    <td dir="ltr" className="px-4 py-2.5 text-right font-mono font-semibold">
                      {p.trackingCode}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[#1A1626] dark:text-[#F4F2FA]">
                        {p.planName}
                      </div>
                      {p.note && (
                        <div className="text-[11px] text-[#7D7692] dark:text-[#9089A8]">{p.note}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#554E6A] dark:text-[#BEB7D3]">
                      {p.gatewayName}
                    </td>
                    <td className="px-4 py-2.5 font-semibold tabular-nums">
                      {formatPersianNumber(p.amountToman)} تومان
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-[12px] font-semibold ${
                          p.status === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : p.status === 'pending'
                              ? 'text-amber-700 dark:text-amber-300'
                              : p.status === 'refunded'
                                ? 'text-slate-600 dark:text-slate-300'
                                : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {PURCHASE_STATUS_LABELS[p.status]}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                      {new Date(p.createdAt).toLocaleString('fa-IR')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
