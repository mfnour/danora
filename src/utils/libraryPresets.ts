import type { ChatSession, Library, LibraryAccent, LibraryKind } from '../types';

export interface LibraryKindMeta {
  id: LibraryKind;
  label: string;
  shortLabel: string;
  desc: string;
  defaultAccent: LibraryAccent;
}

export interface LibraryAccentMeta {
  id: LibraryAccent;
  label: string;
  swatchClass: string;
  stripeClass: string;
  iconBgClass: string;
  iconTextClass: string;
  badgeClass: string;
  ringClass: string;
}

export interface LibraryTemplate {
  id: string;
  name: string;
  description: string;
  kind: LibraryKind;
  colorAccent: LibraryAccent;
  tags: string[];
  categories: string[];
}

export type LibrarySortBy = 'recent' | 'chats' | 'categories' | 'title';

export const LIBRARY_KINDS: LibraryKindMeta[] = [
  { id: 'paper', label: 'مقاله علمی و ژورنالی', shortLabel: 'مقاله', desc: 'ISI، Scopus و نشریات علمی‌پژوهشی', defaultAccent: 'violet' },
  { id: 'thesis', label: 'پایان‌نامه و رساله', shortLabel: 'پایان‌نامه', desc: 'فصل‌بندی منظم ارشد و دکتری', defaultAccent: 'indigo' },
  { id: 'review', label: 'مرور نظام‌مند و فراتحلیل', shortLabel: 'مروری', desc: 'جست‌وجو، غربالگری PRISMA و سنتز', defaultAccent: 'emerald' },
  { id: 'grant', label: 'پروپوزال و طرح گرنت', shortLabel: 'پروپوزال', desc: 'طرح‌های اجرایی، بودجه و زمان‌بندی', defaultAccent: 'amber' },
  { id: 'teaching', label: 'تالیف کتاب و آموزش', shortLabel: 'کتاب/آموزش', desc: 'فصل کتاب، جزوه و منابع درسی', defaultAccent: 'teal' },
  { id: 'general', label: 'پژوهش عمومی', shortLabel: 'عمومی', desc: 'یادداشت‌ها و پروژه‌های میان‌رشته‌ای', defaultAccent: 'rose' },
];

export const LIBRARY_ACCENTS: LibraryAccentMeta[] = [
  {
    id: 'violet',
    label: 'بنفش آکادمیک',
    swatchClass: 'bg-[#6D28D9]',
    stripeClass: 'bg-gradient-to-l from-[#6D28D9] via-[#8B5CF6] to-[#A78BFA]',
    iconBgClass: 'bg-[#F3EFFE] dark:bg-[#2A2046]',
    iconTextClass: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    badgeClass: 'bg-[#F3EFFE] text-[#4C1D95] dark:bg-[#2B204A] dark:text-[#DDD6FE]',
    ringClass: 'hover:border-[#B79BF8] dark:hover:border-[#6D28D9]',
  },
  {
    id: 'indigo',
    label: 'نیلی دانشگاهی',
    swatchClass: 'bg-indigo-600',
    stripeClass: 'bg-gradient-to-l from-indigo-600 via-indigo-500 to-sky-400',
    iconBgClass: 'bg-indigo-50 dark:bg-indigo-950/50',
    iconTextClass: 'text-indigo-700 dark:text-indigo-300',
    badgeClass: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200',
    ringClass: 'hover:border-indigo-300 dark:hover:border-indigo-700',
  },
  {
    id: 'emerald',
    label: 'زمردی علمی',
    swatchClass: 'bg-emerald-600',
    stripeClass: 'bg-gradient-to-l from-emerald-600 via-emerald-500 to-teal-400',
    iconBgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
    iconTextClass: 'text-emerald-700 dark:text-emerald-300',
    badgeClass: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
    ringClass: 'hover:border-emerald-300 dark:hover:border-emerald-700',
  },
  {
    id: 'amber',
    label: 'کهربایی اجرایی',
    swatchClass: 'bg-amber-500',
    stripeClass: 'bg-gradient-to-l from-amber-500 via-orange-400 to-yellow-400',
    iconBgClass: 'bg-amber-50 dark:bg-amber-950/50',
    iconTextClass: 'text-amber-700 dark:text-amber-300',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
    ringClass: 'hover:border-amber-300 dark:hover:border-amber-700',
  },
  {
    id: 'teal',
    label: 'فیروزه‌ای پژوهشی',
    swatchClass: 'bg-teal-600',
    stripeClass: 'bg-gradient-to-l from-teal-600 via-cyan-500 to-sky-400',
    iconBgClass: 'bg-teal-50 dark:bg-teal-950/50',
    iconTextClass: 'text-teal-700 dark:text-teal-300',
    badgeClass: 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200',
    ringClass: 'hover:border-teal-300 dark:hover:border-teal-700',
  },
  {
    id: 'rose',
    label: 'رز تحریریه',
    swatchClass: 'bg-rose-600',
    stripeClass: 'bg-gradient-to-l from-rose-600 via-pink-500 to-rose-400',
    iconBgClass: 'bg-rose-50 dark:bg-rose-950/50',
    iconTextClass: 'text-rose-700 dark:text-rose-300',
    badgeClass: 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200',
    ringClass: 'hover:border-rose-300 dark:hover:border-rose-700',
  },
];

