import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  GraduationCap,
  Sparkles,
  Workflow,
  X,
  Award,
  Briefcase,
  Network,
} from 'lucide-react';
import type { AppView, AuthUser } from '../types';
import { formatPersianNumber } from '../utils/articleLogic';

interface ResearchEnginesViewProps {
  user: AuthUser;
  onStartEngineChat: (engineTitle: string, initialPrompt: string) => void;
  onNavigateView: (view: AppView) => void;
}

interface ResearchEngineDef {
  id: string;
  title: string;
  category: string;
  badge: string;
  color: 'indigo' | 'violet' | 'emerald' | 'blue' | 'amber' | 'rose' | 'cyan';
  icon: typeof Compass;
  summary: string[];
  description: string;
  steps: Array<{ title: string; desc: string }>;
  deliverables: string[];
  defaultPrompt: string;
}

const ALL_ENGINES: Record<string, ResearchEngineDef> = {
  general_research: {
    id: 'general_research',
    title: 'موتور پژوهش و تحقیقات',
    category: 'عمومی و پایه',
    badge: 'پایه‌ای و جامع',
    color: 'indigo',
    icon: Compass,
    summary: [
      'فرموله‌کردن پرسش پژوهشی و فرضیه‌ها',
      'جستجوی ساختاریافته ادبیات موضوع (Literature Review)',
      'تحلیل مقایسه‌ای مقالات و شناسایی شکاف پژوهشی',
    ],
    description:
      'این موتور به‌عنوان هسته مرکزی کاوش علمی، به شما کمک می‌کند تا ایده اولیه پژوهش خود را مدون کرده، ادبیات موضوع را از پایگاه‌های معتبر سنتز کنید و شکاف‌های پژوهشی (Research Gaps) را با دقت بالا شناسایی کنید.',
    steps: [
      { title: 'گام ۱: تعریف مسئله و فرضیه‌ها', desc: 'تبدیل ایده خام به سوالات پژوهشی دقیق و علمی.' },
      { title: 'گام ۲: سنتز ادبیات موضوع', desc: 'دسته‌بندی و مقایسه مقالات مرتبط و استخراج پیشینه تحقیق.' },
      { title: 'گام ۳: فرموله‌کردن Research Gap', desc: 'یافتن زوایای کاوش‌نشده برای نوآوری در پژوهش.' },
    ],
    deliverables: ['گزارش سنتز پیشینه تحقیق', 'ماتریس مقایسه مطالعات پیشین', 'سوالات پژوهشی و فرضیه‌های مدون'],
    defaultPrompt: 'با رویکرد پژوهشی دقیق، پیشینه تحقیق و شکاف پژوهشی (Research Gap) را برای موضوع زیر بررسی و سنتز کن: [موضوع پژوهش]',
  },
  bachelor_project: {
    id: 'bachelor_project',
    title: 'طرح تحقیقاتی فارغ‌التحصیلی',
    category: 'مقطع کارشناسی',
    badge: 'پروژه کارشناسی',
    color: 'blue',
    icon: GraduationCap,
    summary: [
      'ساختاربندی پروپوزال و گزارش نهایی کارشناسی',
      'استانداردسازی فصل‌بندی (مقدمه، مبانی، پیاده‌سازی، نتیجه‌گیری)',
      'راهنمای نگارش علمی متناسب با آیین‌نامه دانشگاه‌ها',
    ],
    description:
      'ابزاری تخصصی برای دانشجویان مقطع کارشناسی جهت تدوین ساختار استاندارد پروژه پایانی، پروپوزال مصوب، روش‌شناسی تحقیق و نگارش روان و علمی گزارش نهایی.',
    steps: [
      { title: 'گام ۱: تدوین پروپوزال اولیه', desc: 'تنظیم اهداف، ضرورت انجام کار و روش‌شناسی.' },
      { title: 'گام ۲: نگارش مبانی نظری', desc: 'تشریح مفاهیم پایه و پیشینه مرتبط.' },
      { title: 'گام ۳: ساختار گزارش و نتیجه‌گیری', desc: 'تنظیم نتایج پیاده‌سازی و دستاوردها.' },
    ],
    deliverables: ['ساختار کامل پروپوزال', 'فهرست فصل‌های گزارش کارشناسی', 'چک‌لیست دفاع موفق'],
    defaultPrompt: 'ساختار استاندارد پروپوزال و گزارش پروژه کارشناسی را برای موضوع زیر با رعایت اصول نگارش دانشگاهی تدوین کن: [موضوع پروژه]',
  },
  master_thesis: {
    id: 'master_thesis',
    title: 'پایان‌نامه کارشناسی ارشد',
    category: 'مقطع کارشناسی ارشد',
    badge: 'پایان‌نامه ارشد',
    color: 'violet',
    icon: BookOpenCheck,
    summary: [
      'نگارش جامع فصل‌های ۵‌گانه پایان‌نامه',
      'تحلیل داده‌های آماری، مدل‌سازی و ارزیابی نتایج',
      'تدوین نوآوری (Contribution) و ساختار دفاعیه',
    ],
    description:
      'موتور جامع تدوین پایان‌نامه کارشناسی ارشد با قابلیت راهنمایی گام‌به‌گام در نگارش مقدمه، پیشینه عمیق، متدولوژی تحقیق، تحلیل نتایج آزمایشگاهی/میدانی و استخراج مقالات ISI/علمی پژوهشی از دل پایان‌نامه.',
    steps: [
      { title: 'گام ۱: فصل اول و دوم (مقدمه و پیشینه)', desc: 'تبیین مسئله، ضرورت و مروری بر مطالعات پیشین.' },
      { title: 'گام ۳: متدولوژی و پیاده‌سازی', desc: 'شرح دقیق الگوریتم‌ها، مدل‌ها یا روش‌های جمع‌آوری داده.' },
      { title: 'گام ۵: تحلیل نتایج و بحث', desc: 'تفسیر یافته‌ها و مقایسه با کارهای شاخص.' },
    ],
    deliverables: ['ساختار و محتوای فصل‌های پایان‌نامه', 'راهنمای استخراج مقاله از پایان‌نامه', 'اسلایدهای استاندارد جلسه دفاع'],
    defaultPrompt: 'طرح ساختار فصل‌بندی و راهنمای نگارش پایان‌نامه کارشناسی ارشد را برای موضوع زیر آماده کن: [موضوع پایان‌نامه]',
  },
  phd_dissertation: {
    id: 'phd_dissertation',
    title: 'تز دکترا و رساله تخصصی',
    category: 'مقطع دکتری تخصصی',
    badge: 'دکتری تخصصی (PhD)',
    color: 'rose',
    icon: Award,
    summary: [
      'مدلسازی تئوریک و اثبات نوآوری بنیادین (Novelty)',
      'طراحی آزمایش‌های کلان و ارزیابی سناریوهای بحرانی',
      'همکاری با موتورهای داوری پیشرفته و شبیه‌سازی دفاع کتبی',
    ],
    description:
      'موتور تخصصی پژوهشگران مقطع دکتری برای اثبات نوآوری (Novelty) تز، مدلسازی ریاضی یا مفهومی، تحلیل عمیق نتایج، و رساله‌ای با استانداردهای بین‌المللی جهت پذیرش در دانشگاه‌های تراز اول و نشریات Q1.',
    steps: [
      { title: 'گام ۱: تبیین دقیق نوآوری (Novelty Statement)', desc: 'متمایزسازی دستاورد پژوهش از مرزهای فعلی دانش.' },
      { title: 'گام ۲: توسعه تئوریک و مدل پیشنهادی', desc: 'فرمول‌بندی ریاضی، معماری یا تئوری جدید.' },
      { title: 'گام ۳: ارزیابی تجربی و سناریوهای اعتبارسنچی', desc: 'تحلیل آماری پیشرفته و اثبات کارایی.' },
    ],
    deliverables: ['بیانیه رسمی نوآوری تز', 'ساختار ۵ فصل رساله دکتری', 'نقشه انتشار مقالات ISI مشتق‌شده'],
    defaultPrompt: 'بیانیه نوآوری (Novelty) و ساختار رساله دکتری را برای موضوع تخصصی زیر مدون کن: [موضوع تز دکتری]',
  },
  conference_paper: {
    id: 'conference_paper',
    title: 'مقاله کنفرانسی (Conference Paper)',
    category: 'مقالات و همایش‌ها',
    badge: 'مقاله کنفرانس',
    color: 'cyan',
    icon: Network,
    summary: [
      'تلخیص و ساختاردهی در قالب فرمت‌های استاندارد (IEEE / ACM / Springer)',
      'چکیده فشرده، مقدمه کوبنده و نتایج کلیدی',
      'تنظیم سخنرانی و پوسترهای علمی',
    ],
    description:
      'موتور نگارش سریع مقالات کنفرانسی با رعایت محدودیت واژگان (معمولاً ۴ تا ۶ صفحه)، چکیده ساختاریافته، مقدمه جذاب و نمودار انتقال مفاهیم برای همایش‌های ملی و بین‌المللی.',
    steps: [
      { title: 'گام ۱: تدوین چکیده و کلیدواژگان کلیدی', desc: 'خلاصه کوبنده دستاورد در ۲۰۰ واژه.' },
      { title: 'گام ۲: نگارش متن اصلی در قالب استاندارد', desc: 'مقدمه، روش پیشنهادی، ارزیابی و نتیجه‌گیری.' },
    ],
    deliverables: ['متن کامل مقاله در قالب کنفرانس', 'چکیده و واژگان کلیدی', 'راهنمای ارائه و اسلاید کنفرانس'],
    defaultPrompt: 'چکیده و ساختار مقاله کنفرانسی را بر اساس استانداردهای IEEE برای موضوع زیر بنویس: [موضوع مقاله]',
  },
  scientific_research_paper: {
    id: 'scientific_research_paper',
    title: 'مقاله علمی و پژوهشی (ISC / Web of Science)',
    category: 'مجلات علمی',
    badge: 'علمی پژوهشی',
    color: 'emerald',
    icon: FileText,
    summary: [
      'نگارش بخش‌های IMROD (Introduction, Methods, Results, Discussion)',
      'رعایت استانداردهای داوری علمی و ارجاع‌دهی دقیق',
      'بازنویسی آکادمیک و صیقل‌دادن لحن مقاله',
    ],
    description:
      'موتور حرفه‌ای تدوین مقالات علمی پژوهشی داخلی و بین‌المللی با ساختار استاندارد IMRAD، استناددهی دقیق (APA / IEEE / Vancouver) و رعایت اصول اخلاق در نشر.',
    steps: [
      { title: 'گام ۱: تنظیم مقدمه و بیان مسئله علمی', desc: 'ایجاد جریان منطقی از کلیات به ضرورت پژوهش.' },
      { title: 'گام ۲: تدوین روش‌شناسی و بحث نتایج', desc: 'تشریح روش و تحلیل استدلالی یافته‌ها.' },
    ],
    deliverables: ['پیش‌نویس کامل مقاله علمی', 'فهرست منابع استاندارد', 'چک‌لیست آمادگی ارسال به مجله'],
    defaultPrompt: 'متن پیش‌نویس بخش‌های اصلی مقاله علمی پژوهشی را برای موضوع زیر تدوین کن: [موضوع مقاله]',
  },
  promotion_paper: {
    id: 'promotion_paper',
    title: 'مقاله ارتقای رتبه هیئت علمی',
    category: 'ویژه اساتید و هیئت علمی',
    badge: 'ارتقای رتبه',
    color: 'amber',
    icon: Award,
    summary: [
      'همسوسازی با آیین‌نامه‌های ارتقا (دانشیاری و استادی)',
      'تمرکز بر نوآوری مرزهای دانش و استنادات بالا',
      'کیفیت نگارش سطح عالی (Tier-1 Academic Tone)',
    ],
    description:
      'موتور تخصصی اعضای هیئت علمی جهت تدوین مقالات فاخر متناسب با امتیازات آیین‌نامه ارتقا، تمرکز بر تئوری‌پردازی، مروری سیستماتیک پیشرفته و نوآوری کلیدی.',
    steps: [
      { title: 'گام ۱: طراحی چارچوب تئوریک بدیع', desc: 'توسعه مدل مفهومی یا نظریه پایه.' },
      { title: 'گام ۲: نگارش لحن سطح عالی (High-Impact Tone)', desc: 'استفاده از واژگان و ساختارهای آکادمیک سطح ممتاز.' },
    ],
    deliverables: ['مقاله مروری یا پژوهشی سطح بالا', 'تحلیل امتیاز آیین‌نامه ارتقا', 'استراتژی انتخاب مجله هدف'],
    defaultPrompt: 'چارچوب نگارش مقاله ارتقای رتبه هیئت علمی را با رویکرد تحلیلی عمیق برای حوزه زیر تدوین کن: [حوزه تخصصی]',
  },
  domestic_paper: {
    id: 'domestic_paper',
    title: 'مقاله داخلی (نشریات علمی وزارتین)',
    category: 'مجلات داخلی',
    badge: 'نشریه داخلی',
    color: 'cyan',
    icon: FileText,
    summary: [
      'رعایت شیوه‌نامه‌های نشریات علمی داخلی (فارسی روان و اصطلاح‌شناسی دقیق)',
      'تنظیم چکیده فارسی و انگلیسی استاندارد',
      'پاسخگویی به فرمت داوران داخلی',
    ],
    description:
      'ابزار بهینه‌سازی مقالات جهت انتشار در نشریات علمی-پژوهشی و علمی-ترویجی داخلی وزارت علوم، بهداشت و دانشگاه آزاد اسلامی.',
    steps: [
      { title: 'گام ۱: تنظیم ساختار فارسی و معادل‌سازی', desc: 'بهینه‌سازی واژگان تخصصی و اصطلاحات.' },
      { title: 'گام ۲: انطباق با فرمت نشریه هدف', desc: 'رعایت راهنمای نویسندگان نشریه.' },
    ],
    deliverables: ['مقاله کامل به زبان فارسی آکادمیک', 'چکیده ساختاریافته دو زبانه', 'فهرست منابع'],
    defaultPrompt: 'متن مقاله داخلی را متناسب با استانداردهای نشریات علمی پژوهشی وزارت علوم برای موضوع زیر تنظیم کن: [موضوع]',
  },
  international_q1_paper: {
    id: 'international_q1_paper',
    title: 'مقاله بین‌المللی Q1 / ISI (English Academic)',
    category: 'بین‌المللی و ISI',
    badge: 'ISI / Q1',
    color: 'indigo',
    icon: Sparkles,
    summary: [
      'نگارش آکادمیک انگلیسی بی‌نقص (Native Academic English Style)',
      'طراحی برای نشریات با ضریب تاثیر بالا (Elsevier, Springer, IEEE, Nature)',
      'شبیه‌سازی کامل داوری Reviewer #2 و تدوین Response Letter',
    ],
    description:
      'موتور پیشرفته تدوین مقالات انگلیسی در سطح Q1 با لحن Native Academic، ساختار کوبنده، استدلال‌های متقاعدکننده و شبیه‌سازی پیشرفته پاسخ به داوران بین‌المللی.',
    steps: [
      { title: 'گام ۱: نگارش متن اصلی به انگلیسی آکادمیک', desc: 'ساختاربندی جملات با بالاترین ضریب تأثیر علمی.' },
      { title: 'گام ۲: شبیه‌سازی داوری و پاسخ‌نامه (Response Letter)', desc: 'پیش‌بینی نقدهای داوران سخت‌گیر Q1.' },
    ],
    deliverables: ['متن کامل انگلیسی مقاله Q1', 'Cover Letter حرفه‌ای برای سردبیر', 'Response Letter کامل'],
    defaultPrompt: 'متن انگلیسی آکادمیک بخش مقدمه و متدولوژی را برای مقاله بین‌المللی Q1 در حوزه زیر بنویس: [موضوع]',
  },
  business_commercialization: {
    id: 'business_commercialization',
    title: 'کسب و کار و تجاری‌سازی پژوهش',
    category: 'نوآوری و تجاری‌سازی',
    badge: 'تجاری‌سازی',
    color: 'amber',
    icon: Briefcase,
    summary: [
      'تبدیل دستاورد پژوهشی به طرح کسب و کار (Business Plan)',
      'تحلیل بازار، ارزش پیشنهادی و مدل درآمدی',
      'تدوین طرح توجیهی برای جذب سرمایه‌گذار و گرنت',
    ],
    description:
      'ابزاری برای اساتید و پژوهشگرانی که قصد دارند یافته‌های علمی و پتنت‌های خود را تجاری‌سازی کرده، استارتاپ دانشگاهی راه بیندازند یا طرح توجیهی (Pitch Deck) آماده کنند.',
    steps: [
      { title: 'گام ۱: تدوین ارزش پیشنهادی و مدل کسب‌وکار', desc: 'تعیین مزیت رقابتی دستاورد علمی.' },
      { title: 'گام ۲: طرح توجیهی اقتصادی و بازار', desc: 'تحلیل بازار هدف و برآورد مالی.' },
    ],
    deliverables: ['بوم مدل کسب‌وکار (BMC)', 'طرح توجیهی تجاری‌سازی', 'ساختار Pitch Deck سرمایه‌گذار'],
    defaultPrompt: 'طرح تجاری‌سازی و بوم مدل کسب‌وکار را برای دستاورد پژوهشی زیر تدوین کن: [دستاورد پژوهشی]',
  },
  research_project: {
    id: 'research_project',
    title: 'پروژه تحقیقاتی کلان و گرنت (Research Grant)',
    category: 'طرح‌های پژوهشی',
    badge: 'گرنت پژوهشی',
    color: 'emerald',
    icon: Network,
    summary: [
      'تدوین پروپوزال طرح‌های کلان سازمانی و صندوق‌های حمایتی',
      'جدول زمان‌بندی (Gantt Chart)، بودجه‌بندی و توجیه اقتصادی',
      'تعریف بسته‌های کاری (Work Packages) و خروجی‌های ملموس',
    ],
    description:
      'موتور نگارش پروپوزال‌های کلان پژوهشی جهت اخذ گرنت از بنیاد ملی نخبگان، معاونت علمی یا سازمان‌های صنعتی.',
    steps: [
      { title: 'گام ۱: تبیین ضرورت و اهداف کلان', desc: 'شرح مسئله ملی یا سازمانی طرح.' },
      { title: 'گام ۲: جدول فعالیت‌ها، بودجه و بسته‌های کاری', desc: 'زمان‌بندی اجرایی و هزینه‌ها.' },
    ],
    deliverables: ['پروپوزال کامل گرنت پژوهشی', 'جدول بسته‌های کاری و بودجه', 'شاخص‌های ارزیابی عملکرد (KPI)'],
    defaultPrompt: 'پروپوزال کامل طرح پژوهشی و گرنت را برای موضوع زیر آماده کن: [موضوع طرح]',
  },
};

