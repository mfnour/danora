import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Check,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AccountType,
  AppView,
  AuthUser,
  PublicPlatformConfig,
  SubscriptionPlan,
  UserServiceDesk,
} from '../types';
import { AI_MODELS } from '../data/defaults';
import { authHeaders } from '../utils/authSession';
import { formatPersianNumber } from '../utils/articleLogic';
import {
  describeAllowedModelsSummary,
  filterPlansForAccountType,
  resolveEffectiveUserSubscription,
  resolvePlanBadgeLabel,
} from '../utils/subscriptionAccess';
import type { LegalDocId } from './LegalPageView';

interface SubscriptionsViewProps {
  user: AuthUser;
  platformConfig: PublicPlatformConfig | null;
  onUserUpdated: (user: AuthUser) => void;
  onNavigateView: (view: AppView) => void;
  onOpenLegalDoc: (docId: LegalDocId) => void;
}

const CYCLE_LABELS: Record<SubscriptionPlan['billingCycle'], string> = {
  monthly: 'ماهانه',
  quarterly: 'فصلی (۳ ماهه)',
  yearly: 'سالانه',
};

const AUDIENCE_LABELS: Record<SubscriptionPlan['targetAudience'], string> = {
  student: 'دانشجویی',
  researcher: 'پژوهشگر و استاد',
  institution: 'گروه پژوهشی و آزمایشگاه',
};

