import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Pencil,
  Quote,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AccountType,
  AppView,
  AuthUser,
  ChatSession,
  Library,
  UserServiceDesk,
} from '../types';
import { authHeaders } from '../utils/authSession';
import { countWords, formatPersianNumber } from '../utils/articleLogic';
import { resolveEffectiveUserSubscription } from '../utils/subscriptionAccess';
import {
  IRAN_AND_GLOBAL_UNIVERSITIES,
  RESEARCHER_LEVEL_OPTIONS,
  RESEARCHER_STATUS_OPTIONS,
  STUDENT_LEVEL_OPTIONS,
  STUDENT_STATUS_OPTIONS,
} from '../utils/authValidation';
import type { LegalDocId } from './LegalPageView';
import { UserFinancialTab } from './dashboard/UserFinancialTab';
import { UserUsageTab } from './dashboard/UserUsageTab';
import { UserProfileSecurityTab } from './dashboard/UserProfileSecurityTab';

export type ServiceDeskTab = 'overview' | 'financial' | 'usage' | 'profile';

interface AcademicDashboardProps {
  user: AuthUser;
  chats: ChatSession[];
  libraries: Library[];
  skillCount: number;
  activeSkillCount: number;
  snapshotCount: number;
  onStartPrompt: (prompt: string) => void;
  onSelectChat: (chatId: string) => void;
  onNavigateView: (view: AppView) => void;
  onUserUpdated: (user: AuthUser) => void;
  onOpenLegalDoc: (docId: LegalDocId) => void;
}

const STUDENT_QUICK_ACTIONS = [
  {
    title: 'نگارش پروپوزال و بیان مسئله',
    desc: 'ساختاردهی دقیق بیان مسئله، ضرورت، اهداف و فرضیه‌های پایان‌نامه یا رساله.',
    prompt:
      'لطفاً ساختار یک پروپوزال دانشگاهی استاندارد شامل بیان مسئله، ضرورت پژوهش، اهداف اصلی و فرعی و فرضیه‌ها را برای موضوع [موضوع پژوهش] طراحی کن.',
  },
  {
    title: 'تدوین چکیده ساختاریافته پایان‌نامه',
    desc: 'تبدیل خلاصه فصل‌های پایان‌نامه به چکیده فارسی و انگلیسی استاندارد.',
    prompt:
      'متن زیر را به یک چکیده ساختاریافته دانشگاهی (هدف، روش، یافته‌ها و نتیجه‌گیری) با لحن علمی معیار تبدیل کن:\n\n[متن خلاصه]',
  },
  {
    title: 'استخراج مقاله علمی از پایان‌نامه',
    desc: 'فشرده‌سازی فصل‌های روش‌شناسی و یافته‌ها برای ارسال به مجلات علمی‌پژوهشی.',
    prompt:
      'راهنمای گام‌به‌گام استخراج یک مقاله علمی‌پژوهشی منسجم از فصول پایان‌نامه با محوریت نتایج کلیدی را ارائه بده و چک‌لیست بازنویسی هر بخش را بنویس.',
  },
  {
    title: 'آمادگی برای جلسه دفاع',
    desc: 'طراحی پرسش‌های احتمالی داوران به همراه پاسخ‌های مستند و علمی.',
    prompt:
      'بر اساس موضوع [موضوع پایان‌نامه] و روش [روش تحقیق]، ۱۰ پرسش چالشی محتمل داوران در جلسه دفاع و چارچوب پاسخ علمی به هر کدام را فهرست کن.',
  },
];

