import type { AccountType } from '../types';

export type PasswordStrengthLevel = 'weak' | 'fair' | 'strong';

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3;
  level: PasswordStrengthLevel;
  label: string;
}

export interface RegisterProfileInput {
  accountType: AccountType;
  name: string;
  nationalId: string;
  phone: string;
  academicLevel: string;
  university: string;
  major: string;
  specialization: string;
  educationStatus: string;
  entryYear: string;
  academicCode: string;
  identifier: string;
  password: string;
  confirmPassword: string;
  notRobot: boolean;
  captchaAnswer: string;
  acceptedLegal: boolean;
}

export interface AuthFormErrors {
  name?: string;
  nationalId?: string;
  phone?: string;
  academicLevel?: string;
  university?: string;
  major?: string;
  specialization?: string;
  educationStatus?: string;
  entryYear?: string;
  academicCode?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  notRobot?: string;
  captchaAnswer?: string;
  acceptedLegal?: string;
}

export const STUDENT_LEVEL_OPTIONS = [
  'کاردانی',
  'کارشناسی',
  'کارشناسی ارشد',
  'دکتری تخصصی (PhD)',
  'دستیار / رزیدنت پزشکی',
  'پست‌دکتری (Postdoc)',
] as const;

export const RESEARCHER_LEVEL_OPTIONS = [
  'پژوهشگر مستقل',
  'پژوهشگر مرکز تحقیقاتی',
  'مربی',
  'استادیار',
  'دانشیار',
  'استاد تمام',
  'پژوهشگر پسادکتری',
] as const;

export const STUDENT_STATUS_OPTIONS = [
  'در حال تحصیل',
  'در مرحله پایان‌نامه / رساله',
  'فارغ‌التحصیل',
  'مرخصی تحصیلی',
] as const;

export const RESEARCHER_STATUS_OPTIONS = [
  'عضو هیئت علمی (رسمی / پیمانی)',
  'پژوهشگر تمام‌وقت',
  'پژوهشگر همکار / پاره‌وقت',
  'استاد مدعو / بازنشسته',
] as const;

export const IRAN_AND_GLOBAL_UNIVERSITIES = [
  'دانشگاه تهران',
  'دانشگاه صنعتی شریف',
  'دانشگاه صنعتی امیرکبیر',
  'دانشگاه علوم پزشکی تهران',
  'دانشگاه تربیت مدرس',
  'دانشگاه شهید بهشتی',
  'دانشگاه علوم پزشکی شهید بهشتی',
  'دانشگاه علم و صنعت ایران',
  'دانشگاه فردوسی مشهد',
  'دانشگاه صنعتی اصفهان',
  'دانشگاه اصفهان',
  'دانشگاه شیراز',
  'دانشگاه علوم پزشکی شیراز',
  'دانشگاه تبریز',
  'دانشگاه علوم پزشکی تبریز',
  'دانشگاه خواجه نصیرالدین طوسی',
  'دانشگاه علامه طباطبائی',
  'دانشگاه آزاد اسلامی (واحد علوم و تحقیقات)',
  'دانشگاه پیام نور',
  'پژوهشگاه دانش‌های بنیادی (IPM)',
  'پژوهشگاه مواد و انرژی',
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;
const PHONE_PATTERN = /^(?:\+?\d{10,15}|09\d{9})$/;
const ID_PATTERN = /^[A-Za-z0-9-]{6,20}$/;

export function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeEmail(email: string): string {
  return normalizeIdentifier(email);
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_PATTERN.test(normalized);
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username.trim());
}

export function isValidIdentifier(value: string): boolean {
  return isValidEmail(value) || isValidUsername(value);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function isValidIranianNationalId(code: string): boolean {
  const clean = toEnglishDigits(code).replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(clean)) return false;
  if (/^(\d)\1{9}$/.test(clean)) return false;
  const check = Number(clean[9]);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(clean[i]) * (10 - i);
  }
  const rem = sum % 11;
  return (rem < 2 && check === rem) || (rem >= 2 && check === 11 - rem);
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, level: 'weak', label: '' };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9\s]/.test(password)) points += 1;

  if (password.length < 8 || points <= 1) {
    return { score: 1, level: 'weak', label: 'ضعیف' };
  }
  if (points <= 3) {
    return { score: 2, level: 'fair', label: 'متوسط' };
  }
  return { score: 3, level: 'strong', label: 'قوی' };
}

export function validateLoginForm(identifier: string, password: string): AuthFormErrors {
  const errors: AuthFormErrors = {};
  if (!normalizeIdentifier(identifier)) {
    errors.email = 'لطفاً نام کاربری یا ایمیل خود را وارد کنید.';
  } else if (!isValidIdentifier(identifier)) {
    errors.email = 'فرمت نام کاربری یا ایمیل واردشده معتبر نیست.';
  }
  if (!password) {
    errors.password = 'لطفاً رمز عبور را وارد کنید.';
  }
  return errors;
}

export function validateAdminSetupForm(
  identifier: string,
  password: string,
  confirmPassword: string,
): AuthFormErrors {
  const errors: AuthFormErrors = {};
  if (!normalizeIdentifier(identifier)) {
    errors.email = 'لطفاً نام کاربری مدیر را وارد کنید.';
  } else if (!isValidIdentifier(identifier)) {
    errors.email = 'نام کاربری مدیر فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.';
  }
  if (!password) {
    errors.password = 'لطفاً رمز عبور مدیر را وارد کنید.';
  } else if (password.length < 4) {
    errors.password = 'رمز عبور مدیر باید حداقل ۴ نویسه باشد.';
  } else if (password.length > 128) {
    errors.password = 'رمز عبور نباید بیش از ۱۲۸ نویسه باشد.';
  }
  if (!confirmPassword) {
    errors.confirmPassword = 'لطفاً تکرار رمز عبور را وارد کنید.';
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'رمز عبور و تکرار آن یکسان نیستند.';
  }
  return errors;
}