export function SubscriptionsView({
  user,
  platformConfig,
  onUserUpdated,
  onNavigateView,
  onOpenLegalDoc,
}: SubscriptionsViewProps) {
  const effectiveRole: AccountType = user.accountType === 'researcher' ? 'researcher' : 'student';
  const isResearcher = effectiveRole === 'researcher';

  const [desk, setDesk] = useState<UserServiceDesk | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAllAudiences, setShowAllAudiences] = useState(false);

  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>('');
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadDesk = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/account/service-desk', {
        headers: authHeaders(),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as UserServiceDesk;
        setDesk(data);
        if (data.enabledGateways.length > 0) {
          setSelectedGatewayId((curr) =>
            data.enabledGateways.some((g) => g.id === curr) ? curr : data.enabledGateways[0].id,
          );
        }
      }
    } catch {
      // Keep fallback plans from platformConfig
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDesk();
  }, [loadDesk, user.id]);

  const allPlans = useMemo(() => {
    const raw = desk?.availablePlans?.length ? desk.availablePlans : platformConfig?.plans || [];
    return raw.filter((p) => p.active);
  }, [desk?.availablePlans, platformConfig?.plans]);

  const displayedPlans = useMemo(
    () => filterPlansForAccountType(allPlans, effectiveRole, user.role, showAllAudiences),
    [allPlans, effectiveRole, user.role, showAllAudiences],
  );

  const effectiveSummary = useMemo(
    () => resolveEffectiveUserSubscription(user, desk?.activePlan, desk?.subscription),
    [user, desk?.activePlan, desk?.subscription],
  );

  const enabledGateways = desk?.enabledGateways || [];
  const selectedGateway =
    enabledGateways.find((g) => g.id === selectedGatewayId) || enabledGateways[0] || null;
  const vatPct = desk?.vatPercentage ?? 10;

  const handleConfirmPlan = async (plan: SubscriptionPlan, completeSandbox: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/account/purchases', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          planId: plan.id,
          gatewayId: selectedGateway?.id || 'zarinpal',
          completeSandbox,
          note: orderNote.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        purchase?: { trackingCode?: string; status?: string } | null;
        serviceDesk?: UserServiceDesk;
        user?: AuthUser;
      };
      if (!res.ok) {
        throw new Error(data.error || 'تغییر یا ثبت اشتراک ناموفق بود.');
      }
      if (data.serviceDesk) {
        setDesk(data.serviceDesk);
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setCheckoutPlan(null);
      setOrderNote('');

      if (plan.priceToman <= 0) {
        setFeedback({ text: `اشتراک شما به پلن «${plan.name}» تغییر یافت.` });
      } else if (data.purchase?.status === 'paid') {
        setFeedback({
          text: `اشتراک «${plan.name}» با موفقیت فعال شد (کد رهگیری: ${data.purchase.trackingCode || ''}). دسترسی مدل‌ها و سهمیه جدید هم‌اکنون در پنل شما اعمال شده است.`,
        });
      } else {
        setFeedback({
          text: `پیش‌فاکتور پلن «${plan.name}» با کد رهگیری ${data.purchase?.trackingCode || ''} ثبت شد و در بخش مالی میز کار قابل پیگیری است.`,
        });
      }
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'خطا در پردازش درخواست اشتراک.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-7 sm:px-6">
      {/* Header Banner */}
      <section className="rounded-3xl border border-[#DFD7F1] bg-gradient-to-l from-[#321763] via-[#4C1D95] to-[#6D28D9] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#EADFFF]">
              {isResearcher ? (
                <BookOpenCheck className="h-4 w-4" />
              ) : (
                <GraduationCap className="h-4 w-4" />
              )}
              <span>
                {isResearcher
                  ? 'تعرفه‌ها و اشتراک‌های پژوهشگران و هیئت علمی'
                  : 'تعرفه‌ها و اشتراک‌های ویژه دانشجویان'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D5C4FB]">متناسب با نوع حساب کاربری شما</span>
            </div>
            <h1 className="text-[clamp(1.35rem,2.3vw,1.8rem)] font-bold leading-snug">
              {isResearcher
                ? 'پلن‌های پژوهشی، داوری Q1 و آزمایشگاه‌های علمی'
                : 'پلن‌های اقتصادی دانشجویی، پایان‌نامه و مقالات دکتری'}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.7] text-[#E6DFFA]">
              {isResearcher
                ? 'تعرفه‌ها، سقف پردازش روزانه و امکانات تخصصی برای پژوهشگران و اعضای هیئت علمی با ظرفیت بالاتر، ابزار Response Letter و اولویت پردازش مدل‌های مرجع تنظیم شده است.'
                : 'بسته‌های دانشجویی با تعرفه حمایتی برای نگارش پروپوزال، پایان‌نامه کارشناسی ارشد و رساله دکتری طراحی شده‌اند و امکان ارتقا در هر لحظه وجود دارد.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateView('dashboard')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>سوابق مالی و فاکتورها</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('chat')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[12.5px] font-bold text-[#4C1D95] transition-colors hover:bg-[#F3EFFD] whitespace-nowrap"
            >
              <span>بازگشت به گفت‌وگو</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Active Plan Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[#DDD4F6]">اشتراک فعلی شما:</span>
            <span className="font-bold text-white">{effectiveSummary.planName}</span>
            <span className="text-[#C4B5FD]" aria-hidden="true">·</span>
            <span className="font-semibold text-[#EADFFF]">{effectiveSummary.badgeLabel}</span>
            <span className="text-[#C4B5FD]" aria-hidden="true">·</span>
            <span className="tabular-nums text-[#E6DFFA]">
              سقف روزانه: {formatPersianNumber(effectiveSummary.dailyTokenLimit)} توکن و{' '}
              {formatPersianNumber(effectiveSummary.dailyRequestLimit)} درخواست
            </span>
          </div>
          <div className="text-[12px] text-[#DED5F6]">
            {describeAllowedModelsSummary(effectiveSummary.allowedPowerRank)}
            {effectiveSummary.expiresAt && !effectiveSummary.isFree && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>
                  اعتبار تا {new Date(effectiveSummary.expiresAt).toLocaleDateString('fa-IR')}
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-[13px] ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          {!feedback.isError && (
            <button
              type="button"
              onClick={() => onNavigateView('chat')}
              className="rounded-lg bg-emerald-700 px-3 py-1 text-[12px] font-semibold text-white hover:bg-emerald-800"
            >
              شروع کار با اشتراک جدید
            </button>
          )}
        </div>
      )}

      {/* Audience Scope Switcher */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {showAllAudiences
              ? 'تمامی تعرفه‌های فعال پلتفرم (دانشجویی، پژوهشی و سازمانی)'
              : isResearcher
                ? 'تعرفه‌های پیشنهادی برای پژوهشگران، اساتید و آزمایشگاه‌ها'
                : 'تعرفه‌های پیشنهادی متناسب با حساب دانشجویی'}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
            سهمیه روزانه توکن حداکثر نظری است؛ سقف هزینه هوش مصنوعی در بازه ۳۰ روزه نیز بر اساس نرخ زنده تتر، تعرفه مدل و بودجه پلن اعمال می‌شود. قیمت اشتراک ثابت است و تعداد واقعی توکن به مدل و نوع درخواست بستگی دارد.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="فیلتر نمایش تعرفه‌ها"
          className="inline-flex items-center gap-1 rounded-xl border border-[#E5E0F0] bg-white p-1 dark:border-[#2C273F] dark:bg-[#171422]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!showAllAudiences}
            onClick={() => setShowAllAudiences(false)}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
              !showAllAudiences
                ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                : 'text-[#5A5270] hover:bg-[#F5F1FD] dark:text-[#ABA4BE] dark:hover:bg-[#231E35]'
            }`}
          >
            متناسب با حساب من ({isResearcher ? 'پژوهشگر/استاد' : 'دانشجو'})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showAllAudiences}
            onClick={() => setShowAllAudiences(true)}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
              showAllAudiences
                ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                : 'text-[#5A5270] hover:bg-[#F5F1FD] dark:text-[#ABA4BE] dark:hover:bg-[#231E35]'
            }`}
          >
            مقایسه همه تعرفه‌ها
          </button>
        </div>
      </div>

      {/* Pricing Cards Grid */}
      {loading && allPlans.length === 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-72 animate-pulse rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]"
            />
          ))}
        </div>
      ) : (
        <div
          className={`mt-5 grid grid-cols-1 gap-4 ${
            displayedPlans.length >= 4
              ? 'md:grid-cols-2 xl:grid-cols-4'
              : displayedPlans.length === 3
                ? 'md:grid-cols-3'
                : 'md:grid-cols-2'
          }`}
        >
          {displayedPlans.map((plan) => {
            const isCurrent = effectiveSummary.planId === plan.id;
            const isRecommended = Boolean(plan.recommended);
            const unlockedCount = AI_MODELS.filter(
              (m) => m.powerRank <= plan.allowedPowerRank,
            ).length;
            const planBadge = resolvePlanBadgeLabel(plan);

            return (
              <article
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors dark:bg-[#171422] ${
                  isCurrent
                    ? 'border-[#6D28D9] ring-1 ring-[#6D28D9]/25 dark:border-[#8B5CF6]'
                    : isRecommended
                      ? 'border-[#BFA8F6] dark:border-[#5B3CA6]'
                      : 'border-[#E5E0F0] dark:border-[#2C273F]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                      {AUDIENCE_LABELS[plan.targetAudience]}
                    </span>
                    {isCurrent ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        پلن فعال شما
                      </span>
                    ) : isRecommended ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5B21B6] dark:text-[#DDD6FE]">
                        <Sparkles className="h-3 w-3" />
                        <span>پیشنهادی</span>
                      </span>
                    ) : (
                      <span className="text-[#847C99] dark:text-[#9890AE]">{planBadge}</span>
                    )}
                  </div>

                  <h3 className="mt-2 text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    {plan.name}
                  </h3>
                  <p className="mt-1 min-h-[42px] text-[12px] leading-[1.65] text-[#665F7B] dark:text-[#A49DB8]">
                    {plan.description}
                  </p>

                  {/* Price block */}
                  <div className="mt-4 border-y border-[#F2EEF9] py-3.5 dark:border-[#252036]">
                    {plan.priceToman <= 0 ? (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[24px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                          رایگان
                        </span>
                        <span className="text-[12px] text-[#78708D] dark:text-[#9D95B4]">
                          / همیشگی
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span className="text-[22px] font-bold text-[#4C1D95] dark:text-[#DDD6FE]">
                          {formatPersianNumber(plan.priceToman)}
                        </span>
                        <span className="text-[12px] font-medium text-[#5A5270] dark:text-[#B9B2CE]">
                          تومان
                        </span>
                        <span className="whitespace-nowrap text-[11px] text-[#78708D] dark:text-[#9D95B4]">
                          / {CYCLE_LABELS[plan.billingCycle]}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Concrete Numeric Specs */}
                  <dl className="mt-3.5 space-y-1.5 text-[12px] tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#78708D] dark:text-[#9D95B4]">حداکثر توکن روزانه (مشروط به بودجه)</dt>
                      <dd className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(plan.dailyTokenLimit)} توکن
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#78708D] dark:text-[#9D95B4]">درخواست روزانه</dt>
                      <dd className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(plan.dailyRequestLimit)} پیام
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#78708D] dark:text-[#9D95B4]">مدل‌های مجاز</dt>
                      <dd className="font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                        {formatPersianNumber(unlockedCount)} از {formatPersianNumber(AI_MODELS.length)} مدل (سطح {formatPersianNumber(plan.allowedPowerRank)})
                      </dd>
                    </div>
                    {(plan.maxLibraries || plan.maxActiveSkills) && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#78708D] dark:text-[#9D95B4]">کتابخانه / مهارت فعال</dt>
                        <dd className="font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                          {formatPersianNumber(plan.maxLibraries || 5)} / {formatPersianNumber(plan.maxActiveSkills || 5)}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {/* Feature List */}
                  <ul className="mt-4 space-y-2 border-t border-[#F2EEF9] pt-3.5 text-[12px] leading-[1.6] text-[#4E4764] dark:border-[#252036] dark:text-[#CFC9E2]">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA */}
                <div className="mt-5 pt-2">
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-[12.5px] font-bold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>اشتراک فعلی شما</span>
                    </button>
                  ) : plan.priceToman <= 0 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConfirmPlan(plan, false)}
                      className="flex h-10 w-full items-center justify-center rounded-xl border border-[#DCD6EA] bg-[#FAF8FE] text-[12.5px] font-semibold text-[#4C1D95] transition-colors hover:border-[#C4B5FD] hover:bg-[#F3EFFD] disabled:opacity-50 dark:border-[#342E4B] dark:bg-[#1E1A2D] dark:text-[#DDD6FE]"
                    >
                      انتخاب پلن پایه رایگان
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutPlan(plan);
                        setFeedback(null);
                      }}
                      className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-semibold transition-colors ${
                        isRecommended
                          ? 'bg-[#6D28D9] text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]'
                          : 'border border-[#6D28D9] bg-[#F6F2FE] text-[#4C1D95] hover:bg-[#EAE1FC] dark:border-[#7C3AED] dark:bg-[#271E42] dark:text-[#EDE9FE] dark:hover:bg-[#322657]'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>خرید و فعال‌سازی پلن</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Comparison Matrix */}
      {displayedPlans.length > 0 && (
        <section className="mt-8 overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="border-b border-[#EFEBF7] px-5 py-4 dark:border-[#262236]">
            <h2 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              ماتریس مقایسه پلن‌ها، مدل‌های هوش مصنوعی و دسترسی‌ها
            </h2>
            <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
              بررسی دقیق تفاوت سهمیه، مدل‌های مجاز و امکانات تخصصی پیش از ارتقای اشتراک
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[12.5px]">
              <thead className="border-b border-[#ECE7F4] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">ویژگی و دسترسی</th>
                  {displayedPlans.map((p) => (
                    <th key={p.id} className="px-4 py-3 font-semibold whitespace-nowrap">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEF9] tabular-nums dark:divide-[#252036]">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    تعرفه و دوره
                  </td>
                  {displayedPlans.map((p) => (
                    <td key={p.id} className="px-4 py-3 font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                      {p.priceToman <= 0
                        ? 'رایگان'
                        : `${formatPersianNumber(p.priceToman)} تومان (${CYCLE_LABELS[p.billingCycle]})`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    سقف توکن / پیام روزانه
                  </td>
                  {displayedPlans.map((p) => (
                    <td key={p.id} className="px-4 py-3 text-[#4E4764] dark:text-[#CFC9E2]">
                      {formatPersianNumber(p.dailyTokenLimit)} توکن · {formatPersianNumber(p.dailyRequestLimit)} پیام
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    مدل‌های قابل انتخاب
                  </td>
                  {displayedPlans.map((p) => {
                    const cnt = AI_MODELS.filter((m) => m.powerRank <= p.allowedPowerRank).length;
                    return (
                      <td key={p.id} className="px-4 py-3 font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                        {formatPersianNumber(cnt)} مدل (تا سطح {formatPersianNumber(p.allowedPowerRank)})
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    مدل‌های پرچمدار (Opus-5.5 و GPT-6.3-Astra)
                  </td>
                  {displayedPlans.map((p) => (
                    <td key={p.id} className="px-4 py-3">
                      {p.allowedPowerRank >= 5 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                          <span>فعال</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#847C99] dark:text-[#8E87A5]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>{p.allowedPowerRank === 4 ? 'تا سطح خوب (۳.۰)' : 'نیازمند ارتقا'}</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    کتابخانه‌ها / مهارت‌های فعال / تاریخچه نسخه
                  </td>
                  {displayedPlans.map((p) => (
                    <td key={p.id} className="px-4 py-3 text-[#4E4764] dark:text-[#CFC9E2]">
                      {formatPersianNumber(p.maxLibraries || 3)} کتابخانه ·{' '}
                      {formatPersianNumber(p.maxActiveSkills || 4)} مهارت ·{' '}
                      {formatPersianNumber(p.maxSnapshotsPerChat || 10)} نسخه
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#3C3552] dark:text-[#DFDBF0]">
                    ارزیابی منابع CrossRef و خروجی BibTeX / RIS / Word
                  </td>
                  {displayedPlans.map((p) => (
                    <td key={p.id} className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        <span>فعال</span>
                      </span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Transparency Note */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-[#F7F4FC] px-5 py-4 text-[12px] text-[#554E6A] dark:border-[#2C273F] dark:bg-[#1A1627] dark:text-[#ABA4BE]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
          <span>
            درگاه‌های پرداخت و قوانین مالی مطابق ضوابط شفاف دانورا (DANORA) عمل می‌کنند و هر زمان می‌توانید سوابق فاکتور را در میز کار ببینید.
          </span>
        </div>
        <div className="flex items-center gap-3 font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
          <button type="button" onClick={() => onOpenLegalDoc('rules')} className="hover:underline">
            قوانین مالی و اشتراک
          </button>
          <button type="button" onClick={() => onOpenLegalDoc('terms')} className="hover:underline">
            شرایط استفاده
          </button>
        </div>
      </div>

      {/* Interactive Checkout Modal */}
      {checkoutPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !submitting && setCheckoutPlan(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`تکمیل خرید اشتراک ${checkoutPlan.name}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#1C1829]"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBF7] px-5 py-3.5 dark:border-[#2B253E]">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  تأیید و فعال‌سازی اشتراک
                </h2>
                <p className="mt-0.5 text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
                  {AUDIENCE_LABELS[checkoutPlan.targetAudience]} · دوره {CYCLE_LABELS[checkoutPlan.billingCycle]}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCheckoutPlan(null)}
                aria-label="بستن پنجره پرداخت"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6480] hover:bg-[#F2EEF9] dark:text-[#A69FBB] dark:hover:bg-[#28223C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-[#E5E0F0] bg-[#FAF8FE] p-3.5 dark:border-[#2E2842] dark:bg-[#161322]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    {checkoutPlan.name}
                  </span>
                  <span className="text-[15px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {formatPersianNumber(checkoutPlan.priceToman)} تومان
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-[#665F7B] tabular-nums dark:text-[#A49DB8]">
                  <span>{formatPersianNumber(checkoutPlan.dailyTokenLimit)} توکن روزانه</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatPersianNumber(checkoutPlan.dailyRequestLimit)} درخواست</span>
                  <span aria-hidden="true">·</span>
                  <span>{describeAllowedModelsSummary(checkoutPlan.allowedPowerRank)}</span>
                </div>
                {vatPct > 0 && (
                  <p className="mt-2 border-t border-[#ECE7F5] pt-2 text-[11px] text-[#7D7692] tabular-nums dark:border-[#262138] dark:text-[#9890AE]">
                    شامل {formatPersianNumber(vatPct)}٪ ارزش افزوده قانونی (حدود{' '}
                    {formatPersianNumber(
                      Math.round((checkoutPlan.priceToman * vatPct) / (100 + vatPct)),
                    )}{' '}
                    تومان)
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#4E4764] dark:text-[#CFC9E2]">
                  انتخاب درگاه پرداخت
                </label>
                {enabledGateways.length === 0 ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                    درگاه پرداختی در حال حاضر فعال نیست. لطفاً با مدیر سیستم تماس بگیرید.
                  </p>
                ) : (
                  <select
                    value={selectedGateway?.id || ''}
                    onChange={(e) => setSelectedGatewayId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#171422] dark:text-[#F4F2FA]"
                  >
                    {enabledGateways.map((gw) => (
                      <option key={gw.id} value={gw.id}>
                        {gw.name} {gw.sandbox ? '(محیط آزمایشی - فعال‌سازی آنی)' : '(ثبت سفارش برای تأیید مدیر)'}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#4E4764] dark:text-[#CFC9E2]">
                  یادداشت یا شماره پیگیری / فاکتور (اختیاری)
                </label>
                <input
                  type="text"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="مثلاً شماره نامه معاونت پژوهش یا توضیح سفارش..."
                  className="h-10 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#171422] dark:text-[#F4F2FA]"
                />
              </div>

              <div className="space-y-2 pt-1">
                {selectedGateway?.sandbox && (
                  <button
                    type="button"
                    disabled={submitting || !selectedGateway}
                    onClick={() => void handleConfirmPlan(checkoutPlan, true)}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {submitting ? 'در حال فعال‌سازی...' : 'پرداخت آزمایشی و فعال‌سازی آنی اشتراک'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting || !selectedGateway}
                  onClick={() => void handleConfirmPlan(checkoutPlan, false)}
                  className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-[12.5px] font-semibold transition-colors disabled:opacity-50 ${
                    selectedGateway?.sandbox
                      ? 'border border-[#DCD6EA] bg-[#FAF8FE] text-[#4C1D95] hover:bg-[#F3EFFD] dark:border-[#342E4B] dark:bg-[#1E1A2D] dark:text-[#DDD6FE]'
                      : 'bg-[#6D28D9] text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>
                    {selectedGateway?.sandbox
                      ? 'ثبت پیش‌فاکتور (در انتظار تأیید مدیر)'
                      : submitting
                        ? 'در حال ثبت سفارش...'
                        : 'ثبت پیش‌فاکتور برای تأیید مدیر'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