const RESEARCHER_QUICK_ACTIONS = [
  {
    title: 'سنتز ادبیات و شناسایی شکاف پژوهشی',
    desc: 'تحلیل مقایسه‌ای مطالعات جدید و فرموله‌کردن Research Gap برای مجلات Q1.',
    prompt:
      'با رویکرد نقد علمی سطح بالا، مطالعات زیر را مقایسه کن، محدودیت‌های روش‌شناختی را استخراج کن و شکاف پژوهشی (Research Gap) قابل استناد برای مقاله Q1 را صورت‌بندی کن:\n\n[خلاصه مطالعات]',
  },
  {
    title: 'شبیه‌سازی داوری (Peer Review)',
    desc: 'نقد سخت‌گیرانه مانند داوران Reviewer #2 روی روش، آمار و استدلال مقاله.',
    prompt:
      'در نقش داور سخت‌گیر یک مجله بین‌المللی Q1، متن زیر را از نظر اصالت، قوت روش‌شناسی، اعتبار آماری، انسجام استدلال و ابهام‌های احتمالی نقد کن:\n\n[متن مقاله]',
  },
  {
    title: 'پاسخ حرفه‌ای به داوران (Response Letter)',
    desc: 'تنظیم جدول پاسخ نقطه‌به‌نقطه همراه با لحن دیپلماتیک و ارجاع به تغییرات.',
    prompt:
      'یک نامه پاسخ به داوران (Point-by-Point Response Letter) حرفه‌ای، مودبانه و مستند برای کامنت‌های زیر تنظیم کن:\n\n[نظرات داوران]',
  },
  {
    title: 'نگارش کاورلتر و گرنت پژوهشی',
    desc: 'تدوین Cover Letter مؤثر برای سردبیر و خلاصه اجرایی طرح‌های تحقیقاتی.',
    prompt:
      'یک Cover Letter علمی و قانع‌کننده برای سردبیر مجله [نام مجله] جهت معرفی نوآوری و اهمیت مقاله با عنوان [عنوان مقاله] بنویس.',
  },
];

