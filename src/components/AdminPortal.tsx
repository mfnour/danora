import { AdminAiCostPanel } from './admin/AdminAiCostPanel';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PackageCheck,
  Receipt,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { AdminOverview, AuthUser } from '../types';
import { authHeaders } from '../utils/authSession';
import { formatPersianNumber } from '../utils/articleLogic';
import { normalizeIdentifier } from '../utils/authValidation';
import { BRAND_LOCKUP, PLATFORM_NAME_FA } from '../utils/appRoutes';
import { BrandAvatar } from './BrandAvatar';
import { AdminUsersSection } from './admin/AdminUsersSection';
import { AdminCommerceSection } from './admin/AdminCommerceSection';
import { AdminInfraSection } from './admin/AdminInfraSection';
import { AdminUserDossierModal } from './admin/AdminUserDossierModal';

type AdminSection =
  | 'overview'
  | 'users'
  | 'subscriptions'
  | 'purchases'
  | 'usage'
  | 'ai_apis'
  | 'payments'
  | 'alerts';

interface AdminPortalProps {
  currentUser: AuthUser | null;
  adminSetupRequired: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onLogout: () => Promise<void>;
  onNavigateMainApp: () => void;
  onPlatformUpdated: () => void;
}

const ADMIN_NAV: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'داشبورد مدیریتی', icon: LayoutDashboard },
  { id: 'users', label: 'مدیریت کاربران و اکانت‌ها', icon: Users },
  { id: 'subscriptions', label: 'اشتراک‌ها و پلن‌ها', icon: PackageCheck },
  { id: 'purchases', label: 'خریدها و تراکنش‌ها', icon: Receipt },
  { id: 'usage', label: 'مصارف و سهمیه‌ها', icon: BarChart3 },
  { id: 'ai_apis', label: 'API های چت و کلیدها', icon: Bot },
  { id: 'payments', label: 'درگاه‌های پرداخت و کلیدها', icon: CreditCard },
  { id: 'alerts', label: 'تنظیمات و هشدارها', icon: Bell },
];