export function validateRegisterIdentityStep(input: Pick<RegisterProfileInput, 'name' | 'nationalId' | 'phone'>): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    errors.name = 'لطفاً نام و نام خانوادگی را وارد کنید.';
  } else if (trimmedName.length < 2) {
    errors.name = 'نام باید حداقل ۲ نویسه باشد.';
  } else if (trimmedName.length > 80) {
    errors.name = 'نام نباید بیش از ۸۰ نویسه باشد.';
  }

  const cleanId = toEnglishDigits(input.nationalId).trim();
  if (!cleanId) {
    errors.nationalId = 'وارد کردن کد ملی یا شناسه هویتی الزامی است.';
  } else if (/^\d{10}$/.test(cleanId)) {
    if (!isValidIranianNationalId(cleanId)) {
      errors.nationalId = 'کد ملی واردشده نامعتبر است.';
    }
  } else if (!ID_PATTERN.test(cleanId)) {
    errors.nationalId = 'کد ملی (۱۰ رقم) یا شناسه پاسپورت/پژوهشی معتبر وارد کنید.';
  }

  const cleanPhone = toEnglishDigits(input.phone).replace(/[\s-]/g, '');
  if (!cleanPhone) {
    errors.phone = 'شماره تماس همراه الزامی است.';
  } else if (!PHONE_PATTERN.test(cleanPhone)) {
    errors.phone = 'شماره موبایل معتبر وارد کنید (مثلاً 09123456789).';
  }

  return errors;
}

export function validateRegisterAcademicStep(
  input: Pick<
    RegisterProfileInput,
    'academicLevel' | 'university' | 'major' | 'specialization' | 'educationStatus' | 'entryYear' | 'academicCode'
  >,
): AuthFormErrors {
  const errors: AuthFormErrors = {};
  if (!input.academicLevel.trim()) {
    errors.academicLevel = 'انتخاب مقطع یا سطح علمی الزامی است.';
  }
  if (!input.university.trim() || input.university.trim().length < 2) {
    errors.university = 'نام دانشگاه یا مؤسسه آموزشی/پژوهشی را وارد یا انتخاب کنید.';
  }
  if (!input.major.trim() || input.major.trim().length < 2) {
    errors.major = 'رشته تحصیلی یا حوزه اصلی فعالیت را وارد کنید.';
  }
  if (!input.specialization.trim() || input.specialization.trim().length < 2) {
    errors.specialization = 'گرایش یا تخصص پژوهشی را وارد کنید.';
  }
  if (!input.educationStatus.trim()) {
    errors.educationStatus = 'وضعیت تحصیلی یا شغلی را انتخاب کنید.';
  }
  const cleanYear = toEnglishDigits(input.entryYear).trim();
  if (!cleanYear) {
    errors.entryYear = 'سال ورود یا فارغ‌التحصیلی را وارد کنید.';
  } else if (!/^(?:13[5-9]\d|14[0-1]\d|19[7-9]\d|20[0-3]\d)$/.test(cleanYear)) {
    errors.entryYear = 'یک سال معتبر (شمسی مثل ۱۴۰۲ یا میلادی مثل 2024) وارد کنید.';
  }
  if (input.academicCode.trim().length > 40) {
    errors.academicCode = 'کد دانشجویی یا ORCID نباید بیش از ۴۰ نویسه باشد.';
  }
  return errors;
}

export function validateRegisterForm(
  name: string,
  identifier: string,
  password: string,
  confirmPassword: string,
): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const trimmedName = name.trim();
  if (!trimmedName) {
    errors.name = 'لطفاً نام و نام خانوادگی را وارد کنید.';
  } else if (trimmedName.length < 2) {
    errors.name = 'نام باید حداقل ۲ نویسه باشد.';
  } else if (trimmedName.length > 80) {
    errors.name = 'نام نباید بیش از ۸۰ نویسه باشد.';
  }

  if (!normalizeIdentifier(identifier)) {
    errors.email = 'لطفاً نام کاربری یا ایمیل خود را وارد کنید.';
  } else if (!isValidIdentifier(identifier)) {
    errors.email = 'نام کاربری یا ایمیل واردشده معتبر نیست.';
  }

  if (!password) {
    errors.password = 'لطفاً یک رمز عبور انتخاب کنید.';
  } else if (password.length < 8) {
    errors.password = 'رمز عبور باید حداقل ۸ نویسه باشد.';
  } else if (password.length > 128) {
    errors.password = 'رمز عبور نباید بیش از ۱۲۸ نویسه باشد.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'لطفاً تکرار رمز عبور را وارد کنید.';
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'رمز عبور و تکرار آن یکسان نیستند.';
  }

  return errors;
}

export function validateFullRegisterForm(input: RegisterProfileInput): AuthFormErrors {
  const errors: AuthFormErrors = {
    ...validateRegisterIdentityStep(input),
    ...validateRegisterAcademicStep(input),
    ...validateRegisterForm(input.name, input.identifier, input.password, input.confirmPassword),
  };

  if (!input.notRobot) {
    errors.notRobot = 'تأیید گزینه «من ربات نیستم» الزامی است.';
  }
  if (!input.captchaAnswer.trim()) {
    errors.captchaAnswer = 'کد امنیتی داخل تصویر را وارد کنید.';
  }
  if (!input.acceptedLegal) {
    errors.acceptedLegal = 'پذیرش حریم خصوصی، قوانین و ضوابط و شرایط استفاده الزامی است.';
  }
  return errors;
}