export function AcademicDashboard({
  user,
  chats,
  libraries,
  skillCount,
  activeSkillCount,
  snapshotCount,
  onStartPrompt,
  onSelectChat,
  onNavigateView,
  onUserUpdated,
  onOpenLegalDoc,
}: AcademicDashboardProps) {
  const effectiveType: AccountType = user.accountType === 'researcher' ? 'researcher' : 'student';
  const isResearcher = effectiveType === 'researcher';
  const profile = user.profile;

  const [tab, setTab] = useState<ServiceDeskTab>('overview');
  const [desk, setDesk] = useState<UserServiceDesk | null>(null);
  const [deskLoading, setDeskLoading] = useState(true);
  const [deskError, setDeskError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const [draftType, setDraftType] = useState<AccountType>(effectiveType);
  const [draftName, setDraftName] = useState(user.name);
  const [draftLevel, setDraftLevel] = useState(
    profile?.academicLevel ||
      (isResearcher ? RESEARCHER_LEVEL_OPTIONS[3] : STUDENT_LEVEL_OPTIONS[2]),
  );
  const [draftStatus, setDraftStatus] = useState(
    profile?.educationStatus ||
      (isResearcher ? RESEARCHER_STATUS_OPTIONS[0] : STUDENT_STATUS_OPTIONS[0]),
  );
  const [draftUniversity, setDraftUniversity] = useState(profile?.university || '');
  const [draftMajor, setDraftMajor] = useState(profile?.major || '');
  const [draftSpec, setDraftSpec] = useState(profile?.specialization || '');
  const [draftYear, setDraftYear] = useState(profile?.entryYear || '');
  const [draftCode, setDraftCode] = useState(profile?.academicCode || '');
  const [draftPhone, setDraftPhone] = useState(profile?.phone || '');

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadServiceDesk = useCallback(async () => {
    setDeskLoading(true);
    setDeskError(null);
    try {
      const res = await fetch('/api/account/service-desk', {
        headers: authHeaders(),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'بارگذاری اطلاعات میز خدمت ناموفق بود.');
      }
      setDesk(data as UserServiceDesk);
    } catch (err) {
      setDeskError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات میز خدمت.');
    } finally {
      setDeskLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServiceDesk();
  }, [loadServiceDesk, user.id]);

  const openEditor = () => {
    setDraftType(effectiveType);
    setDraftName(user.name);
    setDraftLevel(
      profile?.academicLevel ||
        (isResearcher ? RESEARCHER_LEVEL_OPTIONS[3] : STUDENT_LEVEL_OPTIONS[2]),
    );
    setDraftStatus(
      profile?.educationStatus ||
        (isResearcher ? RESEARCHER_STATUS_OPTIONS[0] : STUDENT_STATUS_OPTIONS[0]),
    );
    setDraftUniversity(profile?.university || '');
    setDraftMajor(profile?.major || '');
    setDraftSpec(profile?.specialization || '');
    setDraftYear(profile?.entryYear || '');
    setDraftCode(profile?.academicCode || '');
    setDraftPhone(profile?.phone || '');
    setSaveErr(null);
    setEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveErr(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          name: draftName.trim(),
          accountType: draftType,
          phone: draftPhone.trim(),
          academicLevel: draftLevel.trim(),
          university: draftUniversity.trim(),
          major: draftMajor.trim(),
          specialization: draftSpec.trim(),
          educationStatus: draftStatus.trim(),
          entryYear: draftYear.trim(),
          academicCode: draftCode.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'ذخیره تغییرات پروفایل ناموفق بود.');
      }
      onUserUpdated(data.user);
      setEditing(false);
      notify('اطلاعات علمی و هویتی با موفقیت به‌روزرسانی شد.');
    } catch (err) {
      setSaveErr(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات.');
    } finally {
      setSaving(false);
    }
  };

  const recentChats = useMemo(
    () =>
      [...chats]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 5),
    [chats],
  );

  const quickActions = isResearcher ? RESEARCHER_QUICK_ACTIONS : STUDENT_QUICK_ACTIONS;
  const levelOptions =
    draftType === 'student' ? STUDENT_LEVEL_OPTIONS : RESEARCHER_LEVEL_OPTIONS;
  const statusOptions =
    draftType === 'student' ? STUDENT_STATUS_OPTIONS : RESEARCHER_STATUS_OPTIONS;

  const deskTitle = isResearcher ? 'میز کار پژوهشگر و استاد' : 'میز کار دانشجو';
  const effectiveSub = resolveEffectiveUserSubscription(user, desk?.activePlan, desk?.subscription);
  const todayTokens = desk?.usage.todayTokens ?? 0;
  const tokenLimit = desk?.usage.tokenLimit ?? effectiveSub.dailyTokenLimit ?? 60000;
  const usagePct = tokenLimit > 0 ? Math.min(100, Math.round((todayTokens / tokenLimit) * 100)) : 0;

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-7 sm:px-6">
      {/* Role-Adapted Service Desk Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DFD7F1] bg-gradient-to-l from-[#321763] via-[#4C1D95] to-[#6D28D9] p-6 text-white shadow-sm sm:p-7">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#EADFFF]">
              {isResearcher ? (
                <BookOpenCheck className="h-4 w-4" />
              ) : (
                <GraduationCap className="h-4 w-4" />
              )}
              <span>{deskTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D5C4FB]">میز خدمت و داشبورد کاربری</span>
            </div>
            <h1 className="text-[clamp(1.35rem,2.3vw,1.8rem)] font-bold leading-snug">
              {deskTitle} — {user.name}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.7] text-[#E6DFFA]">
              {isResearcher
                ? 'پایش کامل وضعیت مالی و اشتراک، مصارف و سهمیه پردازش، پرونده علمی پژوهشگر، نشست‌های امنیتی و فعالیت‌های پژوهشی شما.'
                : 'مدیریت یکپارچه اشتراک و پرداخت‌ها، میزان مصرف روزانه و تجمعی، پرونده هویتی و تحصیلی، و فعالیت‌های پایان‌نامه و مقالات شما.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#DED5F6]">
              <span>
                اشتراک: {effectiveSub.badgeLabel}
                {!effectiveSub.isFree ? ` (${effectiveSub.planName})` : ''}
              </span>
              {profile?.academicLevel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{profile.academicLevel}</span>
                </>
              )}
              {profile?.educationStatus && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{profile.educationStatus}</span>
                </>
              )}
              {profile?.university && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{profile.university}</span>
                </>
              )}
              {profile?.major && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {profile.major}
                    {profile.specialization ? ` (${profile.specialization})` : ''}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadServiceDesk()}
              disabled={deskLoading}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${deskLoading ? 'animate-spin' : ''}`} />
              <span>به‌روزرسانی</span>
            </button>
            {user.role !== 'admin' && (
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>ویرایش پروفایل علمی</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateView('chat')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[12.5px] font-bold text-[#4C1D95] transition-colors hover:bg-[#F3EFFD] whitespace-nowrap"
            >
              <span>ورود به گفت‌وگو</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-[13px] ${
            notice.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {deskError && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          <span>{deskError}</span>
          <button
            type="button"
            onClick={() => void loadServiceDesk()}
            className="rounded-lg bg-rose-700 px-3 py-1 text-[12px] font-semibold text-white hover:bg-rose-800"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {/* Top 4 Executive Summary Cards */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="اشتراک و سهمیه امروز"
          value={desk ? `${formatPersianNumber(usagePct)}٪ مصرف امروز` : effectiveSub.badgeLabel}
          sub={
            desk
              ? `${effectiveSub.badgeLabel} · ${formatPersianNumber(desk.usage.remainingTokens)} توکن مانده`
              : 'در حال دریافت...'
          }
          icon={<CreditCard className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />}
          onClick={() => onNavigateView('subscriptions')}
        />
        <StatTile
          label="عملکرد مالی و پرداخت‌ها"
          value={desk ? `${formatPersianNumber(desk.financial.totalPaidToman)} تومان` : '...'}
          sub={
            desk
              ? `${formatPersianNumber(desk.financial.paidPurchasesCount)} پرداخت موفق · ${formatPersianNumber(desk.financial.pendingAmountToman)} در انتظار`
              : 'در حال دریافت...'
          }
          icon={<BarChart3 className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />}
          onClick={() => setTab('financial')}
        />
        <StatTile
          label="مصرف کل و درخواست‌ها"
          value={desk ? `${formatPersianNumber(desk.usage.allTimeTokens)} توکن` : '...'}
          sub={
            desk
              ? `${formatPersianNumber(desk.usage.allTimeRequests)} کل درخواست · هفته اخیر: ${formatPersianNumber(desk.usage.last7DaysTokens)}`
              : 'در حال دریافت...'
          }
          icon={<Activity className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />}
          onClick={() => setTab('usage')}
        />
        <StatTile
          label="فعالیت‌های فضای کار"
          value={`${formatPersianNumber(chats.length)} گفت‌وگو`}
          sub={`${formatPersianNumber(libraries.length)} کتابخانه · ${formatPersianNumber(snapshotCount)} نسخه · ${formatPersianNumber(activeSkillCount)} مهارت فعال`}
          icon={<FolderKanban className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />}
          onClick={() => setTab('overview')}
        />
      </div>

      {/* Segmented Service Desk Tabs */}
      <div
        role="tablist"
        aria-label="بخش‌های میز خدمت کاربر"
        className="mt-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E5E0F0] bg-white p-1.5 dark:border-[#2C273F] dark:bg-[#171422]"
      >
        {(
          [
            { id: 'overview', label: 'نمای کلی و فعالیت‌ها', icon: LayoutDashboard },
            { id: 'financial', label: 'مالی، اشتراک و پرداخت‌ها', icon: CreditCard },
            { id: 'usage', label: 'عملکرد و مصارف', icon: BarChart3 },
            { id: 'profile', label: 'پرونده هویتی، علمی و امنیت', icon: UserCheck },
          ] as Array<{ id: ServiceDeskTab; label: string; icon: typeof LayoutDashboard }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                  : 'text-[#5A5270] hover:bg-[#F4F0FB] hover:text-[#1A1626] dark:text-[#ABA4BE] dark:hover:bg-[#221E33] dark:hover:text-[#F4F2FA]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="mt-5">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_360px]">
            <div className="space-y-6">
              {/* Role-specific quick starts */}
              <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <h2 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  {isResearcher ? 'ابزارها و شروع سریع پژوهشی' : 'مسیرهای سریع پایان‌نامه و آموزش'}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#736B88] dark:text-[#9D95B4]">
                  {isResearcher
                    ? 'با یک کلیک وارد الگوی تخصصی تحلیل، داوری یا مکاتبه با سردبیر شوید.'
                    : 'الگوهای آماده متناسب با مقطع تحصیلی و استانداردهای دانشگاهی.'}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {quickActions.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => onStartPrompt(item.prompt)}
                      className="group flex flex-col justify-between rounded-2xl border border-[#E8E3F2] bg-[#FCFBFE] p-4 text-right transition-all hover:border-[#C4B5FD] hover:bg-[#F7F3FE] dark:border-[#2B253E] dark:bg-[#1C1829] dark:hover:border-[#6D28D9]"
                    >
                      <div>
                        <h3 className="text-[13.5px] font-bold text-[#1D192B] group-hover:text-[#5B21B6] dark:text-[#F4F2FA] dark:group-hover:text-[#DDD6FE]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-[12px] leading-[1.65] text-[#665F7B] dark:text-[#A49DB8]">
                          {item.desc}
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                        <span>شروع در گفت‌وگو</span>
                        <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
                      </span>
                    </button>
                  ))}
                </div>

                {/* Direct module shortcuts */}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[#EFEBF7] pt-4 dark:border-[#262236]">
                  <button
                    type="button"
                    onClick={() => onNavigateView('citations')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6EA] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#3C3552] hover:border-[#C4B5FD] hover:text-[#5B21B6] whitespace-nowrap dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#DFDBF0]"
                  >
                    <Quote className="h-3.5 w-3.5" />
                    <span>ارزیابی منابع و DOI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('journals')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6EA] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#3C3552] hover:border-[#C4B5FD] hover:text-[#5B21B6] whitespace-nowrap dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#DFDBF0]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>مجلات و قالب‌ها</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('skills')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6EA] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#3C3552] hover:border-[#C4B5FD] hover:text-[#5B21B6] whitespace-nowrap dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#DFDBF0]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>تنظیم مهارت‌های (.md)</span>
                  </button>
                </div>
              </section>

              {/* Recent Activities in Workspace */}
              <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      فعالیت‌های اخیر شما در پنل
                    </h2>
                    <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                      آخرین گفت‌وگوها، پروژه‌های کتابخانه‌ای و نسخه‌های ذخیره‌شده
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateView('libraries')}
                    className="text-[12px] font-semibold text-[#6D28D9] hover:underline whitespace-nowrap dark:text-[#C4B5FD]"
                  >
                    مدیریت کتابخانه‌ها
                  </button>
                </div>

                {recentChats.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-[#DFD9EC] px-4 py-8 text-center text-[12.5px] text-[#7D7692] dark:border-[#2F2A42]">
                    <FileText className="mx-auto mb-1.5 h-5 w-5 opacity-50" />
                    <div>هنوز گفت‌وگویی در فضای کار شما ثبت نشده است.</div>
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                    {recentChats.map((chat) => {
                      const libName = libraries.find((l) => l.id === chat.libraryId)?.name;
                      const lastMsg = chat.messages[chat.messages.length - 1];
                      const words = lastMsg ? countWords(lastMsg.content) : 0;
                      const snapCount = chat.snapshots?.length || 0;
                      return (
                        <button
                          key={chat.id}
                          type="button"
                          onClick={() => onSelectChat(chat.id)}
                          className="flex w-full items-center justify-between gap-3 py-3 text-right transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1D1A2B]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                              {chat.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
                              <span>{formatPersianNumber(chat.messages.length)} پیام</span>
                              {words > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatPersianNumber(words)} واژه</span>
                                </>
                              )}
                              {libName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>کتابخانه: {libName}</span>
                                </>
                              )}
                              {snapCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatPersianNumber(snapCount)} نسخه</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-left text-[11px] text-[#7A7390] tabular-nums dark:text-[#9A92B0]">
                            {new Date(chat.updatedAt).toLocaleDateString('fa-IR')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Right Sidebar: Quick Identity + Financial/Usage Summary */}
            <aside className="space-y-4">
              <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    خلاصه پرونده علمی و هویتی
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('profile')}
                    className="text-[12px] font-semibold text-[#6D28D9] hover:text-[#4C1D95] dark:text-[#C4B5FD]"
                  >
                    مشاهده کامل
                  </button>
                </div>

                <dl className="mt-3 divide-y divide-[#F2EEF9] text-[12.5px] dark:divide-[#242034]">
                  <ProfileRow label="نوع پنل" value={isResearcher ? 'پژوهشگر / استاد' : 'دانشجو'} />
                  <ProfileRow
                    label="نوع اشتراک"
                    value={
                      effectiveSub.isFree
                        ? effectiveSub.badgeLabel
                        : `${effectiveSub.badgeLabel} (${effectiveSub.planName})`
                    }
                  />
                  <ProfileRow
                    label={isResearcher ? 'مرتبه علمی' : 'مقطع تحصیلی'}
                    value={profile?.academicLevel || 'ثبت نشده'}
                  />
                  <ProfileRow label="وضعیت" value={profile?.educationStatus || 'ثبت نشده'} />
                  <ProfileRow label="دانشگاه / مؤسسه" value={profile?.university || 'ثبت نشده'} />
                  <ProfileRow label="رشته" value={profile?.major || 'ثبت نشده'} />
                  <ProfileRow
                    label="گرایش / تخصص"
                    value={profile?.specialization || 'ثبت نشده'}
                  />
                  <ProfileRow
                    label={isResearcher ? 'ORCID / کد پژوهشی' : 'شماره دانشجویی'}
                    value={profile?.academicCode || 'ثبت نشده'}
                    ltr={Boolean(profile?.academicCode)}
                  />
                </dl>
              </div>

              {/* Snapshot of Financial & Quota status */}
              <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    خلاصه مالی و سهمیه
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigateView('subscriptions')}
                    className="text-[12px] font-semibold text-[#6D28D9] hover:text-[#4C1D95] dark:text-[#C4B5FD]"
                  >
                    صفحه اشتراک‌ها
                  </button>
                </div>
                <dl className="mt-3 divide-y divide-[#F2EEF9] text-[12.5px] tabular-nums dark:divide-[#242034]">
                  <ProfileRow
                    label="اشتراک فعال"
                    value={effectiveSub.isFree ? `${effectiveSub.badgeLabel}` : `${effectiveSub.badgeLabel} — ${effectiveSub.planName}`}
                  />
                  <ProfileRow
                    label="جمع پرداخت موفق"
                    value={
                      desk ? `${formatPersianNumber(desk.financial.totalPaidToman)} تومان` : '...'
                    }
                  />
                  <ProfileRow
                    label="مصرف امروز"
                    value={
                      desk
                        ? `${formatPersianNumber(desk.usage.todayTokens)} / ${formatPersianNumber(desk.usage.tokenLimit)}`
                        : '...'
                    }
                  />
                  <ProfileRow
                    label="مصرف کل حساب"
                    value={desk ? `${formatPersianNumber(desk.usage.allTimeTokens)} توکن` : '...'}
                  />
                  <ProfileRow
                    label="نشست‌های فعال"
                    value={
                      desk
                        ? `${formatPersianNumber(desk.operational.activeSessionsCount)} نشست`
                        : '...'
                    }
                  />
                  <ProfileRow
                    label="مهارت‌های (.md)"
                    value={`${formatPersianNumber(activeSkillCount)} فعال از ${formatPersianNumber(skillCount)}`}
                  />
                </dl>
              </div>

              <div className="rounded-2xl border border-[#E5E0F0] bg-[#F7F4FC] p-4 text-[12px] leading-[1.7] text-[#554E6A] dark:border-[#2C273F] dark:bg-[#1A1627] dark:text-[#ABA4BE]">
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#3B157A] dark:text-[#DDD6FE]">
                  <ShieldCheck className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                  <span>شفافیت و اسناد حقوقی</span>
                </div>
                <p>
                  پاسخ‌های هوش مصنوعی با رعایت اخلاق پژوهش تولید می‌شوند و نیاز به بازبینی علمی نهایی نویسنده دارند.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-3 font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                  <a
                    href="/privacy"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegalDoc('privacy');
                    }}
                    className="hover:underline"
                  >
                    حریم خصوصی
                  </a>
                  <a
                    href="/rules"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegalDoc('rules');
                    }}
                    className="hover:underline"
                  >
                    قوانین و ضوابط
                  </a>
                  <a
                    href="/terms"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegalDoc('terms');
                    }}
                    className="hover:underline"
                  >
                    شرایط استفاده
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}

        {tab === 'financial' && (
          desk ? (
            <UserFinancialTab
              desk={desk}
              accountType={effectiveType}
              userRole={user.role}
              onDeskUpdated={(next) => setDesk(next)}
              onUserUpdated={onUserUpdated}
              onOpenSubscriptions={() => onNavigateView('subscriptions')}
              onNotify={notify}
            />
          ) : (
            <DeskSkeleton />
          )
        )}

        {tab === 'usage' && (
          desk ? (
            <UserUsageTab desk={desk} onNavigateView={onNavigateView} />
          ) : (
            <DeskSkeleton />
          )
        )}

        {tab === 'profile' && (
          desk ? (
            <UserProfileSecurityTab
              user={user}
              desk={desk}
              onEditProfile={openEditor}
              onOpenLegalDoc={onOpenLegalDoc}
              onDeskUpdated={(next) => setDesk(next)}
              onOpenSubscriptions={() => onNavigateView('subscriptions')}
              onNotify={notify}
            />
          ) : (
            <DeskSkeleton />
          )
        )}
      </div>

      {/* Inline Profile Editor Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ویرایش اطلاعات علمی و هویتی"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-2xl border border-[#E2DCED] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#322C47] dark:bg-[#171422]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                ویرایش پروفایل علمی
              </h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="بستن"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6A6280] hover:bg-[#F3EFFD]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {saveErr && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                {saveErr}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <EditField label="نام و نام خانوادگی">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
              <EditField label="نوع پنل">
                <select
                  value={draftType}
                  onChange={(e) => {
                    const next = e.target.value as AccountType;
                    setDraftType(next);
                    setDraftLevel(
                      next === 'student' ? STUDENT_LEVEL_OPTIONS[2] : RESEARCHER_LEVEL_OPTIONS[3],
                    );
                    setDraftStatus(
                      next === 'student' ? STUDENT_STATUS_OPTIONS[0] : RESEARCHER_STATUS_OPTIONS[0],
                    );
                  }}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                >
                  <option value="student">دانشجو</option>
                  <option value="researcher">پژوهشگر / استاد</option>
                </select>
              </EditField>
              <EditField label={draftType === 'student' ? 'مقطع تحصیلی' : 'مرتبه علمی'}>
                <select
                  value={draftLevel}
                  onChange={(e) => setDraftLevel(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                >
                  {levelOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </EditField>
              <EditField label="وضعیت تحصیلی / شغلی">
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                >
                  {statusOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </EditField>
              <EditField label="دانشگاه / مؤسسه" span2>
                <input
                  list="edit-universities-list"
                  value={draftUniversity}
                  onChange={(e) => setDraftUniversity(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
                <datalist id="edit-universities-list">
                  {IRAN_AND_GLOBAL_UNIVERSITIES.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </EditField>
              <EditField label="رشته">
                <input
                  value={draftMajor}
                  onChange={(e) => setDraftMajor(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
              <EditField label="گرایش / تخصص">
                <input
                  value={draftSpec}
                  onChange={(e) => setDraftSpec(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
              <EditField label="سال ورود / فراغت">
                <input
                  dir="ltr"
                  value={draftYear}
                  onChange={(e) => setDraftYear(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-left font-mono text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
              <EditField label={draftType === 'student' ? 'شماره دانشجویی' : 'ORCID / کد پژوهشی'}>
                <input
                  dir="ltr"
                  value={draftCode}
                  onChange={(e) => setDraftCode(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-left font-mono text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
              <EditField label="شماره تماس همراه" span2>
                <input
                  dir="ltr"
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-left font-mono text-[13px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
                />
              </EditField>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-[#DCD6EA] px-4 py-2 text-[13px] font-medium text-[#4A435F] dark:border-[#322C47] dark:text-[#CFC9E2]"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60 dark:bg-[#7C3AED]"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function DeskSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="h-36 animate-pulse rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]" />
      <div className="h-36 animate-pulse rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]" />
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  icon,
  onClick,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-[#E5E0F0] bg-white p-4 text-right transition-colors hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#171422] dark:hover:border-[#6D28D9]"
    >
      <div className="flex items-center gap-1.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 truncate text-[18px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
        {value}
      </div>
      <div className="mt-1 truncate text-[11px] text-[#7D7692] tabular-nums dark:text-[#9089A8]">
        {sub}
      </div>
    </button>
  );
}

function ProfileRow({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="shrink-0 text-[#7A7290] dark:text-[#9A92B0]">{label}</dt>
      <dd
        dir={ltr ? 'ltr' : undefined}
        className={`truncate font-medium text-[#1F1A2E] dark:text-[#ECEAF5] ${ltr ? 'font-mono text-[12px]' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}

function EditField({
  label,
  span2,
  children,
}: {
  label: string;
  span2?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={span2 ? 'sm:col-span-2' : ''}>
      <label className="mb-1 block text-[12px] font-medium text-[#4E4764] dark:text-[#CFC9E2]">
        {label}
      </label>
      {children}
    </div>
  );
}