export function AdminPortal({
  currentUser,
  adminSetupRequired,
  theme,
  onToggleTheme,
  onAuthenticated,
  onLogout,
  onNavigateMainApp,
  onPlatformUpdated,
}: AdminPortalProps) {
  const adminUser = currentUser && currentUser.role === 'admin' ? currentUser : null;
  const isAdminAuthenticated = Boolean(adminUser);

  // Admin Login Gate state
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Admin Console state
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // Overview master platform controls local draft
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [requireLegalAcceptance, setRequireLegalAcceptance] = useState(true);
  const [vatPercentage, setVatPercentage] = useState('10');
  const [invoicePrefix, setInvoicePrefix] = useState('CA-INV');
  const [savingPlatform, setSavingPlatform] = useState(false);
  const [dossierUserId, setDossierUserId] = useState<string | null>(null);
  const [dashboardUserScope, setDashboardUserScope] = useState<'all' | 'with_usage' | 'with_payments'>('all');

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const syncDraftFromOverview = (data: AdminOverview) => {
    setOverview(data);
    setMaintenanceMode(data.platform.maintenanceMode);
    setMaintenanceMessage(data.platform.maintenanceMessage);
    setAllowRegistration(data.platform.allowRegistration);
    setRequireLegalAcceptance(data.platform.requireLegalAcceptance);
    setVatPercentage(String(data.platform.vatPercentage));
    setInvoicePrefix(data.platform.invoicePrefix);
  };

  const fetchOverview = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/overview', {
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'بارگذاری اطلاعات پنل مدیریت ناموفق بود.');
      }
      const data = (await res.json()) as AdminOverview;
      syncDraftFromOverview(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات.');
    } finally {
      setLoading(false);
    }
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void fetchOverview();
    }
  }, [isAdminAuthenticated, fetchOverview]);

  const handleOverviewUpdated = (next: AdminOverview) => {
    syncDraftFromOverview(next);
    onPlatformUpdated();
  };

  const handleAdminLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError('');
    const normId = normalizeIdentifier(identifier);
    if (!normId || !password) {
      setAuthError('نام کاربری و رمز عبور مدیر را وارد کنید.');
      return;
    }
    if (adminSetupRequired && password !== confirmPassword) {
      setAuthError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setAuthLoading(true);
    try {
      const endpoint = adminSetupRequired ? '/api/auth/admin/setup' : '/api/auth/login';
      const payload = adminSetupRequired
        ? { name: 'مدیر سیستم', identifier: normId, password }
        : { identifier: normId, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setAuthError(data.error || 'اطلاعات ورود مدیر نادرست است.');
        return;
      }
      if (data.user.role !== 'admin') {
        setAuthError('این حساب دسترسی مدیریتی ندارد. لطفاً با حساب مدیر وارد شوید.');
        return;
      }
      onAuthenticated(data.token, data.user);
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('ارتباط با سرور برقرار نشد.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveMasterControls = async (e: FormEvent) => {
    e.preventDefault();
    if (savingPlatform) return;
    setSavingPlatform(true);
    try {
      const res = await fetch('/api/admin/platform', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          maintenanceMode,
          maintenanceMessage: maintenanceMessage.trim(),
          allowRegistration,
          requireLegalAcceptance,
          vatPercentage: Number(vatPercentage) || 0,
          invoicePrefix: invoicePrefix.trim() || 'CA-INV',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تنظیمات پلتفرم.');
      handleOverviewUpdated(data as AdminOverview);
      notify('تنظیمات کنترل پلتفرم اصلی با موفقیت ذخیره و اعمال شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات.', true);
    } finally {
      setSavingPlatform(false);
    }
  };

  // Dedicated Admin Login Gate
  if (!adminUser) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen w-full flex-col justify-between bg-[#FAF9FD] px-4 py-6 text-[#171522] dark:bg-[#111018] dark:text-[#F1EFF8]"
      >
        <header className="mx-auto flex w-full max-w-[1040px] items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandAvatar size="sm" />
            <div>
              <span className="block text-[15px] font-bold">{BRAND_LOCKUP}</span>
              <span className="block text-[11px] text-[#6D28D9] dark:text-[#C4B5FD]">
                درگاه مستقل مدیریت سیستم
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateMainApp();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3 text-[12.5px] font-medium text-[#4A435F] transition-colors hover:border-[#7C3AED] hover:text-[#4C1D95] dark:border-[#2E2942] dark:bg-[#191625] dark:text-[#D5D0E6]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت به پلتفرم اصلی</span>
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'حالت تاریک' : 'حالت روشن'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD7EB] bg-white text-[#4A435F] dark:border-[#2E2942] dark:bg-[#191625] dark:text-[#D5D0E6]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto my-8 w-full max-w-[440px]">
          <div className="rounded-2xl border border-[#E5E0F0] bg-white p-6 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F2ECFD] text-[#6D28D9] dark:bg-[#2A2044] dark:text-[#C4B5FD]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-[18px] font-bold">
                  {adminSetupRequired ? 'تنظیم اولیه حساب مدیر' : 'ورود به پنل مدیریت'}
                </h1>
                <p className="text-[12.5px] text-[#6B6480] dark:text-[#9D95B4]">
                  {adminSetupRequired
                    ? 'حساب مدیر اصلی را برای کنترل داشبورد و ماژول‌ها ثبت کنید.'
                    : 'دسترسی اختصاصی مدیریت کاربران، اشتراک‌ها، درگاه‌ها و کلیدها'}
                </p>
              </div>
            </div>

            {currentUser && currentUser.role !== 'admin' && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-6 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                شما هم‌اکنون با حساب کاربر عادی ({currentUser.name}) وارد شده‌اید. برای ورود به کنسول مدیریت، نام کاربری و رمز عبور مدیر را وارد کنید.
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="adm-identifier" className="mb-1 block text-[12.5px] font-medium">
                  نام کاربری یا ایمیل مدیر
                </label>
                <input
                  id="adm-identifier"
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin"
                  className="h-10.5 w-full rounded-xl border border-[#DDD7EB] bg-white px-3.5 text-left text-[13.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#2E2942] dark:bg-[#1C1829]"
                />
              </div>

              <div>
                <label htmlFor="adm-password" className="mb-1 block text-[12.5px] font-medium">
                  رمز عبور مدیر
                </label>
                <div className="relative">
                  <input
                    id="adm-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={adminSetupRequired ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10.5 w-full rounded-xl border border-[#DDD7EB] bg-white px-3.5 pl-10 text-left text-[13.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#2E2942] dark:bg-[#1C1829]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#746D8A] hover:bg-[#F3EFFB]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {adminSetupRequired && (
                <div>
                  <label htmlFor="adm-confirm" className="mb-1 block text-[12.5px] font-medium">
                    تکرار رمز عبور
                  </label>
                  <input
                    id="adm-confirm"
                    type="password"
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10.5 w-full rounded-xl border border-[#DDD7EB] bg-white px-3.5 text-left text-[13.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#2E2942] dark:bg-[#1C1829]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-65 dark:bg-[#7C3AED]"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>در حال احراز هویت...</span>
                  </>
                ) : (
                  <span>{adminSetupRequired ? 'ثبت مدیر و ورود به پنل' : 'ورود به پنل مدیریت'}</span>
                )}
              </button>
            </form>
          </div>
        </main>

        <footer className="mx-auto w-full max-w-[1040px] text-center text-[11.5px] text-[#7A7390]">
          پنل مجزای راهبری {PLATFORM_NAME_FA} · دسترسی محدود به مدیران سیستم
        </footer>
      </div>
    );
  }

  const sidebarBody = (
    <aside className="flex h-full w-[264px] shrink-0 flex-col border-l border-[#E7E3F0] bg-[#F4F2F9] text-[#1D192B] dark:border-[#272336] dark:bg-[#16141F] dark:text-[#ECEAF5]">
      <div className="flex items-center justify-between gap-2 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <BrandAvatar size="sm" />
          <div>
            <span className="block text-[14.5px] font-bold">پنل مدیریت</span>
            <span className="block text-[11px] text-[#6D28D9] dark:text-[#C4B5FD]">
              {BRAND_LOCKUP} · کنسول جامع
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="بستن منو"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#655F7A] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-2" aria-label="ماژول‌های مدیریت">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#E9E2FB] text-[#4C1D95] dark:bg-[#2C214A] dark:text-[#DDD6FE]'
                  : 'text-[#544E68] hover:bg-[#EAE6F4] hover:text-[#1D192B] dark:text-[#ABA4BE] dark:hover:bg-[#211D30]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#E7E3F0] p-3 dark:border-[#272336]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateMainApp();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3 py-2 text-[12px] font-semibold text-[#4C1D95] transition-colors hover:border-[#7C3AED] dark:border-[#322C47] dark:bg-[#1C1829] dark:text-[#DDD6FE]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>ورود به فضای کار اصلی</span>
        </a>
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <div className="truncate text-[12px] font-semibold">{adminUser.name}</div>
            <div dir="ltr" className="truncate text-right font-mono text-[10.5px] text-[#7A7390]">
              {adminUser.username || adminUser.email || 'admin'}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="تغییر تم"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD7EB] bg-white dark:border-[#2F2A42] dark:bg-[#1C1927]"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              aria-label="خروج از حساب مدیر"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD7EB] bg-white text-rose-600 hover:bg-rose-50 dark:border-[#2F2A42] dark:bg-[#1C1927]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  const currentNav = ADMIN_NAV.find((n) => n.id === section)!;

  return (
    <div
      dir="rtl"
      className="flex h-screen w-full overflow-hidden bg-[#FAF9FD] text-[#171522] dark:bg-[#111018] dark:text-[#F1EFF8]"
    >
      <div className="hidden h-full lg:block">{sidebarBody}</div>
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full shadow-2xl">{sidebarBody}</div>
          <button
            type="button"
            aria-label="بستن پس‌زمینه"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/35"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#ECE7F4] bg-[#FAF9FD]/90 px-4 sm:px-6 dark:border-[#231F32] dark:bg-[#111018]/90">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="باز کردن منوی مدیریت"
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#EFEBF8] lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <h1 className="text-[15.5px] font-bold">{currentNav.label}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchOverview()}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3 text-[12px] font-medium hover:border-[#7C3AED] disabled:opacity-60 dark:border-[#2F2A42] dark:bg-[#191625]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>به‌روزرسانی</span>
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-[1160px] space-y-5">
            {notice && (
              <div
                role="status"
                className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-[12.5px] ${
                  notice.isError
                    ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  {notice.isError ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  <span>{notice.text}</span>
                </span>
                <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {loadError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200">
                {loadError}
              </div>
            )}

            {!overview ? (
              <div className="flex h-64 items-center justify-center gap-2 text-[13px] text-[#736B88]">
                <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" />
                <span>در حال بارگذاری ماژول‌های کنترلی...</span>
              </div>
            ) : (
              <>
                {section === 'overview' && (
                  <div className="space-y-5">
                    <AdminAiCostPanel />
                    {/* Top KPI Strip: Global Financial, Consumption, Subscription & Platform Health */}
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">کل درآمد تأییدشده</div>
                        <div className="mt-1 text-[18px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                          {formatPersianNumber(overview.paidRevenueToman)} تومان
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
                          خالص: {formatPersianNumber(overview.netRevenueToman)} تومان
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">وضعیت پرداخت‌ها و مالی</div>
                        <div className="mt-1 text-[18px] font-bold tabular-nums">
                          {formatPersianNumber(overview.paidPurchasesCount)} موفق
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
                          {formatPersianNumber(overview.pendingPurchasesCount)} در انتظار ·{' '}
                          {formatPersianNumber(overview.refundedPurchasesCount)} بازگشتی
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">مصرف امروز سرور</div>
                        <div className="mt-1 text-[18px] font-bold tabular-nums">
                          {formatPersianNumber(overview.totalTodayTokens)} توکن
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
                          {formatPersianNumber(overview.totalTodayRequests)} درخواست ·{' '}
                          {formatPersianNumber(overview.activeTodayUsers)} کاربر فعال
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">مصرف کل تجمیعی</div>
                        <div className="mt-1 text-[18px] font-bold tabular-nums">
                          {formatPersianNumber(overview.allTimeTotalTokens)} توکن
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692] tabular-nums">
                          {formatPersianNumber(overview.allTimeTotalRequests)} کل درخواست ثبت‌شده
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">کاربران و اشتراک‌ها</div>
                        <div className="mt-1 text-[18px] font-bold tabular-nums">
                          {formatPersianNumber(overview.totalUsers)} کاربر
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692]">
                          {formatPersianNumber(overview.studentUsers)} دانشجو ·{' '}
                          {formatPersianNumber(overview.researcherUsers)} پژوهشگر ·{' '}
                          {formatPersianNumber(overview.activeSubscriptionsCount)} اشتراک
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="text-[11.5px] text-[#736B88]">وضعیت پلتفرم اصلی</div>
                        <div
                          className={`mt-1 flex items-center gap-1.5 text-[15.5px] font-bold ${
                            overview.platform.maintenanceMode
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <Activity className="h-4 w-4" />
                          <span>{overview.platform.maintenanceMode ? 'حالت تعمیرات' : 'در حال سرویس'}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#7D7692]">
                          ثبت‌نام: {overview.platform.allowRegistration ? 'باز' : 'متوقف'}
                        </div>
                      </div>
                    </div>

                    {/* Global Financial/Payments + Global Consumption Panels */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Global Financial & Payments Panel */}
                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="flex items-center justify-between">
                          <div>
                            <h2 className="text-[14px] font-bold">خلاصه مالی و پرداختی کل سیستم</h2>
                            <p className="text-[11.5px] text-[#736B88]">
                              فروش ناخالص، مالیات ({formatPersianNumber(overview.platform.vatPercentage)}٪)، کارمزد درگاه و درآمد خالص
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSection('purchases')}
                            className="text-[12px] font-medium text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                          >
                            دفتر کل مالی
                          </button>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">فروش ناخالص</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.paidRevenueToman)} تومان
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">مالیات + کارمزد</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.estimatedVatToman + overview.estimatedGatewayFeesToman)} تومان
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">در انتظار / بازگشتی</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.pendingAmountToman + overview.refundedAmountToman)} تومان
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">میانگین هر کاربر</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.arpuToman)} تومان
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1.5 text-[12px]">
                          <div className="text-[11.5px] font-semibold text-[#5E5773] dark:text-[#ABA4BE]">
                            عملکرد مالی به تفکیک درگاه پرداخت:
                          </div>
                          {overview.gatewayBreakdown.map((g) => (
                            <div
                              key={g.gatewayId}
                              className="flex items-center justify-between border-b border-[#F3EFFA] pb-1 dark:border-[#252036]"
                            >
                              <span className="font-medium">
                                {g.gatewayName}{' '}
                                <span className="text-[11px] text-[#7D7692]">
                                  ({g.enabled ? (g.sandbox ? 'تست' : 'عملیاتی') : 'غیرفعال'})
                                </span>
                              </span>
                              <span className="tabular-nums text-[#4E4763] dark:text-[#D5D0E6]">
                                {formatPersianNumber(g.paidToman)} تومان · {formatPersianNumber(g.paidCount)} پرداخت
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Global Consumption Panel */}
                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="flex items-center justify-between">
                          <div>
                            <h2 className="text-[14px] font-bold">خلاصه مصرفی کل و روند ۷ روز گذشته</h2>
                            <p className="text-[11.5px] text-[#736B88]">
                              مجموع توکن‌های ورودی/خروجی و واحد سهمیه مصرف‌شده در کل سیستم
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSection('usage')}
                            className="text-[12px] font-medium text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                          >
                            جزئیات مصرف
                          </button>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">توکن ۷ روز اخیر</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.last7DaysTotalTokens)}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">توکن ورودی کل</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.allTimeInputTokens)}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">توکن خروجی کل</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(overview.allTimeOutputTokens)}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF8FE] p-2.5 dark:bg-[#1C1829]">
                            <div className="text-[10.5px] text-[#736B88]">واحد سهمیه کل</div>
                            <div className="mt-0.5 text-[13px] font-bold tabular-nums">
                              {formatPersianNumber(Math.round(overview.allTimeQuotaUnits))}
                            </div>
                          </div>
                        </div>

                        {(() => {
                          const maxTokens = Math.max(1, ...overview.globalLast7Days.map((d) => d.tokens));
                          return (
                            <div className="mt-3 flex h-28 items-end gap-2">
                              {overview.globalLast7Days.map((d) => {
                                const h = Math.max(6, Math.round((d.tokens / maxTokens) * 100));
                                return (
                                  <div key={d.dateKey} className="flex flex-1 flex-col items-center gap-1">
                                    <span className="text-[10px] text-[#736B88] tabular-nums">
                                      {formatPersianNumber(d.tokens)}
                                    </span>
                                    <div className="flex h-16 w-full items-end rounded-md bg-[#F4F0FB] p-0.5 dark:bg-[#1F1A2E]">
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
                          );
                        })()}
                      </div>
                    </div>

                    {/* Per-User Financial, Consumption & Payment Breakdown Table right inside Dashboard */}
                    <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF7] px-4 py-3.5 dark:border-[#2A243C]">
                        <div>
                          <h2 className="text-[14.5px] font-bold">
                            گزارش مالی، مصرفی و پرداختی به تفکیک هر کاربر
                          </h2>
                          <p className="text-[11.5px] text-[#736B88]">
                            مشاهده مصرف لحظه‌ای و تجمیعی، وضعیت اشتراک و مجموع پرداختی هر کاربر همراه با دسترسی سریع به پرونده کامل
                          </p>
                        </div>
                        <div className="flex items-center gap-1 rounded-xl bg-[#F4F0FB] p-1 dark:bg-[#1F1B2E]">
                          {(
                            [
                              { id: 'all', label: 'همه کاربران' },
                              { id: 'with_usage', label: 'دارای مصرف' },
                              { id: 'with_payments', label: 'دارای پرداخت' },
                            ] as const
                          ).map((tabItem) => (
                            <button
                              key={tabItem.id}
                              type="button"
                              onClick={() => setDashboardUserScope(tabItem.id)}
                              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                                dashboardUserScope === tabItem.id
                                  ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#2E244C] dark:text-[#EDE9FE]'
                                  : 'text-[#625B77] hover:text-[#1D192B] dark:text-[#ABA4BE]'
                              }`}
                            >
                              {tabItem.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-right text-[12px]">
                          <thead className="bg-[#FAF8FE] text-[11px] text-[#6B6480] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold whitespace-nowrap">کاربر / پنل</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">اشتراک</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">مصرف امروز</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">مصرف کل (تجمیعی)</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">جمع پرداختی موفق</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">در انتظار / آخرین درگاه</th>
                              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">فضای کار</th>
                              <th className="px-4 py-2.5 text-left font-semibold whitespace-nowrap">پرونده جزئیات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                            {overview.users
                              .filter((u) => {
                                if (dashboardUserScope === 'with_usage') return u.allTimeRequests > 0;
                                if (dashboardUserScope === 'with_payments') return u.totalPurchasesCount > 0;
                                return true;
                              })
                              .map((u) => {
                                const todayPct =
                                  u.effectiveTokenLimit > 0
                                    ? Math.min(100, Math.round((u.todayTokens / u.effectiveTokenLimit) * 100))
                                    : 0;
                                return (
                                  <tr key={u.id} className="hover:bg-[#FAF8FE] dark:hover:bg-[#1C182A]">
                                    <td className="px-4 py-2.5">
                                      <div className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                                        {u.name}
                                        {u.role === 'admin' && (
                                          <span className="mr-1.5 text-[10.5px] text-[#6D28D9] dark:text-[#C4B5FD]">
                                            · مدیر
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[#736B88]">
                                        <span dir="ltr" className="font-mono">
                                          {u.username || u.email || u.id}
                                        </span>
                                        {' · '}
                                        {u.role === 'admin'
                                          ? 'مدیر'
                                          : u.accountType === 'researcher'
                                            ? 'پژوهشگر/استاد'
                                            : 'دانشجو'}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 whitespace-nowrap">
                                      {u.subscription ? (
                                        <span className="font-medium text-[#4C1D95] dark:text-[#DDD6FE]">
                                          {u.subscription.planName}
                                        </span>
                                      ) : (
                                        <span className="text-[#88819D]">پیش‌فرض</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                                      <div>
                                        {formatPersianNumber(u.todayTokens)} توکن ({formatPersianNumber(todayPct)}٪)
                                      </div>
                                      <div className="text-[10.5px] text-[#7D7692]">
                                        {formatPersianNumber(u.todayRequests)} درخواست
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                                      <div className="font-semibold">
                                        {formatPersianNumber(u.allTimeTokens)} توکن
                                      </div>
                                      <div className="text-[10.5px] text-[#7D7692]">
                                        {formatPersianNumber(u.allTimeRequests)} درخواست کل
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                                      <div className="font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                                        {formatPersianNumber(u.totalPaidToman)} تومان
                                      </div>
                                      <div className="text-[10.5px] text-[#7D7692]">
                                        {formatPersianNumber(u.paidPurchasesCount)} فاکتور موفق
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                                      <div>
                                        {u.pendingAmountToman > 0
                                          ? `${formatPersianNumber(u.pendingAmountToman)} تومان`
                                          : '—'}
                                      </div>
                                      <div className="text-[10.5px] text-[#7D7692]">
                                        {u.lastGatewayName || 'بدون تراکنش'}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap text-[#5C5570] dark:text-[#ABA4BE]">
                                      {formatPersianNumber(u.workspaceChatsCount)} مقاله ·{' '}
                                      {formatPersianNumber(u.activeSessionsCount)} نشست
                                    </td>
                                    <td className="px-4 py-2.5 text-left whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => setDossierUserId(u.id)}
                                        className="rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#4C1D95] transition-colors hover:border-[#7C3AED] dark:border-[#322C47] dark:bg-[#1E1A2C] dark:text-[#DDD6FE]"
                                      >
                                        پرونده کامل
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Master Platform Controls */}
                    <form
                      onSubmit={handleSaveMasterControls}
                      className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]"
                    >
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sliders className="h-4.5 w-4.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                          <div>
                            <h2 className="text-[14.5px] font-bold">
                              کنترل کامل پلتفرم اصلی و قوانین سراسری
                            </h2>
                            <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                              تغییرات این بخش بلافاصله روی صفحه اصلی، فرم ثبت‌نام، فاکتورها و دسترسی کاربران اعمال می‌شود.
                            </p>
                          </div>
                        </div>
                        <button
                          type="submit"
                          disabled={savingPlatform}
                          className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
                        >
                          <Save className="h-4 w-4" />
                          <span>{savingPlatform ? 'در حال ذخیره...' : 'اعمال تغییرات'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E7E2F2] bg-[#FAF8FE] px-3.5 py-2.5 dark:border-[#2D2742] dark:bg-[#1B1829]">
                          <span className="text-[12.5px] font-medium">
                            حالت تعمیرات پلتفرم اصلی
                          </span>
                          <input
                            type="checkbox"
                            checked={maintenanceMode}
                            onChange={(e) => setMaintenanceMode(e.target.checked)}
                            className="h-4 w-4 accent-[#6D28D9]"
                          />
                        </label>

                        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E7E2F2] bg-[#FAF8FE] px-3.5 py-2.5 dark:border-[#2D2742] dark:bg-[#1B1829]">
                          <span className="text-[12.5px] font-medium">
                            اجازه ثبت‌نام کاربر جدید
                          </span>
                          <input
                            type="checkbox"
                            checked={allowRegistration}
                            onChange={(e) => setAllowRegistration(e.target.checked)}
                            className="h-4 w-4 accent-[#6D28D9]"
                          />
                        </label>

                        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E7E2F2] bg-[#FAF8FE] px-3.5 py-2.5 dark:border-[#2D2742] dark:bg-[#1B1829]">
                          <span className="text-[12.5px] font-medium">
                            الزام پذیرش قوانین و حریم خصوصی
                          </span>
                          <input
                            type="checkbox"
                            checked={requireLegalAcceptance}
                            onChange={(e) => setRequireLegalAcceptance(e.target.checked)}
                            className="h-4 w-4 accent-[#6D28D9]"
                          />
                        </label>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-[11.5px] text-[#6B6480]">
                            پیام نمایشی در حالت تعمیرات
                          </label>
                          <input
                            value={maintenanceMessage}
                            onChange={(e) => setMaintenanceMessage(e.target.value)}
                            className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11.5px] text-[#6B6480]">
                            مالیات ارزش افزوده (٪)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            step="0.5"
                            dir="ltr"
                            value={vatPercentage}
                            onChange={(e) => setVatPercentage(e.target.value)}
                            className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11.5px] text-[#6B6480]">
                            پیشوند کد رهگیری فاکتور
                          </label>
                          <input
                            dir="ltr"
                            value={invoicePrefix}
                            onChange={(e) => setInvoicePrefix(e.target.value)}
                            className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] dark:border-[#322C47] dark:bg-[#1C1829]"
                          />
                        </div>
                      </div>
                    </form>

                    {/* Quick Infra Summary */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[14px] font-bold">وضعیت درگاه API هوش مصنوعی (GapGPT)</h3>
                          <button
                            type="button"
                            onClick={() => setSection('ai_apis')}
                            className="text-[12px] font-medium text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                          >
                            مدیریت کلیدها
                          </button>
                        </div>
                        <div className="mt-3 space-y-2 text-[12.5px]">
                          {overview.aiProviders.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between border-b border-[#F3EFFA] pb-1.5 dark:border-[#252036]"
                            >
                              <span>
                                {p.name}
                                {p.isDefault ? ' · پیش‌فرض' : ''}
                              </span>
                              <span
                                className={
                                  p.enabled && p.hasSecret
                                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                    : 'text-[#7D7692]'
                                }
                              >
                                {p.enabled ? 'فعال' : 'خاموش'} ·{' '}
                                {p.hasSecret ? (
                                  <span dir="ltr" className="inline-block font-mono">
                                    {p.secretMasked}
                                  </span>
                                ) : (
                                  'بدون کلید'
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[14px] font-bold">وضعیت درگاه‌های پرداخت</h3>
                          <button
                            type="button"
                            onClick={() => setSection('payments')}
                            className="text-[12px] font-medium text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                          >
                            تنظیم درگاه‌ها
                          </button>
                        </div>
                        <div className="mt-3 space-y-2 text-[12.5px]">
                          {overview.paymentGateways.map((g) => (
                            <div
                              key={g.id}
                              className="flex items-center justify-between border-b border-[#F3EFFA] pb-1.5 dark:border-[#252036]"
                            >
                              <span>{g.name}</span>
                              <span
                                className={
                                  g.enabled
                                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                    : 'text-[#7D7692]'
                                }
                              >
                                {g.enabled ? (g.sandbox ? 'فعال (تست)' : 'فعال (عملیاتی)') : 'غیرفعال'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {section === 'users' && (
                  <AdminUsersSection
                    overview={overview}
                    currentUser={adminUser}
                    onOverviewUpdated={handleOverviewUpdated}
                    onOpenDossier={(userId) => setDossierUserId(userId)}
                    onNotify={notify}
                  />
                )}

                {(section === 'subscriptions' || section === 'purchases') && (
                  <AdminCommerceSection
                    mode={section}
                    overview={overview}
                    onOverviewUpdated={handleOverviewUpdated}
                    onNotify={notify}
                  />
                )}

                {(section === 'usage' ||
                  section === 'ai_apis' ||
                  section === 'payments' ||
                  section === 'alerts') && (
                  <AdminInfraSection
                    mode={section}
                    overview={overview}
                    onOverviewUpdated={handleOverviewUpdated}
                    onNotify={notify}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {dossierUserId && overview && (
        <AdminUserDossierModal
          userId={dossierUserId}
          overview={overview}
          onClose={() => setDossierUserId(null)}
          onOverviewUpdated={handleOverviewUpdated}
          onNotify={notify}
        />
      )}
    </div>
  );
}
