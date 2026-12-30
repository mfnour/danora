import { type FormEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calendar,
  Check,
  Cpu,
  CreditCard,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Loader2,
  Lock,
  Mail,
  Moon,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import type { AccountType, AuthUser } from '../types';
import {
  IRAN_AND_GLOBAL_UNIVERSITIES,
  RESEARCHER_LEVEL_OPTIONS,
  RESEARCHER_STATUS_OPTIONS,
  STUDENT_LEVEL_OPTIONS,
  STUDENT_STATUS_OPTIONS,
  evaluatePasswordStrength,
  normalizeIdentifier,
  validateAdminSetupForm,
  validateFullRegisterForm,
  validateLoginForm,
  validateRegisterAcademicStep,
  validateRegisterIdentityStep,
  type AuthFormErrors,
} from '../utils/authValidation';
import {
  BRAND_LOCKUP,
  BRAND_NAME_FA,
  BRAND_TAGLINE,
  PLATFORM_NAME,
  PLATFORM_NAME_FA,
} from '../utils/appRoutes';
import { BrandAvatar } from './BrandAvatar';
import type { LegalDocId } from './LegalPageView';

const EDITORIAL_VISUAL_URL = '/src/assets/images/login_editorial_violet_1798365508957.jpg';

interface LoginViewProps {
  hasUsers: boolean | null;
  adminSetupRequired: boolean;
  allowRegistration?: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onOpenLegalDoc: (docId: LegalDocId) => void;
}

type AuthMode = 'login' | 'register';
type RegisterStep = 1 | 2 | 3;

const REGISTER_STEPS: Array<{ step: RegisterStep; title: string }> = [
  { step: 1, title: 'هویت' },
  { step: 2, title: 'تحصیلی' },
  { step: 3, title: 'امنیت' },
];

export function LoginView({
  hasUsers,
  adminSetupRequired,
  allowRegistration = true,
  theme,
  onToggleTheme,
  onAuthenticated,
  onOpenLegalDoc,
}: LoginViewProps) {
  const [mode, setMode] = useState<AuthMode>(() =>
    adminSetupRequired || hasUsers === false ? 'register' : 'login',
  );
  const [regStep, setRegStep] = useState<RegisterStep>(1);

  // Step 1: Account type & Identity
  const [accountType, setAccountType] = useState<AccountType>('student');
  const [name, setName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2: Academic profile
  const [academicLevel, setAcademicLevel] = useState<string>(STUDENT_LEVEL_OPTIONS[2]);
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [educationStatus, setEducationStatus] = useState<string>(STUDENT_STATUS_OPTIONS[0]);
  const [entryYear, setEntryYear] = useState('');
  const [academicCode, setAcademicCode] = useState('');

  // Step 3 (and Login / Admin setup): Credentials & Verification
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notRobot, setNotRobot] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaSvg, setCaptchaSvg] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthFormErrors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [modeInitialized, setModeInitialized] = useState(hasUsers !== null);
  const [shakeCount, setShakeCount] = useState(0);
  const showcaseRef = useRef<HTMLDivElement | null>(null);

  const isAdminSetup = adminSetupRequired && mode === 'register';

  // Switch cleanly to first-run admin setup tab once server reports no admin exists yet
  useEffect(() => {
    if (!modeInitialized && hasUsers !== null) {
      setMode(adminSetupRequired || (!hasUsers && allowRegistration) ? 'register' : 'login');
      setModeInitialized(true);
    }
  }, [hasUsers, adminSetupRequired, allowRegistration, modeInitialized]);

  useEffect(() => {
    if (!allowRegistration && !adminSetupRequired && mode === 'register') {
      setMode('login');
    }
  }, [allowRegistration, adminSetupRequired, mode]);

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      const res = await fetch('/api/auth/captcha', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { captchaId?: string; svg?: string };
      if (data.captchaId && data.svg) {
        setCaptchaId(data.captchaId);
        setCaptchaSvg(data.svg);
        setCaptchaAnswer('');
      }
    } catch {
      // Leave previous state cleanly if network hiccups
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  // Load SVG CAPTCHA when user reaches registration step 3
  useEffect(() => {
    if (mode === 'register' && !isAdminSetup && regStep === 3 && !captchaId) {
      void loadCaptcha();
    }
  }, [mode, isAdminSetup, regStep, captchaId, loadCaptcha]);

  const handleSelectAccountType = (nextType: AccountType) => {
    setAccountType(nextType);
    if (nextType === 'student') {
      setAcademicLevel(STUDENT_LEVEL_OPTIONS[2]);
      setEducationStatus(STUDENT_STATUS_OPTIONS[0]);
    } else {
      setAcademicLevel(RESEARCHER_LEVEL_OPTIONS[3]);
      setEducationStatus(RESEARCHER_STATUS_OPTIONS[0]);
    }
    setFieldErrors((prev) => ({
      ...prev,
      academicLevel: undefined,
      educationStatus: undefined,
    }));
  };

  const handleShowcasePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = showcaseRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--login-mx', `${(relX * 100).toFixed(2)}%`);
    el.style.setProperty('--login-my', `${(relY * 100).toFixed(2)}%`);
    el.style.setProperty('--login-px', `${((relX - 0.5) * -14).toFixed(2)}px`);
    el.style.setProperty('--login-py', `${((relY - 0.5) * -10).toFixed(2)}px`);
    el.style.setProperty('--login-spot-opacity', '1');
  };

  const handleShowcasePointerLeave = () => {
    const el = showcaseRef.current;
    if (!el) return;
    el.style.setProperty('--login-px', '0px');
    el.style.setProperty('--login-py', '0px');
    el.style.setProperty('--login-spot-opacity', '0');
  };

  const triggerShake = () => setShakeCount((c) => c + 1);
  const strength = evaluatePasswordStrength(password);

  const clearError = (key: keyof AuthFormErrors) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === 'register' && !allowRegistration && !adminSetupRequired) {
      setServerError('ثبت‌نام کاربر جدید موقتاً توسط مدیر سیستم متوقف شده است.');
      return;
    }
    setMode(nextMode);
    setRegStep(1);
    setFieldErrors({});
    setServerError('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleNextStep = () => {
    setServerError('');
    if (regStep === 1) {
      const errs = validateRegisterIdentityStep({ name, nationalId, phone });
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        triggerShake();
        return;
      }
      setFieldErrors({});
      setRegStep(2);
      return;
    }
    if (regStep === 2) {
      const errs = validateRegisterAcademicStep({
        academicLevel,
        university,
        major,
        specialization,
        educationStatus,
        entryYear,
        academicCode,
      });
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        triggerShake();
        return;
      }
      setFieldErrors({});
      setRegStep(3);
      if (!captchaId) void loadCaptcha();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setServerError('');

    // Advance step cleanly if user presses Enter inside step 1 or 2
    if (mode === 'register' && !isAdminSetup && regStep < 3) {
      handleNextStep();
      return;
    }

    const validationErrors =
      mode === 'login'
        ? validateLoginForm(email, password)
        : isAdminSetup
          ? validateAdminSetupForm(email, password, confirmPassword)
          : validateFullRegisterForm({
              accountType,
              name,
              nationalId,
              phone,
              academicLevel,
              university,
              major,
              specialization,
              educationStatus,
              entryYear,
              academicCode,
              identifier: email,
              password,
              confirmPassword,
              notRobot,
              captchaAnswer,
              acceptedLegal,
            });

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      if (mode === 'register' && !isAdminSetup) {
        if (validationErrors.name || validationErrors.nationalId || validationErrors.phone) {
          setRegStep(1);
        } else if (
          validationErrors.academicLevel ||
          validationErrors.university ||
          validationErrors.major ||
          validationErrors.specialization ||
          validationErrors.educationStatus ||
          validationErrors.entryYear ||
          validationErrors.academicCode
        ) {
          setRegStep(2);
        }
      }
      triggerShake();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const endpoint =
        mode === 'login'
          ? '/api/auth/login'
          : isAdminSetup
            ? '/api/auth/admin/setup'
            : '/api/auth/register';
      const normalizedId = normalizeIdentifier(email);
      const body =
        mode === 'login'
          ? { identifier: normalizedId, password }
          : isAdminSetup
            ? { name: name.trim() || 'مدیر سیستم', identifier: normalizedId, password }
            : {
                accountType,
                name: name.trim(),
                identifier: normalizedId,
                password,
                profile: {
                  nationalId: nationalId.trim(),
                  phone: phone.trim(),
                  academicLevel: academicLevel.trim(),
                  university: university.trim(),
                  major: major.trim(),
                  specialization: specialization.trim(),
                  educationStatus: educationStatus.trim(),
                  entryYear: entryYear.trim(),
                  academicCode: academicCode.trim(),
                },
                notRobot,
                captchaId,
                captchaAnswer: captchaAnswer.trim(),
                acceptedLegal,
              };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };

      if (!response.ok || !payload.token || !payload.user) {
        setServerError(
          payload.error ||
            (mode === 'login'
              ? 'ورود ناموفق بود. لطفاً اطلاعات را دوباره بررسی کنید.'
              : isAdminSetup
                ? 'تنظیم حساب مدیر ناموفق بود.'
                : 'ایجاد حساب کاربری ناموفق بود.'),
        );
        // Server consumes single-use CAPTCHA on every registration attempt
        if (mode === 'register' && !isAdminSetup) {
          void loadCaptcha();
        }
        triggerShake();
        return;
      }

      onAuthenticated(payload.token, payload.user);
    } catch {
      setServerError('ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.');
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  };

  const levelOptions =
    accountType === 'student' ? STUDENT_LEVEL_OPTIONS : RESEARCHER_LEVEL_OPTIONS;
  const statusOptions =
    accountType === 'student' ? STUDENT_STATUS_OPTIONS : RESEARCHER_STATUS_OPTIONS;
  const captchaImgSrc = captchaSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(captchaSvg)}`
    : '';

  const inputClass = (hasError?: string) =>
    `h-11 w-full rounded-xl border bg-[#FCFBFD] px-3.5 text-[13.5px] text-[#171522] placeholder:text-[#968FAE] transition-all duration-150 focus:bg-white focus:outline-none dark:bg-[#1C1829] dark:text-[#F4F2FA] dark:placeholder:text-[#6E6786] dark:focus:bg-[#201C30] ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 dark:border-rose-500/70'
        : 'border-[#E2DCED] hover:border-[#CBC1E3] focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/12 dark:border-[#302A45] dark:hover:border-[#433A61] dark:focus:border-[#8B5CF6] dark:focus:ring-[#8B5CF6]/18'
    }`;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7F5FC] text-[#171522] lg:h-screen lg:flex-row lg:overflow-hidden dark:bg-[#0F0E16] dark:text-[#F1EFF8]">
      {/* Right RTL Form Column */}
      <section
        aria-label="فرم ورود و ثبت‌نام"
        className="relative order-2 -mt-6 z-10 flex min-h-[calc(100vh-11rem)] w-full flex-col justify-between overflow-x-hidden rounded-t-[28px] bg-[#F7F5FC] px-4 py-5 shadow-[0_-16px_40px_-20px_rgba(20,10,42,0.4)] sm:px-8 lg:order-1 lg:mt-0 lg:h-full lg:min-h-0 lg:w-[49%] lg:shrink-0 lg:overflow-y-auto lg:rounded-none lg:px-10 lg:py-6 lg:shadow-none xl:w-[46%] xl:px-12 dark:bg-[#0F0E16]"
      >
        {/* Layered ambient violet lighting and quiet architectural grid (isolated so they never widen scroll area) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-[28px] lg:rounded-none"
        >
          <div className="login-grid-bg absolute inset-0" />
          <div className="login-ambient-blob absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#7C3AED]/14 blur-3xl dark:bg-[#7C3AED]/20" />
          <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#A78BFA]/12 blur-3xl dark:bg-[#5B21B6]/18" />
        </div>

        {/* Minimal column top bar (desktop only; mobile uses hero banner header) */}
        <div className="login-rise-1 relative z-10 hidden items-center justify-between gap-4 lg:flex">
          <div className="flex items-center gap-2.5">
            <BrandAvatar
              size="sm"
              className="ring-2 ring-[#7C3AED]/15 transition-transform duration-200 hover:scale-105 dark:ring-[#A78BFA]/25"
            />
            <div className="flex flex-col">
              <span className="text-[15px] font-bold leading-tight tracking-tight text-[#1D192B] whitespace-nowrap dark:text-[#F4F2FA]">
                {BRAND_LOCKUP}
              </span>
              <span className="text-[11px] font-medium text-[#766E8E] dark:text-[#968EAE]">
                {PLATFORM_NAME_FA}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'فعال‌سازی حالت تاریک' : 'فعال‌سازی حالت روشن'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2DCED] bg-white/90 text-[#4E4861] shadow-xs backdrop-blur-sm transition-all duration-150 hover:border-[#C4B5FD] hover:bg-white hover:text-[#6D28D9] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED] dark:border-[#2C273F] dark:bg-[#191625]/90 dark:text-[#CBC5DF] dark:hover:border-[#6D28D9] dark:hover:bg-[#242038] dark:hover:text-[#DDD6FE]"
          >
            <span key={theme} className="login-icon-pop inline-flex">
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </span>
          </button>
        </div>

        {/* Centered elevated authentication card */}
        <div className="relative z-10 mx-auto my-5 w-full max-w-[470px] lg:my-4">
          <div className="rounded-[26px] border border-[#E5DFF3] bg-white/92 p-5 shadow-[0_24px_60px_-28px_rgba(76,29,149,0.2)] backdrop-blur-xl sm:p-7 dark:border-[#29233D] dark:bg-[#151220]/92 dark:shadow-[0_28px_64px_-28px_rgba(0,0,0,0.65)]">
            <div key={`head-${mode}-${isAdminSetup ? 'adm' : 'usr'}`} className="login-swap mb-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F3EFFD] to-[#EAE2FC] text-[#6D28D9] ring-1 ring-[#7C3AED]/12 dark:from-[#2B1F4D] dark:to-[#1F1738] dark:text-[#C4B5FD] dark:ring-[#8B5CF6]/25">
                  {mode === 'login' ? (
                    <BookOpenCheck className="h-5 w-5" />
                  ) : isAdminSetup ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <GraduationCap className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h1 className="text-[clamp(1.35rem,1.9vw,1.65rem)] font-bold leading-[1.25] tracking-tight text-[#171522] [text-wrap:balance] dark:text-[#F5F3FA]">
                    {mode === 'login'
                      ? 'خوش آمدید'
                      : isAdminSetup
                        ? 'تنظیم حساب مدیر'
                        : 'ایجاد حساب پژوهشی'}
                  </h1>
                  <p className="mt-0.5 text-[12.5px] leading-[1.55] text-[#645D7A] dark:text-[#A49DBB]">
                    {mode === 'login'
                      ? 'برای ادامه کار روی مقالات و کتابخانه‌ها وارد شوید.'
                      : isAdminSetup
                        ? 'نام کاربری و رمز عبور مدیر را برای اولین ورود تعیین کنید.'
                        : 'محیط کاری متناسب با نقش شما شخصی‌سازی می‌شود.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Mode segmented switcher */}
            <div
              role="tablist"
              aria-label="انتخاب نوع عملیات حساب"
              className="login-rise-2 relative mb-5 grid grid-cols-2 rounded-2xl border border-[#E9E3F5] bg-[#F2EEF9] p-1 dark:border-[#262138] dark:bg-[#1E192D]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow-[0_2px_10px_-3px_rgba(76,29,149,0.2)] ring-1 ring-[#7C3AED]/10 transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] dark:bg-[#2F2450] dark:shadow-none dark:ring-[#A78BFA]/20 ${
                  mode === 'register' ? '-translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`relative z-10 h-10 rounded-xl text-[13.5px] font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED] ${
                  mode === 'login'
                    ? 'text-[#4C1D95] dark:text-[#F5F3FF]'
                    : 'text-[#635C78] hover:text-[#1D192B] dark:text-[#A099B8] dark:hover:text-[#ECEAF5]'
                }`}
              >
                ورود به حساب
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                disabled={!allowRegistration && !adminSetupRequired}
                onClick={() => switchMode('register')}
                className={`relative z-10 h-10 rounded-xl text-[13.5px] font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50 ${
                  mode === 'register'
                    ? 'text-[#4C1D95] dark:text-[#F5F3FF]'
                    : 'text-[#635C78] hover:text-[#1D192B] dark:text-[#A099B8] dark:hover:text-[#ECEAF5]'
                }`}
              >
                {adminSetupRequired
                  ? 'تنظیم حساب مدیر'
                  : allowRegistration
                    ? 'ایجاد حساب جدید'
                    : 'ثبت‌نام (بسته)'}
              </button>
            </div>

          {!allowRegistration && !adminSetupRequired && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[12px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              پذیرش ثبت‌نام جدید موقتاً توسط مدیر سیستم متوقف شده است. کاربران دارای حساب می‌توانند وارد شوند.
            </div>
          )}

          {/* 3-Step Registration Indicator */}
          {mode === 'register' && !isAdminSetup && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#E7E2F2] bg-white/80 px-3.5 py-2 dark:border-[#29243A] dark:bg-[#181523]">
              {REGISTER_STEPS.map((item, idx) => {
                const isDone = regStep > item.step;
                const isActive = regStep === item.step;
                return (
                  <div
                    key={item.step}
                    className={`flex items-center gap-2 ${
                      idx < REGISTER_STEPS.length - 1 ? 'flex-1' : 'shrink-0'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (item.step < regStep) setRegStep(item.step);
                      }}
                      disabled={item.step > regStep}
                      className={`flex shrink-0 items-center gap-1.5 text-[12px] font-semibold transition-colors ${
                        isActive
                          ? 'text-[#5B21B6] dark:text-[#DDD6FE]'
                          : isDone
                            ? 'cursor-pointer text-emerald-700 dark:text-emerald-400'
                            : 'cursor-default text-[#8E87A5] dark:text-[#6D6684]'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          isActive
                            ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                            : isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#ECE7F6] text-[#6F6887] dark:bg-[#262138] dark:text-[#968EAE]'
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5" /> : item.step}
                      </span>
                      <span className="whitespace-nowrap">{item.title}</span>
                    </button>
                    {idx < REGISTER_STEPS.length - 1 && (
                      <div
                        aria-hidden="true"
                        className={`h-px flex-1 ${
                          regStep > item.step
                            ? 'bg-emerald-500/70'
                            : 'bg-[#E3DDF0] dark:bg-[#2C2640]'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Server error notice */}
          {serverError && (
            <div
              key={`err-${shakeCount}`}
              role="alert"
              className="login-shake mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{serverError}</span>
            </div>
          )}

          <div key={`shake-${shakeCount}`} className={shakeCount > 0 ? 'login-shake' : ''}>
            <form
              key={`form-${mode}-${regStep}`}
              onSubmit={handleSubmit}
              noValidate
              className="login-swap space-y-3.5"
            >
              {/* REGISTER STEP 1: Role + Full Identity */}
              {mode === 'register' && !isAdminSetup && regStep === 1 && (
                <>
                  <div>
                    <span className="mb-2 block text-[12.5px] font-semibold text-[#2E2940] dark:text-[#DFDBF0]">
                      نوع پنل کاربری
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectAccountType('student')}
                        aria-pressed={accountType === 'student'}
                        className={`relative flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-right transition-all duration-200 ${
                          accountType === 'student'
                            ? 'border-[#6D28D9] bg-gradient-to-br from-[#F7F3FE] to-[#EFE8FD] text-[#3B157A] ring-2 ring-[#6D28D9]/18 dark:border-[#8B5CF6] dark:from-[#2C1F52] dark:to-[#22193E] dark:text-[#F5F3FF]'
                            : 'border-[#E2DCED] bg-[#FCFBFD] text-[#4A445E] hover:border-[#C4B5FD] hover:bg-white dark:border-[#2E2942] dark:bg-[#1C1829] dark:text-[#C4BDD8] dark:hover:border-[#4C3F78] dark:hover:bg-[#231E34]'
                        }`}
                      >
                        {accountType === 'student' && (
                          <span className="absolute top-2.5 left-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#6D28D9] text-white dark:bg-[#8B5CF6]">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                            accountType === 'student'
                              ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                              : 'bg-[#F0EBF9] text-[#6D28D9] dark:bg-[#2A2340] dark:text-[#C4B5FD]'
                          }`}
                        >
                          <GraduationCap className="h-4.5 w-4.5" />
                        </span>
                        <span>
                          <span className="block text-[13px] font-bold">دانشجو</span>
                          <span className="mt-0.5 block text-[11px] leading-snug opacity-80">
                            پایان‌نامه، سمینار و مقاله
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectAccountType('researcher')}
                        aria-pressed={accountType === 'researcher'}
                        className={`relative flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-right transition-all duration-200 ${
                          accountType === 'researcher'
                            ? 'border-[#6D28D9] bg-gradient-to-br from-[#F7F3FE] to-[#EFE8FD] text-[#3B157A] ring-2 ring-[#6D28D9]/18 dark:border-[#8B5CF6] dark:from-[#2C1F52] dark:to-[#22193E] dark:text-[#F5F3FF]'
                            : 'border-[#E2DCED] bg-[#FCFBFD] text-[#4A445E] hover:border-[#C4B5FD] hover:bg-white dark:border-[#2E2942] dark:bg-[#1C1829] dark:text-[#C4BDD8] dark:hover:border-[#4C3F78] dark:hover:bg-[#231E34]'
                        }`}
                      >
                        {accountType === 'researcher' && (
                          <span className="absolute top-2.5 left-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#6D28D9] text-white dark:bg-[#8B5CF6]">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                            accountType === 'researcher'
                              ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                              : 'bg-[#F0EBF9] text-[#6D28D9] dark:bg-[#2A2340] dark:text-[#C4B5FD]'
                          }`}
                        >
                          <BookOpenCheck className="h-4.5 w-4.5" />
                        </span>
                        <span>
                          <span className="block text-[13px] font-bold">پژوهشگر / استاد</span>
                          <span className="mt-0.5 block text-[11px] leading-snug opacity-80">
                            مقالات Q1، داوری و گرنت
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>

                  <Field label="نام و نام خانوادگی" htmlFor="auth-name" error={fieldErrors.name}>
                    <div className="relative">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          clearError('name');
                        }}
                        placeholder="مثلاً علیرضا رضایی"
                        className={`${inputClass(fieldErrors.name)} pr-10`}
                      />
                    </div>
                  </Field>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label="کد ملی / شناسه هویتی"
                      htmlFor="auth-national-id"
                      error={fieldErrors.nationalId}
                    >
                      <div className="relative">
                        <CreditCard
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-national-id"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={nationalId}
                          onChange={(e) => {
                            setNationalId(e.target.value);
                            clearError('nationalId');
                          }}
                          placeholder="0012345678"
                          className={`${inputClass(fieldErrors.nationalId)} pl-10 pr-3.5 text-left font-mono tabular-nums`}
                        />
                      </div>
                    </Field>

                    <Field label="شماره تماس همراه" htmlFor="auth-phone" error={fieldErrors.phone}>
                      <div className="relative">
                        <Phone
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-phone"
                          type="tel"
                          dir="ltr"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            clearError('phone');
                          }}
                          placeholder="09123456789"
                          className={`${inputClass(fieldErrors.phone)} pl-10 pr-3.5 text-left font-mono tabular-nums`}
                        />
                      </div>
                    </Field>
                  </div>

                  <p className="rounded-xl bg-[#F6F3FC] px-3 py-2 text-[11.5px] leading-[1.6] text-[#6E6685] dark:bg-[#1D192B] dark:text-[#968EAE]">
                    کد ملی تنها برای احراز هویت ثبت و به‌صورت هش رمزنگاری‌شده روی سرور نگهداری می‌شود؛ در رابط کاربری صرفاً نسخه پوشیده‌شده آن نمایش داده می‌شود.
                  </p>
                </>
              )}

              {/* REGISTER STEP 2: Full Academic Profile */}
              {mode === 'register' && !isAdminSetup && regStep === 2 && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label={accountType === 'student' ? 'مقطع تحصیلی' : 'مرتبه / سطح علمی'}
                      htmlFor="auth-level"
                      error={fieldErrors.academicLevel}
                    >
                      <select
                        id="auth-level"
                        value={academicLevel}
                        onChange={(e) => {
                          setAcademicLevel(e.target.value);
                          clearError('academicLevel');
                        }}
                        className={inputClass(fieldErrors.academicLevel)}
                      >
                        {levelOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field
                      label={accountType === 'student' ? 'وضعیت تحصیلی' : 'وضعیت همکاری / شغلی'}
                      htmlFor="auth-status"
                      error={fieldErrors.educationStatus}
                    >
                      <select
                        id="auth-status"
                        value={educationStatus}
                        onChange={(e) => {
                          setEducationStatus(e.target.value);
                          clearError('educationStatus');
                        }}
                        className={inputClass(fieldErrors.educationStatus)}
                      >
                        {statusOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field
                    label="دانشگاه یا مؤسسه آموزشی / پژوهشی"
                    htmlFor="auth-university"
                    error={fieldErrors.university}
                  >
                    <div className="relative">
                      <Building2
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                      />
                      <input
                        id="auth-university"
                        type="text"
                        list="universities-datalist"
                        value={university}
                        onChange={(e) => {
                          setUniversity(e.target.value);
                          clearError('university');
                        }}
                        placeholder="نام دانشگاه یا پژوهشگاه را انتخاب یا تایپ کنید"
                        className={`${inputClass(fieldErrors.university)} pr-10`}
                      />
                    </div>
                    <datalist id="universities-datalist">
                      {IRAN_AND_GLOBAL_UNIVERSITIES.map((uni) => (
                        <option key={uni} value={uni} />
                      ))}
                    </datalist>
                  </Field>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="رشته تحصیلی" htmlFor="auth-major" error={fieldErrors.major}>
                      <div className="relative">
                        <BookOpen
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-major"
                          type="text"
                          value={major}
                          onChange={(e) => {
                            setMajor(e.target.value);
                            clearError('major');
                          }}
                          placeholder="مثلاً مهندسی کامپیوتر"
                          className={`${inputClass(fieldErrors.major)} pr-10`}
                        />
                      </div>
                    </Field>

                    <Field
                      label="گرایش / تخصص"
                      htmlFor="auth-specialization"
                      error={fieldErrors.specialization}
                    >
                      <input
                        id="auth-specialization"
                        type="text"
                        value={specialization}
                        onChange={(e) => {
                          setSpecialization(e.target.value);
                          clearError('specialization');
                        }}
                        placeholder="مثلاً هوش مصنوعی و NLP"
                        className={inputClass(fieldErrors.specialization)}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label={
                        educationStatus === 'فارغ‌التحصیل'
                          ? 'سال فارغ‌التحصیلی'
                          : 'سال ورود / شروع فعالیت'
                      }
                      htmlFor="auth-entry-year"
                      error={fieldErrors.entryYear}
                    >
                      <div className="relative">
                        <Calendar
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-entry-year"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={entryYear}
                          onChange={(e) => {
                            setEntryYear(e.target.value);
                            clearError('entryYear');
                          }}
                          placeholder="1402"
                          className={`${inputClass(fieldErrors.entryYear)} pl-10 pr-3.5 text-left font-mono tabular-nums`}
                        />
                      </div>
                    </Field>

                    <Field
                      label={
                        accountType === 'student'
                          ? 'شماره دانشجویی (اختیاری)'
                          : 'ORCID / کد پژوهشی (اختیاری)'
                      }
                      htmlFor="auth-code"
                      error={fieldErrors.academicCode}
                    >
                      <div className="relative">
                        <Hash
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-code"
                          type="text"
                          dir="ltr"
                          value={academicCode}
                          onChange={(e) => {
                            setAcademicCode(e.target.value);
                            clearError('academicCode');
                          }}
                          placeholder={
                            accountType === 'student' ? '402123456' : '0000-0002-1825-0097'
                          }
                          className={`${inputClass(fieldErrors.academicCode)} pl-10 pr-3.5 text-left font-mono tabular-nums`}
                        />
                      </div>
                    </Field>
                  </div>
                </>
              )}

              {/* LOGIN, ADMIN SETUP, OR REGISTER STEP 3 */}
              {(mode === 'login' || isAdminSetup || regStep === 3) && (
                <>
                  <Field
                    label={isAdminSetup ? 'نام کاربری مدیر' : 'نام کاربری یا ایمیل'}
                    htmlFor="auth-email"
                    error={fieldErrors.email}
                  >
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                      />
                      <input
                        id="auth-email"
                        name="identifier"
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearError('email');
                        }}
                        placeholder={isAdminSetup ? 'admin' : 'name@university.edu'}
                        className={`${inputClass(fieldErrors.email)} pl-10 pr-3.5 text-left`}
                      />
                    </div>
                  </Field>

                  <div
                    className={
                      mode === 'register' && !isAdminSetup
                        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                        : 'space-y-3.5'
                    }
                  >
                    <Field label="رمز عبور" htmlFor="auth-password" error={fieldErrors.password}>
                      <div className="relative">
                        <Lock
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                        />
                        <input
                          id="auth-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearError('password');
                          }}
                          placeholder="••••••••"
                          className={`${inputClass(fieldErrors.password)} pl-10 pr-10 text-left`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                          className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#746D8A] transition-colors hover:bg-[#F3EFFB] hover:text-[#4C1D95] dark:text-[#9890B0] dark:hover:bg-[#262039] dark:hover:text-[#DDD6FE]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>

                    {mode === 'register' && (
                      <Field
                        label="تکرار رمز عبور"
                        htmlFor="auth-confirm-password"
                        error={fieldErrors.confirmPassword}
                      >
                        <div className="relative">
                          <Lock
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8B82A4] dark:text-[#787091]"
                          />
                          <input
                            id="auth-confirm-password"
                            name="confirmPassword"
                            type={showConfirmPassword ? 'text' : 'password'}
                            dir="ltr"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => {
                              setConfirmPassword(e.target.value);
                              clearError('confirmPassword');
                            }}
                            placeholder="••••••••"
                            className={`${inputClass(fieldErrors.confirmPassword)} pl-10 pr-10 text-left`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            aria-label={
                              showConfirmPassword
                                ? 'مخفی کردن تکرار رمز عبور'
                                : 'نمایش تکرار رمز عبور'
                            }
                            className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#746D8A] transition-colors hover:bg-[#F3EFFB] hover:text-[#4C1D95] dark:text-[#9890B0] dark:hover:bg-[#262039] dark:hover:text-[#DDD6FE]"
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </Field>
                    )}
                  </div>

                  {mode === 'register' && password.length > 0 && (
                    <div className="flex items-center gap-3">
                      <div className="grid flex-1 grid-cols-3 gap-1.5" aria-hidden="true">
                        {[1, 2, 3].map((step) => {
                          const active = strength.score >= step;
                          const barColor =
                            strength.level === 'strong'
                              ? 'bg-emerald-600 dark:bg-emerald-500'
                              : strength.level === 'fair'
                                ? 'bg-amber-500 dark:bg-amber-400'
                                : 'bg-rose-500 dark:bg-rose-400';
                          return (
                            <div
                              key={step}
                              className={`h-1 rounded-full transition-colors ${
                                active ? barColor : 'bg-[#E6E0F2] dark:bg-[#2A243C]'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <span className="text-[11px] font-medium text-[#5E5773] whitespace-nowrap dark:text-[#ABA4BE]">
                        قدرت رمز: {strength.label}
                      </span>
                    </div>
                  )}

                  {/* CAPTCHA, "I am not a robot", and Legal Acceptance */}
                  {mode === 'register' && !isAdminSetup && (
                    <div className="space-y-3 rounded-2xl border border-[#E4DDF1] bg-[#F7F4FC] p-3.5 dark:border-[#2C2640] dark:bg-[#171422]">
                      {/* I am not a robot */}
                      <div>
                        <label
                          htmlFor="auth-not-robot"
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DCD6EA] bg-white px-3 py-2.5 transition-colors hover:border-[#C4B5FD] dark:border-[#312B46] dark:bg-[#1E1A2D]"
                        >
                          <span className="flex items-center gap-2.5">
                            <input
                              id="auth-not-robot"
                              type="checkbox"
                              checked={notRobot}
                              onChange={(e) => {
                                setNotRobot(e.target.checked);
                                clearError('notRobot');
                              }}
                              className="h-4.5 w-4.5 rounded border-[#C4B5FD] accent-[#6D28D9]"
                            />
                            <span className="text-[13px] font-semibold text-[#1D192B] dark:text-[#F4F2FA]">
                              من ربات نیستم
                            </span>
                          </span>
                          <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
                        </label>
                        {fieldErrors.notRobot && (
                          <p className="mt-1 flex items-center gap-1 text-[11.5px] text-rose-700 dark:text-rose-300">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.notRobot}</span>
                          </p>
                        )}
                      </div>

                      {/* Server-verified single-use SVG CAPTCHA */}
                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor="auth-captcha"
                            className="text-[12px] font-medium text-[#2E2940] dark:text-[#DFDBF0]"
                          >
                            کد امنیتی (کپچا)
                          </label>
                          <button
                            type="button"
                            onClick={() => void loadCaptcha()}
                            disabled={captchaLoading}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#6D28D9] hover:text-[#4C1D95] disabled:opacity-50 dark:text-[#C4B5FD]"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${captchaLoading ? 'animate-spin' : ''}`}
                            />
                            <span>تغییر کد</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                          <div className="flex h-[44px] w-[166px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DCD6EA] bg-[#F4F0FC]">
                            {captchaImgSrc ? (
                              <img
                                src={captchaImgSrc}
                                alt="تصویر کد امنیتی کپچا"
                                className="h-full w-full object-contain select-none"
                              />
                            ) : (
                              <Loader2 className="h-4 w-4 animate-spin text-[#6D28D9]" />
                            )}
                          </div>
                          <input
                            id="auth-captcha"
                            type="text"
                            dir="ltr"
                            autoComplete="off"
                            spellCheck={false}
                            value={captchaAnswer}
                            onChange={(e) => {
                              setCaptchaAnswer(e.target.value.toUpperCase());
                              clearError('captchaAnswer');
                            }}
                            placeholder="کد تصویر را وارد کنید"
                            className={`${inputClass(fieldErrors.captchaAnswer)} text-center font-mono tracking-[0.2em] uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case`}
                          />
                        </div>
                        {fieldErrors.captchaAnswer && (
                          <p className="mt-1 flex items-center gap-1 text-[11.5px] text-rose-700 dark:text-rose-300">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.captchaAnswer}</span>
                          </p>
                        )}
                      </div>

                      {/* Legal Acceptance checkbox with 3 separate pages */}
                      <div>
                        <label
                          htmlFor="auth-legal"
                          className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-[1.7] text-[#453F5A] dark:text-[#CEC8E1]"
                        >
                          <input
                            id="auth-legal"
                            type="checkbox"
                            checked={acceptedLegal}
                            onChange={(e) => {
                              setAcceptedLegal(e.target.checked);
                              clearError('acceptedLegal');
                            }}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-[#C4B5FD] accent-[#6D28D9]"
                          />
                          <span>
                            با{' '}
                            <a
                              href="/privacy"
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-[#6D28D9] underline underline-offset-2 hover:text-[#4C1D95] dark:text-[#C4B5FD]"
                            >
                              حریم خصوصی
                            </a>
                            ،{' '}
                            <a
                              href="/rules"
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-[#6D28D9] underline underline-offset-2 hover:text-[#4C1D95] dark:text-[#C4B5FD]"
                            >
                              قوانین و ضوابط
                            </a>{' '}
                            و{' '}
                            <a
                              href="/terms"
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-[#6D28D9] underline underline-offset-2 hover:text-[#4C1D95] dark:text-[#C4B5FD]"
                            >
                              شرایط استفاده
                            </a>{' '}
                            {BRAND_NAME_FA} (شامل ضوابط پردازش درخواست‌ها از طریق API و حفاظت از داده‌های پژوهشی) موافقم.
                          </span>
                        </label>
                        {fieldErrors.acceptedLegal && (
                          <p className="mt-1 flex items-center gap-1 text-[11.5px] text-rose-700 dark:text-rose-300">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.acceptedLegal}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Navigation & Submit Buttons */}
              <div className="flex items-center gap-2.5 pt-1">
                {mode === 'register' && !isAdminSetup && regStep > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerError('');
                      setRegStep((prev) => (prev === 3 ? 2 : 1));
                    }}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DAD4E8] bg-white px-4 text-[13px] font-semibold text-[#3C3552] transition-colors hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#191625] dark:text-[#DFDBF0]"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>مرحله قبل</span>
                  </button>
                )}

                {mode === 'register' && !isAdminSetup && regStep < 3 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="group/cta relative flex h-11.5 flex-1 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#5B21B6] px-5 text-[13.5px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(109,40,217,0.55)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_16px_32px_-10px_rgba(109,40,217,0.65)] active:translate-y-0 active:scale-[0.985]"
                  >
                    <span
                      aria-hidden="true"
                      className="login-cta-sheen pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    />
                    <span className="relative z-10">
                      ادامه به مرحله {regStep === 1 ? 'اطلاعات تحصیلی' : 'حساب و تأیید'}
                    </span>
                    <ArrowLeft className="relative z-10 h-4 w-4 transition-transform group-hover/cta:-translate-x-1" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group/cta relative flex h-11.5 flex-1 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#5B21B6] px-5 text-[14px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(109,40,217,0.55)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_16px_32px_-10px_rgba(109,40,217,0.65)] active:translate-y-0 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED]"
                  >
                    <span
                      aria-hidden="true"
                      className="login-cta-sheen pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    />
                    {submitting ? (
                      <>
                        <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
                        <span className="relative z-10">
                          {mode === 'login'
                            ? 'در حال بررسی...'
                            : isAdminSetup
                              ? 'در حال ذخیره مدیر...'
                              : 'در حال ثبت‌نام...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="relative z-10">
                          {mode === 'login'
                            ? 'ورود به فضای کاری'
                            : isAdminSetup
                              ? 'ثبت حساب مدیر و ورود'
                              : 'تکمیل ثبت‌نام و ورود'}
                        </span>
                        <ArrowLeft className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover/cta:-translate-x-1" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {isAdminSetup && (
                <p className="pt-1 text-center text-[11.5px] leading-[1.6] text-[#7A7390] dark:text-[#9089A8]">
                  پس از ثبت، امکان ساخت دوباره حساب مدیر قفل می‌شود. برای تنظیم از طریق سرور می‌توانید{' '}
                  <span dir="ltr" className="font-mono text-[#5B21B6] dark:text-[#C4B5FD]">
                    ADMIN_USERNAME
                  </span>{' '}
                  و{' '}
                  <span dir="ltr" className="font-mono text-[#5B21B6] dark:text-[#C4B5FD]">
                    ADMIN_PASSWORD
                  </span>{' '}
                  را در Secrets قرار دهید.
                </p>
              )}
            </form>
          </div>
          </div>

          {mode === 'login' && (allowRegistration || adminSetupRequired) && (
            <p className="login-rise-4 mt-4 text-center text-[12.5px] text-[#6B6482] dark:text-[#9D95B5]">
              هنوز حساب کاربری ندارید؟{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-bold text-[#6D28D9] underline-offset-4 transition-colors hover:text-[#4C1D95] hover:underline dark:text-[#C4B5FD] dark:hover:text-[#EDE9FE]"
              >
                {adminSetupRequired ? 'تنظیم حساب مدیر' : 'همین حالا ثبت‌نام کنید'}
              </button>
            </p>
          )}
        </div>

        {/* Quiet footer line with 3 separate legal links */}
        <footer className="login-rise-5 relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0F2] pt-3.5 text-[11.5px] text-[#766E8E] dark:border-[#221D32] dark:text-[#8E87A5]">
          <span className="whitespace-nowrap">{BRAND_LOCKUP} · {BRAND_TAGLINE}</span>
          <nav aria-label="اسناد حقوقی" className="flex flex-wrap items-center gap-3.5">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('privacy');
              }}
              className="whitespace-nowrap underline-offset-4 transition-colors hover:text-[#6D28D9] hover:underline dark:hover:text-[#C4B5FD]"
            >
              حریم خصوصی
            </a>
            <a
              href="/rules"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('rules');
              }}
              className="whitespace-nowrap underline-offset-4 transition-colors hover:text-[#6D28D9] hover:underline dark:hover:text-[#C4B5FD]"
            >
              قوانین و ضوابط
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('terms');
              }}
              className="whitespace-nowrap underline-offset-4 transition-colors hover:text-[#6D28D9] hover:underline dark:hover:text-[#C4B5FD]"
            >
              شرایط استفاده
            </a>
          </nav>
        </footer>
      </section>

      {/* Left RTL Editorial Showcase Column */}
      <aside
        aria-label={`معرفی ${PLATFORM_NAME_FA}`}
        className="order-1 w-full lg:order-2 lg:h-full lg:min-h-0 lg:flex-1 lg:p-3.5"
      >
        <div
          ref={showcaseRef}
          onPointerMove={handleShowcasePointerMove}
          onPointerLeave={handleShowcasePointerLeave}
          className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-[#2B1654] via-[#1C0F3B] to-[#0B051A] sm:h-60 lg:h-full lg:rounded-[28px] lg:shadow-[0_28px_70px_-30px_rgba(28,15,59,0.55)] lg:ring-1 lg:ring-white/10"
        >
          <div className="login-parallax-wrap absolute -inset-4">
            {!imageFailed ? (
              <img
                src={EDITORIAL_VISUAL_URL}
                alt="برگ‌های کاغذ پژوهش و شاخه زیتون روی میز بنفش تیره"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="login-ken-burns h-full w-full object-cover object-center"
              />
            ) : (
              <div
                aria-hidden="true"
                className="h-full w-full bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.45),_transparent_60%),linear-gradient(150deg,#25114A_0%,#0B051A_100%)]"
              />
            )}
          </div>

          <div aria-hidden="true" className="login-spotlight pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0620]/96 via-[#1B0E3B]/58 to-[#0E0722]/45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(167,139,250,0.2),transparent_55%)]"
          />

          {/* Mobile Showcase Overlay */}
          <div className="login-rise-2 absolute inset-0 flex flex-col justify-between p-5 pb-10 text-[#FAF8FF] lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BrandAvatar size="sm" className="ring-1 ring-white/25" />
                <span className="text-[14px] font-bold tracking-tight text-white/95">
                  {BRAND_LOCKUP}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'light' ? 'فعال‌سازی حالت تاریک' : 'فعال‌سازی حالت روشن'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/12 text-white backdrop-blur-md transition-all duration-150 hover:bg-white/22 active:scale-95"
              >
                <span key={theme} className="login-icon-pop inline-flex">
                  {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </span>
              </button>
            </div>
            <div>
              <p className="text-[17px] font-bold leading-snug text-white">
                پنل مجزای دانشجو و پژوهشگر / استاد
              </p>
              <p className="mt-1 text-[12px] text-[#DED7F2]/90">
                نگارش، ویراستاری و داوری مقالات علمی مطابق استاندارد مجلات معتبر
              </p>
            </div>
          </div>

          {/* Desktop Showcase Overlay */}
          <div className="pointer-events-none absolute inset-0 hidden flex-col justify-between p-8 text-[#FAF8FF] lg:flex xl:p-11">
            {/* Top Editorial Brand Lockup */}
            <div className="login-rise-1 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 rounded-2xl border border-white/14 bg-white/[0.08] px-3.5 py-2 backdrop-blur-md">
                <BrandAvatar size="sm" className="ring-1 ring-white/25" />
                <div>
                  <span className="block text-[13.5px] font-bold leading-tight text-white">
                    {BRAND_LOCKUP}
                  </span>
                  <span className="block text-[11px] text-[#DDD6FE]/85">
                    {PLATFORM_NAME} · {BRAND_TAGLINE}
                  </span>
                </div>
              </div>
              <span className="text-[12px] font-medium tracking-wide text-[#DDD6FE]/80">
                {PLATFORM_NAME_FA}
              </span>
            </div>

            {/* Bottom Hero Content */}
            <div className="flex flex-col justify-end">
              <h2 className="login-rise-2 max-w-2xl text-[clamp(1.6rem,2.35vw,2.25rem)] font-bold leading-[1.42] tracking-tight text-white [text-wrap:balance]">
                همراه حرفه‌ای نگارش، ویراستاری و داوری علمی از ایده تا پذیرش نهایی.
              </h2>
              <p className="login-rise-3 mt-3 max-w-xl text-[14px] leading-[1.7] text-[#E4DDF8]/90">
                تجربه‌ای یکپارچه برای دانشجویان، پژوهشگران و اعضای هیئت علمی با قالب‌های استاندارد مجلات، ابزارهای ارزیابی دقیق و مدیریت شفاف مصرف.
              </p>

              <div
                className="login-divider my-6 h-px w-full bg-gradient-to-l from-white/30 via-white/15 to-transparent"
                aria-hidden="true"
              />

              {/* Three Translucent Feature Cards */}
              <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-3">
                <div className="login-rise-4 rounded-2xl border border-white/14 bg-white/[0.07] p-4 backdrop-blur-md">
                  <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-[#EDE9FE]">
                    <GraduationCap className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="text-[13.5px] font-bold text-white">میز کار دانشجو</h3>
                  <p className="mt-1 text-[12px] leading-[1.6] text-[#DFD7F5]/88">
                    ساختاردهی پایان‌نامه، پروپوزال و سمینار با راهنمای گام‌به‌گام و قالب استاندارد.
                  </p>
                </div>

                <div className="login-rise-5 rounded-2xl border border-white/14 bg-white/[0.07] p-4 backdrop-blur-md">
                  <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-[#EDE9FE]">
                    <BookOpenCheck className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="text-[13.5px] font-bold text-white">پنل پژوهشگر و استاد</h3>
                  <p className="mt-1 text-[12px] leading-[1.6] text-[#DFD7F5]/88">
                    نگارش مقالات <span dir="ltr" className="inline-block">Q1</span>، داوری تخصصی و اعتبارسنجی منابع علمی و شناسه‌های <span dir="ltr" className="inline-block">DOI</span>.
                  </p>
                </div>

                <div className="login-rise-6 rounded-2xl border border-white/14 bg-white/[0.07] p-4 backdrop-blur-md">
                  <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-[#EDE9FE]">
                    <Cpu className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="text-[13.5px] font-bold text-white">زیرساخت امن و هوشمند</h3>
                  <p className="mt-1 text-[12px] leading-[1.6] text-[#DFD7F5]/88">
                    دسترسی به مدل‌های تخصصی همراه با کنترل سهمیه روزانه و نگهداری امن داده‌ها.
                  </p>
                </div>
              </div>

              {/* Clean unboxed capability strip */}
              <p className="login-rise-6 mt-5 text-[12px] font-medium text-[#D6CCF2]/82">
                قالب مجلات Q1 و داخلی · ابزارهای ارزیابی علمی · کتابخانه‌های تخصصی · خروجی استاندارد PDF
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-[12.5px] font-medium text-[#2E2940] dark:text-[#DFDBF0]"
      >
        {label}
      </label>
      {children}
      {error && (
        <p className="mt-1 flex items-center gap-1 text-[11.5px] text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