export const LIBRARY_TEMPLATES: LibraryTemplate[] = [
  {
    id: 'tpl-q1-paper',
    name: 'مقاله Q1 بین‌المللی (IMRaD)',
    description: 'ساختار کامل برای نگارش، ویرایش، پاسخ به داوران و ارسال به مجلات تراز اول.',
    kind: 'paper',
    colorAccent: 'violet',
    tags: ['Q1', 'ISI', 'IMRaD'],
    categories: ['شکاف پژوهش و عنوان', 'مرور ادبیات', 'روش‌شناسی و نتایج', 'بحث و نتیجه‌گیری', 'پاسخ به داوران'],
  },
  {
    id: 'tpl-phd-thesis',
    name: 'رساله دکتری پنج‌فصلی',
    description: 'تقسیم‌بندی استاندارد فصول رساله همراه با بخش پیوست، دفاع و مقاله مستخرج.',
    kind: 'thesis',
    colorAccent: 'indigo',
    tags: ['PhD', 'دفاع', 'پنج‌فصلی'],
    categories: ['فصل ۱: کلیات', 'فصل ۲: ادبیات و پیشینه', 'فصل ۳: روش تحقیق', 'فصل ۴: تحلیل داده', 'فصل ۵: نتیجه‌گیری', 'مقاله مستخرج'],
  },
  {
    id: 'tpl-prisma-review',
    name: 'مرور نظام‌مند PRISMA 2020',
    description: 'گردش کار مرحله‌به‌مرحله جست‌وجو، غربالگری، ارزیابی سوگیری و جدول استخراج.',
    kind: 'review',
    colorAccent: 'emerald',
    tags: ['PRISMA', 'Review', 'Meta'],
    categories: ['پروتکل و کلیدواژه‌ها', 'غربالگری عنوان/چکیده', 'متن کامل و معیار ورود', 'ارزیابی کیفیت', 'سنتز و جداول'],
  },
  {
    id: 'tpl-isc-domestic',
    name: 'مقاله علمی‌پژوهشی داخلی (ISC)',
    description: 'سازمان‌دهی مقالات فارسی منطبق با استاندارد وزارت علوم و چکیده دوزبانه.',
    kind: 'paper',
    colorAccent: 'teal',
    tags: ['ISC', 'وزارت علوم', 'فارسی'],
    categories: ['چکیده فارسی و انگلیسی', 'پیشینه و فرضیات', 'تحلیل و یافته‌ها', 'ویراستاری نهایی'],
  },
  {
    id: 'tpl-consort-trial',
    name: 'کارآزمایی بالینی (CONSORT)',
    description: 'مستندسازی طراحی کارآزمایی، کد اخلاق و IRCT، مداخله، نتایج و ایمنی.',
    kind: 'review',
    colorAccent: 'rose',
    tags: ['CONSORT', 'RCT', 'پزشکی'],
    categories: ['طراحی و کد اخلاق', 'تصادفی‌سازی و کورسازی', 'نتایج و عوارض', 'بازبینی استاندارد'],
  },
  {
    id: 'tpl-grant-proposal',
    name: 'پروپوزال و طرح تحقیقاتی',
    description: 'چارچوب اجرایی برای توجیه علمی، برآورد بودجه، گانت‌چارت و ارائه به کمیته داوری.',
    kind: 'grant',
    colorAccent: 'amber',
    tags: ['پروپوزال', 'گرنت', 'بودجه'],
    categories: ['بیان مسئله و ضرورت', 'اهداف و فرضیه‌ها', 'روش اجرا و گانت', 'برآورد هزینه و منابع'],
  },
];

export function getLibraryKindMeta(kind?: LibraryKind): LibraryKindMeta {
  return LIBRARY_KINDS.find((k) => k.id === kind) || LIBRARY_KINDS[0];
}

export function getLibraryAccentMeta(accent?: LibraryAccent): LibraryAccentMeta {
  return LIBRARY_ACCENTS.find((a) => a.id === accent) || LIBRARY_ACCENTS[0];
}

export function filterAndSortLibraries(
  libraries: Library[],
  chats: ChatSession[],
  options: {
    query: string;
    kindFilter: 'all' | LibraryKind;
    pinnedOnly: boolean;
    sortBy: LibrarySortBy;
  },
): Library[] {
  const q = options.query.trim().toLowerCase();
  const chatCounts = new Map<string, number>();
  for (const c of chats) {
    if (c.libraryId) {
      chatCounts.set(c.libraryId, (chatCounts.get(c.libraryId) || 0) + 1);
    }
  }

  const filtered = libraries.filter((lib) => {
    const kind = lib.kind || 'paper';
    if (options.kindFilter !== 'all' && kind !== options.kindFilter) return false;
    if (options.pinnedOnly && !lib.pinned) return false;
    if (!q) return true;
    return (
      lib.name.toLowerCase().includes(q) ||
      lib.description.toLowerCase().includes(q) ||
      (lib.tags || []).some((t) => t.toLowerCase().includes(q)) ||
      lib.categories.some((c) => c.name.toLowerCase().includes(q))
    );
  });

  return [...filtered].sort((a, b) => {
    // Always float pinned libraries first
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;

    if (options.sortBy === 'chats') {
      return (chatCounts.get(b.id) || 0) - (chatCounts.get(a.id) || 0);
    }
    if (options.sortBy === 'categories') {
      return b.categories.length - a.categories.length;
    }
    if (options.sortBy === 'title') {
      return a.name.localeCompare(b.name, 'fa');
    }
    const ta = new Date(a.updatedAt || a.createdAt).getTime();
    const tb = new Date(b.updatedAt || b.createdAt).getTime();
    return tb - ta;
  });
}

export function computeLibraryStats(libraries: Library[], chats: ChatSession[]) {
  const totalLibraries = libraries.length;
  const totalCategories = libraries.reduce((sum, l) => sum + l.categories.length, 0);
  const pinnedCount = libraries.filter((l) => l.pinned).length;
  const libIds = new Set(libraries.map((l) => l.id));
  const totalChats = chats.filter((c) => c.libraryId && libIds.has(c.libraryId)).length;
  return { totalLibraries, totalCategories, pinnedCount, totalChats };
}