export function ResearchEnginesView({
  user,
  onStartEngineChat,
  onNavigateView,
}: ResearchEnginesViewProps) {
  const accountType = user.accountType === 'researcher' ? 'researcher' : 'student';
  const academicLevel = user.profile?.academicLevel || (accountType === 'researcher' ? 'استادیار / هیئت علمی' : 'کارشناسی ارشد');

  // Determine engines based on user role & academic level as specified by user
  const visibleEngineIds = useMemo(() => {
    if (accountType === 'researcher') {
      return [
        'general_research',
        'conference_paper',
        'scientific_research_paper',
        'promotion_paper',
        'domestic_paper',
        'international_q1_paper',
        'business_commercialization',
        'research_project',
      ];
    }
    // Student logic
    const lvl = academicLevel.toLowerCase();
    if (lvl.includes('کارشناسی') && !lvl.includes('ارشد')) {
      return ['general_research', 'bachelor_project', 'conference_paper', 'scientific_research_paper'];
    }
    if (lvl.includes('ارشد') || lvl.includes('مستر')) {
      return ['general_research', 'master_thesis', 'conference_paper', 'scientific_research_paper'];
    }
    if (lvl.includes('دکتری') || lvl.includes('phd')) {
      return ['general_research', 'phd_dissertation', 'conference_paper', 'scientific_research_paper', 'international_q1_paper'];
    }
    // Default fallback student set
    return ['general_research', 'master_thesis', 'conference_paper', 'scientific_research_paper'];
  }, [accountType, academicLevel]);

  const engines = visibleEngineIds.map((id) => ALL_ENGINES[id]).filter(Boolean);

  const [selectedEngineForDetails, setSelectedEngineForDetails] = useState<ResearchEngineDef | null>(null);

  const getColorClasses = (color: ResearchEngineDef['color']) => {
    switch (color) {
      case 'indigo':
        return {
          border: 'border-indigo-200 dark:border-indigo-900/50',
          bgBadge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
          bgHeader: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
          btn: 'bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-600 dark:hover:bg-indigo-500',
          accent: 'text-indigo-600 dark:text-indigo-400',
        };
      case 'violet':
        return {
          border: 'border-violet-200 dark:border-violet-900/50',
          bgBadge: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
          bgHeader: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
          btn: 'bg-violet-600 hover:bg-violet-700 text-white dark:bg-violet-600 dark:hover:bg-violet-500',
          accent: 'text-violet-600 dark:text-violet-400',
        };
      case 'emerald':
        return {
          border: 'border-emerald-200 dark:border-emerald-900/50',
          bgBadge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
          bgHeader: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
          btn: 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500',
          accent: 'text-emerald-600 dark:text-emerald-400',
        };
      case 'blue':
        return {
          border: 'border-blue-200 dark:border-blue-900/50',
          bgBadge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
          bgHeader: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
          btn: 'bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-600 dark:hover:bg-blue-500',
          accent: 'text-blue-600 dark:text-blue-400',
        };
      case 'amber':
        return {
          border: 'border-amber-200 dark:border-amber-900/50',
          bgBadge: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
          bgHeader: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
          btn: 'bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-600 dark:hover:bg-amber-500',
          accent: 'text-amber-600 dark:text-amber-400',
        };
      case 'rose':
        return {
          border: 'border-rose-200 dark:border-rose-900/50',
          bgBadge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
          bgHeader: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
          btn: 'bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-600 dark:hover:bg-rose-500',
          accent: 'text-rose-600 dark:text-rose-400',
        };
      case 'cyan':
      default:
        return {
          border: 'border-cyan-200 dark:border-cyan-900/50',
          bgBadge: 'bg-cyan-50 text-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-300',
          bgHeader: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
          btn: 'bg-cyan-600 hover:bg-cyan-700 text-white dark:bg-cyan-600 dark:hover:bg-cyan-500',
          accent: 'text-cyan-600 dark:text-cyan-400',
        };
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2D1B54] via-[#1E113C] to-[#120A24] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-purple-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-purple-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              <span>دستیار هوشمند پژوهش و موتورهای تخصصی</span>
            </div>
            <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
              {accountType === 'researcher'
                ? 'موتورهای پژوهشی، ارتقا و نگارش مقالات Q1'
                : `موتورهای تخصصی پژوهش و پایان‌نامه (${academicLevel})`}
            </h1>
            <p className="max-w-[700px] text-[13.5px] leading-relaxed text-purple-100/80">
              سیستم هوشمند با توجه به سطح علمی ({academicLevel}) و نقش کاربری شما، ساختارها، متدولوژی‌ها و ابزارهای آکادمیک متناسب را فعال کرده است. موتور مورد نظر خود را انتخاب کنید تا فرآیند نگارش و تحلیل آغاز شود.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateView('chat')}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-[13.5px] font-bold text-[#3B157A] shadow-lg transition-all hover:bg-purple-50 hover:shadow-purple-500/20"
            >
              <span>بازگشت به گفت‌وگو</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Cards Grid */}
      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {engines.map((engine) => {
          const Icon = engine.icon;
          const cls = getColorClasses(engine.color);

          return (
            <article
              key={engine.id}
              className={`flex flex-col justify-between rounded-3xl border bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-[#2C273F] dark:bg-[#171422] ${cls.border}`}
            >
              <div>
                {/* Card Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${cls.bgHeader}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${cls.bgBadge}`}>
                    {engine.badge}
                  </span>
                </div>

                <h3 className="mt-4 text-[18px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  {engine.title}
                </h3>

                <p className="mt-2 text-[13px] leading-relaxed text-[#605877] dark:text-[#A49DB8]">
                  {engine.description}
                </p>

                {/* Summary Bullets */}
                <ul className="mt-4 space-y-2 border-t border-[#F2EEF9] pt-4 text-[12.5px] text-[#4E4764] dark:border-[#252036] dark:text-[#CFC9E2]">
                  {engine.summary.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cls.accent}`} />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card Bottom Actions */}
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#F2EEF9] pt-4 dark:border-[#252036]">
                <button
                  type="button"
                  onClick={() => setSelectedEngineForDetails(engine)}
                  className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors hover:underline ${cls.accent}`}
                >
                  <span>جزئیات و مراحل</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onStartEngineChat(engine.title, engine.defaultPrompt)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[12.5px] font-semibold shadow-sm transition-all ${cls.btn}`}
                >
                  <Workflow className="h-3.5 w-3.5" />
                  <span>تایید و شروع این موتور</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Details & Workflow Modal */}
      {selectedEngineForDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setSelectedEngineForDetails(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedEngineForDetails.title}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[760px] flex-col overflow-hidden rounded-3xl border border-[#E4DFEF] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#1C1829]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#EFEBF7] px-6 py-4 dark:border-[#2B253E]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-[#6D28D9] dark:text-[#C4B5FD]">
                  <selectedEngineForDetails.icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    {selectedEngineForDetails.title}
                  </h2>
                  <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                    دسته‌بندی: {selectedEngineForDetails.category} · راهنمای گام‌به‌گام و فرآیندها
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEngineForDetails(null)}
                aria-label="بستن پنجره جزئیات"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6480] hover:bg-[#F2EEF9] dark:text-[#A69FBB] dark:hover:bg-[#28223C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Content Body */}
            <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <h4 className="text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  تشریح عملکرد و اهداف آکادمیک
                </h4>
                <p className="mt-2 text-[13px] leading-7 text-[#5E5773] dark:text-[#ABA4BE]">
                  {selectedEngineForDetails.description}
                </p>
              </div>

              {/* Step-by-Step Workflow */}
              <div>
                <h4 className="text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  مراحل و گام‌های اجرای تخصصی
                </h4>
                <div className="mt-3 space-y-3">
                  {selectedEngineForDetails.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3.5 rounded-2xl border border-[#ECE7F4] bg-[#FAF8FE] p-4 dark:border-[#2C273F] dark:bg-[#151220]"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-[12px] font-bold text-white">
                        {formatPersianNumber(idx + 1)}
                      </div>
                      <div>
                        <h5 className="text-[13px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                          {st.title}
                        </h5>
                        <p className="mt-1 text-[12.5px] leading-6 text-[#6B6480] dark:text-[#9F98B4]">
                          {st.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Deliverables */}
              <div>
                <h4 className="text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  خروجی‌های ملموس و مستندات نهایی
                </h4>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedEngineForDetails.deliverables.map((deliv, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD3F6] bg-[#F4F0FC] px-3 py-1.5 text-[12.5px] font-medium text-[#5B21B6] dark:border-[#423170] dark:bg-[#251D3D] dark:text-[#C4B5FD]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{deliv}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#EFEBF7] bg-[#FAF9FD] px-6 py-4 dark:border-[#2B253E] dark:bg-[#151220]">
              <button
                type="button"
                onClick={() => setSelectedEngineForDetails(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#5A5270] hover:bg-[#F3EFFD] dark:border-[#322C47] dark:bg-[#1C1927] dark:text-[#ABA4BE]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>بازگشت به کارت‌ها</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const eng = selectedEngineForDetails;
                  setSelectedEngineForDetails(null);
                  onStartEngineChat(eng.title, eng.defaultPrompt);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-6 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
              >
                <Workflow className="h-4 w-4" />
                <span>تایید و آغاز گفت‌وگو با این موتور</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
