import {
  ArrowRight,
  FileText,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { BrandAvatar } from './BrandAvatar';

export type LegalDocId = 'privacy' | 'rules' | 'terms';

interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalDocument {
  id: LegalDocId;
  path: string;
  title: string;
  subtitle: string;
  version: string;
  updatedAt: string;
  summary: string;
  sections: LegalSection[];
}

const LEGAL_DOCS: Record<LegalDocId, LegalDocument> = {
  privacy: {
    id: 'privacy',
    path: '/privacy',
    title: 'سیاست حریم خصوصی و حفاظت از داده‌ها',
    subtitle: 'نحوه گردآوری، پردازش، رمزنگاری، اشتراک‌گذاری و نگهداری اطلاعات هویتی، تحصیلی و محتوای پژوهشی در استودیو هوشمند پژوهش دانورا (DANORA)',
    version: 'نسخه ۱.۱',
    updatedAt: 'دی‌ماه ۱۴۰۵',
    summary:
      'این سند به‌صورت شفاف توضیح می‌دهد چه داده‌هایی هنگام ثبت‌نام دانشجویی یا پژوهشی و استفاده از دستیارهای هوش مصنوعی گردآوری می‌شود، چگونه با استانداردهای امنیتی روی سرور نگهداری می‌شود و چه بخشی از درخواست‌ها از طریق ارتباط سرورمحور با زیرساخت پردازشی GapGPT پردازش می‌گردد.',
    sections: [
      {
        id: 'data-collected',
        title: '۱. داده‌های گردآوری‌شده',
        paragraphs: [
          'برای ایجاد حساب کاربری متمایز (پنل دانشجویی یا پنل پژوهشگر/استاد)، جلوگیری از حساب‌های جعلی و شخصی‌سازی فضای کاری علمی، داده‌های زیر با رضایت صریح کاربر ثبت می‌شود:',
        ],
        bullets: [
          'اطلاعات هویتی پایه: نام و نام خانوادگی، شماره تلفن همراه، نام کاربری یا ایمیل و شناسه هویتی (کد ملی یا شماره شناسایی). کد ملی خام در پاسخ‌های عمومی رابط کاربری نمایش داده نمی‌شود و تنها نسخه پوشیده‌شده (مانند ******۱۲۳۴) و هش رمزنگاری‌شده SHA-256 آن نگهداری می‌شود.',
          'اطلاعات علمی و دانشگاهی: نوع حساب (دانشجو یا پژوهشگر/استاد)، مقطع یا مرتبه علمی، نام دانشگاه یا پژوهشگاه، رشته و گرایش تخصصی، وضعیت تحصیلی یا شغلی (در حال تحصیل، فارغ‌التحصیل، عضو هیئت علمی و ...)، سال ورود/فارغ‌التحصیلی و در صورت تمایل شماره دانشجویی یا شناسه ORCID.',
          'داده‌های فنی و نشست: تاریخچه ثبت رضایت قوانین (زمان و نسخه)، شمارنده مصرف روزانه توکن و درخواست، نرخ محاسباتی زمان درخواست، مبلغ رزرو و تسویه تومانی و کوکی امن HttpOnly نشست کاربری.',
          'محتوای پژوهشی کاربر: متن پیام‌ها، پیش‌نویس‌های مقاله، نسخه‌های ذخیره‌شده، کتابخانه‌ها، فایل‌های مهارت (.md) و فایل‌های پیوست‌شده (Word، PDF، Excel یا تصویر) که صرفاً در فضای کاری ایزوله همان کاربر ذخیره می‌شود.',
        ],
      },
      {
        id: 'api-gapgpt',
        title: '۲. پردازش از طریق زیرساخت پردازشی هوش مصنوعی و GapGPT',
        paragraphs: [
          'دانورا (DANORA) برای دسترسی پایدار و یکپارچه به خانواده‌ای از مدل‌های زبانی تخصصی نگارش و تحلیل علمی، در معماری و مستندات سرویس خود از بستر API و ارتباط سرورمحور با زیرساخت پردازشی GapGPT استفاده می‌کند. درخواست‌های نگارش، ویراستاری، بازبینی روش‌شناسی و داوری فقط پس از فشردن دکمه ارسال توسط کاربر و از طریق ارتباط امن HTTPS سمت سرور ارسال می‌شوند.',
          'تضمین حریم خصوصی در ارتباط با زیرساخت GapGPT: اطلاعات ارسالی از طریق لایه پروکسی سرور به این زیرساخت صرفاً شامل متن پرامپت و مهارت‌های انتخابی کاربر بوده و به هیچ وجه اطلاعات هویتی حساس مانند شماره موبایل، رمز عبور یا کد ملی به لایه پردازشی بالادستی ارسال نمی‌گردد. این ساختار برای رعایت کامل حریم خصوصی کاربران پیاده‌سازی شده است.',
        ],
      },
      {
        id: 'crossref-third-party',
        title: '۳. ارتباط با پایگاه‌های علمی شخص ثالث (CrossRef)',
        paragraphs: [
          'در بخش «ارزیاب منابع»، زمانی که کاربر دکمه «بررسی» را می‌فشارد، صرفاً رشته‌های کتاب‌شناختی یا شناسه DOI منابع واردشده برای راستی‌آزمایی به پایگاه رسمی CrossRef ارسال می‌شود. در این فرآیند هیچ‌گونه اطلاعات هویتی کاربر یا متن کامل مقاله ارسال نمی‌گردد.',
        ],
      },
      {
        id: 'security-storage',
        title: '۴. استانداردهای امنیت، رمزنگاری و جداسازی داده‌ها',
        paragraphs: [
          'امنیت اطلاعات علمی و هویتی اولویت اصلی دانورا (DANORA) است. تدابیر فنی زیر به‌صورت پیوسته اعمال می‌شوند:',
        ],
        bullets: [
          'رمزهای عبور با الگوریتم مقاوم scrypt همراه با Salt یکتا برای هر کاربر هش می‌شوند و متن ساده رمز هرگز ذخیره نمی‌شود.',
          'نشست‌های ورود با توکن تصادفی رمزنگاری‌شده، نگهداری صرفاً هش SHA-256 آن روی سرور و ارسال در کوکی HttpOnly و SameSite=Lax مدیریت می‌شوند.',
          'فضای کاری هر کاربر (گفت‌وگوها، کتابخانه‌ها و نسخه‌های مقاله) در مسیر مجزای مبتنی بر هش شناسه کاربر با سطح دسترسی محدود فایل‌سیستم (0600) نگهداری می‌شود.',
          'در فرم ثبت‌نام، کد امنیتی کپچای یک‌بارمصرف (Single-Use SVG CAPTCHA) و محدودیت نرخ درخواست (Rate Limiting) برای مقابله با ربات‌ها و حملات brute-force فعال است.',
        ],
      },
      {
        id: 'data-retention-rights',
        title: '۵. نگهداری داده‌ها، محرمانگی و حقوق کاربران',
        paragraphs: [
          'کاربران مالک کامل داده‌ها و مقالات خود هستند. دانورا داده‌های پژوهشی و اطلاعات هویتی کاربران را به اشخاص ثالث تبلیغاتی نمی‌فروشد و اجاره نمی‌دهد.',
        ],
        bullets: [
          'حق دسترسی و اصلاح: کاربران می‌توانند در داشبورد کاربری خود اطلاعات علمی، مقطع، دانشگاه و وضعیت تحصیلی را مشاهده و به‌روزرسانی کنند.',
          'حق حذف محتوا: حذف گفت‌وگوها، کتابخانه‌ها، فایل‌های مهارت و نسخه‌های مقاله در هر لحظه توسط کاربر انجام‌پذیر است.',
          'حفظ اسناد محرمانه: توصیه می‌شود پیش از آپلود داده‌های بیمارانی، اسرار تجاری، اختراعات ثبت‌نشده یا داده‌های طبقه‌بندی‌شده، آن‌ها را ناشناس‌سازی (Anonymize) کنید.',
          'درخواست حذف حساب کامل: برای حذف دائم حساب و تمام سوابق مرتبط، می‌توانید از طریق مدیر سیستم اقدام نمایید.',
        ],
      },
      {
        id: 'cookies',
        title: '۶. سیاست استفاده از کوکی‌ها و حافظه محلی',
        paragraphs: [
          'پلتفرم صرفاً از کوکی ضروری احراز هویت (chat_article_session) برای پایدار نگه‌داشتن ورود کاربر پس از بارگذاری مجدد صفحه و از حافظه محلی مرورگر (localStorage) جهت ذخیره تنظیمات ظاهری (حالت روشن/تاریک) و کش موقت فضای کاری استفاده می‌کند. هیچ کوکی ردیابی تبلیغاتی در دانورا فعال نیست.',
        ],
      },
    ],
  },
  rules: {
    id: 'rules',
    path: '/rules',
    title: 'قوانین و ضوابط استفاده و اخلاق پژوهش',
    subtitle: 'اصول صداقت علمی، استانداردهای COPE/ICMJE، مسئولیت دانشجو و پژوهشگر و ضوابط مصرف منصفانه',
    version: 'نسخه ۱.۱',
    updatedAt: 'دی‌ماه ۱۴۰۵',
    summary:
      'تمامی دانشجویان، پژوهشگران و اعضای هیئت علمی عضو استودیو هوشمند پژوهش دانورا (DANORA) موظف‌اند این ضوابط را در نگارش مقالات، پایان‌نامه‌ها، داوری علمی و استفاده از مدل‌های هوش مصنوعی متصل از طریق زیرساخت‌هایی نظیر GapGPT رعایت کنند.',
    sections: [
      {
        id: 'academic-integrity',
        title: '۱. اخلاق پژوهش، صداقت علمی و پرهیز از جعل',
        paragraphs: [
          'دانورا ابزار کمکی نگارش، ساختاردهی، ویراستاری و ارزیابی است و جایگزین تفکر علمی، مسئولیت نویسنده یا فرآیند داوری انسانی نیست. تمامی کاربران متعهد به رعایت استانداردهای بین‌المللی اخلاق نشر و آیین‌نامه اخلاق پژوهش دانشگاهی هستند:',
        ],
        bullets: [
          'جعل داده، دست‌کاری نتایج آماری، ساختن ارجاع یا DOI غیرواقعی (Hallucinated Citations) اکیداً ممنوع است.',
          'کاربر موظف است تمام اعداد، جداول، استدلال‌ها و ارجاعات تولیدشده را پیش از ارسال به مجله یا تحویل پایان‌نامه، با منابع اصلی و ابزارهای راستی‌آزمایی کند.',
          'استفاده از پلتفرم برای سرقت علمی (Plagiarism)، بازنویسی غیرمجاز آثار دیگران بدون استناد یا تولید مقاله جعلی/فروش مقاله تخلف جدی محسوب شده و منجر به مسدودسازی حساب می‌شود.',
        ],
      },
      {
        id: 'ai-disclosure',
        title: '۲. الزام شفاف‌سازی استفاده از هوش مصنوعی در مقالات',
        paragraphs: [
          'اکثر مجلات معتبر بین‌المللی و مجلات علمی‌پژوهشی داخلی، اعلام استفاده از ابزارهای هوش مصنوعی در بخش «روش‌شناسی» یا «تقدیر و تشکر» (Acknowledgments / Declaration of AI Use) را الزامی می‌دانند. هوش مصنوعی نمی‌تواند به‌عنوان «نویسنده همکار» (Co-author) ثبت شود.',
        ],
      },
      {
        id: 'student-faculty-rules',
        title: '۳. ضوابط اختصاصی پنل دانشجویی و پنل پژوهشگر/استاد',
        paragraphs: [
          'بسته به نوع حساب انتخاب‌شده در زمان ثبت‌نام، قواعد تکمیلی زیر حاکم است:',
        ],
        bullets: [
          'کاربران پنل دانشجویی: استفاده از دستیار در پایان‌نامه، رساله، سمینار و مقالات درسی باید با اطلاع و نظارت استاد راهنما و مطابق مقررات دانشگاه محل تحصیل انجام شود. دانشجو حق ندارد متن تولیدشده بدون بررسی و درک علمی را به‌عنوان کار مستقل ارائه دهد.',
          'کاربران پنل پژوهشگر / استاد: آپلود نسخه‌های محرمانه مقالات در دست داوری بدون ناشناس‌سازی یا بر خلاف قوانین مجله مبدأ مجاز نیست. مسئولیت صحت نهایی مقالات ارسال‌شده، پروپوزال‌های پژوهشی و مکاتبات داوری بر عهده پژوهشگر است.',
          'صحت اطلاعات پروفایل: ثبت اطلاعات نادرست درباره مقطع علمی، دانشگاه، وضعیت تحصیلی یا هویت واقعی کاربر نقض ضوابط محسوب می‌شود و مدیر سیستم مجاز به تعلیق حساب است.',
        ],
      },
      {
        id: 'quota-fair-use',
        title: '۴. سهمیه مصرف روزانه و استفاده منصفانه',
        paragraphs: [
          'به‌منظور پایداری سرور و توزیع عادلانه منابع پردازشی، سقف مصرف روزانه توکن و تعداد درخواست برای هر کاربر به‌صورت سرورمحور اعمال و هر روز ساعت ۰۰:۰۰ به وقت UTC بازنشانی می‌شود. مدیر سیستم حق دارد بر اساس سیاست‌های سازمانی یا تخلف در مصرف، سقف اختصاصی هر حساب را تعدیل یا دسترسی را محدود نماید. علاوه بر سقف روزانه، سقف مالی ۳۰ روزه بر اساس تعرفه هر مدل، نرخ تتر و مبالغ مندرج در شرایط استفاده اعمال می‌شود.',
        ],
        bullets: [
          'استفاده از اسکریپت‌های خودکار، ربات‌ها یا اشتراک‌گذاری حساب کاربری میان چند شخص ممنوع است.',
          'انتخاب خودکار یا دستی مدل باید متناسب با نیاز واقعی پژوهش انجام شود تا مصرف توکن بهینه بماند.',
        ],
      },
      {
        id: 'upstream-gapgpt',
        title: '۵. ضوابط استفاده قابل قبول و ایمنی در ارتباط با زیرساخت GapGPT',
        paragraphs: [
          'از آنجا که دسترسی به مدل‌های هوش مصنوعی در این پلتفرم بر بستر API و زیرساخت سرویس‌های هوش مصنوعی نظیر GapGPT تأمین شده است، کاربران علاوه بر رعایت قوانین داخلی دانورا، ملزم به رعایت سیاست‌های استفاده قابل قبول (Acceptable Use Policy) و ضوابط امنیتی این زیرساخت نیز هستند.',
          'تولید محتوای مجرمانه، انتشار اطلاعات نادرست عمدی، دور زدن محدودیت‌های ایمنی مدل‌ها یا استفاده رباتیک غیرمجاز از طریق مدل‌های ارائه‌شده اکیداً ممنوع است و نقض آن موجب مسدودسازی حساب خواهد شد.',
        ],
      },
      {
        id: 'enforcement',
        title: '۶. ضمانت اجرا و تعلیق حساب',
        paragraphs: [
          'در صورت مشاهده هرگونه تخلف از ضوابط فوق (از جمله تلاش برای نفوذ، دور زدن کپچا، ارائه هویت جعلی یا سوءاستفاده علمی)، مدیریت دانورا مجاز است بدون اطلاع قبلی نشست‌های فعال کاربر را باطل و حساب کاربری را موقتاً یا دائماً غیرفعال نماید.',
        ],
      },
    ],
  },
  terms: {
    id: 'terms',
    path: '/terms',
    title: 'شرایط و توافق‌نامه استفاده از خدمات',
    subtitle: 'قرارداد حقوقی میان کاربر و پلتفرم دانورا (DANORA Research Studio)، مالکیت فکری، حدود مسئولیت و زیرساخت‌های ثالث',
    version: 'نسخه ۱.۱',
    updatedAt: 'دی‌ماه ۱۴۰۵',
    summary:
      'با تکمیل فرم ثبت‌نام و علامت‌زدن گزینه پذیرش در صفحه عضویت، شما تأیید می‌کنید که این توافق‌نامه، سیاست حریم خصوصی و قوانین و ضوابط استفاده از استودیو هوشمند پژوهش دانورا را به‌طور کامل مطالعه کرده و پذیرفته‌اید.',
    sections: [
      {
        id: 'acceptance',
        title: '۱. پذیرش توافق‌نامه و اهلیت کاربر',
        paragraphs: [
          'این توافق‌نامه از لحظه ایجاد حساب کاربری (دانشجویی یا پژوهشی/استادی) لازم‌الاجرا است. کاربر اعلام می‌کند اطلاعات هویتی و دانشگاهی ارائه‌شده صحیح و متعلق به خود اوست و مسئولیت حفظ محرمانگی نام کاربری و رمز عبور خود را بر عهده می‌گیرد.',
        ],
      },
      {
        id: 'scope-of-service',
        title: '۲. ماهیت خدمات و حدود تعهد',
        paragraphs: [
          'دانورا (DANORA Research Studio) یک فضای کاری یکپارچه برای نگارش، ساختاردهی بخش‌به‌بخش، مقایسه نسخه‌ها، تحلیل خوانایی، ویراستاری فارسی و ارزیابی مقدماتی منابع علمی است. خدمات «همان‌گونه که هست» (As-Is) ارائه می‌شوند و پلتفرم تضمینی درباره پذیرش مقاله در مجلات هدف، صحت مطلق خروجی مدل‌های زبانی یا بی‌وقفه بودن دائمی سرورهای ثالث نمی‌دهد.',
        ],
      },
      {
        id: 'ip-ownership',
        title: '۳. مالکیت فکری محتوای کاربر',
        paragraphs: [
          'تمام حقوق مالکیت فکری مربوط به ایده‌های پژوهشی، داده‌ها، فایل‌های بارگذاری‌شده، پیش‌نویس‌ها، کتابخانه‌ها و نسخه‌های نهایی مقالات متعلق به کاربر (یا دانشگاه/مؤسسه متبوع او طبق قوانین داخلی مربوطه) باقی می‌ماند. دانورا هیچ ادعای مالکیتی بر خروجی مقالات کاربران ندارد.',
          'کد، طراحی رابط کاربری، ساختار ابزارهای ارزیابی، نام و نشان تجاری «دانورا | DANORA» متعلق به پلتفرم بوده و کپی‌برداری یا مهندسی معکوس غیرمجاز آن ممنوع است.',
        ],
      },
      {
        id: 'api-infrastructure',
        title: '۴. زیرساخت API و ارتباط با زیرساخت GapGPT',
        paragraphs: [
          'بخشی از قابلیت‌های تولید و تحلیل هوشمند متن در دانورا از طریق اتصال سرورمحور به API و زیرساخت پردازشی GapGPT فراهم می‌شود. استفاده از مدل‌های متصل منوط به رعایت ضوابط فنی و شرایط استفاده منصفانه این زیرساخت است.',
          'تعرفه ورودی و خروجی هر مدل از نرخ رسمی ارائه‌دهنده و نرخ به‌روز خرید تتر به تومان، با حاشیه ایمنی تبدیل، محاسبه می‌شود. حق خدمات دانورا معادل ۷٪ در مبلغ پایه لحاظ شده و مالیات ۱۰٪ بر مبلغ پس از حق خدمات اعمال و جداگانه در نرخ نهایی نمایش داده می‌شود. نرخ معتبر زمان ارسال درخواست مبنای محاسبه است؛ قیمت نهایی و مالیات در فهرست مدل‌ها و سابقه مصرف قابل مشاهده‌اند.',
          'سهمیه توکن روزانه حداکثر نظری است و با بودجه ۳۰ روزه اشتراک محدود می‌شود. پیش از ارسال مدل، حداکثر هزینه پیش‌بینی‌شده از بودجه رزرو و پس از دریافت گزارش مصرف معتبر تسویه می‌گردد؛ در صورت نبود گزارش معتبر یا قطع ارتباط، مبلغ رزرو تا بررسی قطعی منظور می‌شود. در نبود نرخ تازه یا بودجه کافی، درخواست جدید ارسال نمی‌شود. مصرف از بودجه اشتراک کسر می‌شود و به معنای برداشت خودکار وجه اضافه از حساب بانکی نیست.',
        ],
      },
      {
        id: 'liability',
        title: '۵. سلب و تحدید مسئولیت',
        paragraphs: [
          'پلتفرم دانورا (DANORA) هیچ‌گونه مسئولیتی در قبال خسارت‌های مستقیم یا غیرمستقیم ناشی از استناد بررسی‌نشده به خروجی مدل، رد شدن مقاله توسط داوران مجله، ناهماهنگی با شیوه‌نامه اختصاصی ناشر، افشای ناخواسته داده‌های محرمانه توسط خود کاربر یا از دست رفتن اطلاعات ناشی از اختلال شبکه ندارد.',
          'کاربر موظف است از مقالات حساس خود به‌صورت دوره‌ای خروجی پشتیبان (Word، Markdown یا LaTeX) تهیه کند.',
        ],
      },
      {
        id: 'changes-termination',
        title: '۶. تغییر شرایط و خاتمه استفاده',
        paragraphs: [
          'ممکن است این توافق‌نامه برای انطباق با استانداردهای جدید علمی، امنیتی یا تغییرات سرویس‌دهندگان API به‌روزرسانی شود. ادامه استفاده از پلتفرم پس از انتشار نسخه جدید به‌منزله پذیرش تغییرات است. کاربر در هر زمان می‌تواند با خروج از حساب و درخواست حذف پروفایل، استفاده از خدمات را خاتمه دهد.',
        ],
      },
    ],
  },
};

const DOC_META: Array<{ id: LegalDocId; label: string; icon: typeof Lock }> = [
  { id: 'privacy', label: 'حریم خصوصی', icon: Lock },
  { id: 'rules', label: 'قوانین و ضوابط', icon: Scale },
  { id: 'terms', label: 'شرایط استفاده', icon: FileText },
];

interface LegalPageViewProps {
  docId: LegalDocId;
  onNavigateDoc: (docId: LegalDocId) => void;
  onBack: () => void;
}

export function LegalPageView({ docId, onNavigateDoc, onBack }: LegalPageViewProps) {
  const doc = LEGAL_DOCS[docId];

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full bg-[#FAF9FD] text-[#1A1626] dark:bg-[#111018] dark:text-[#F1EFF8]"
    >
      {/* Top sticky bar */}
      <header className="sticky top-0 z-20 border-b border-[#E7E2F1] bg-white/90 backdrop-blur dark:border-[#272336] dark:bg-[#14121D]/90">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD6EA] bg-white px-3 text-[12.5px] font-semibold text-[#3C3552] transition-colors hover:border-[#C4B5FD] hover:text-[#5B21B6] whitespace-nowrap dark:border-[#302A45] dark:bg-[#1C1829] dark:text-[#DFDBF0]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت</span>
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <BrandAvatar size="xs" />
              <span className="text-[14px] font-bold text-[#1D192B] dark:text-[#F4F2FA]">
                اسناد حقوقی دانورا | DANORA
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <nav aria-label="سایر اسناد حقوقی" className="hidden items-center gap-1 md:flex">
              {DOC_META.map((item) => {
                const Icon = item.icon;
                const active = item.id === docId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateDoc(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#EDE6FD] text-[#4C1D95] dark:bg-[#2C214A] dark:text-[#EDE9FE]'
                        : 'text-[#5C5570] hover:bg-[#F3EFFB] dark:text-[#A49DB8] dark:hover:bg-[#211D30]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD6EA] px-2.5 text-[12px] font-medium text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#302A45] dark:text-[#CFC9E2]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">چاپ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile doc switcher */}
      <div className="no-print border-b border-[#ECE7F4] bg-[#F5F2FB] px-4 py-2 md:hidden dark:border-[#242034] dark:bg-[#161321]">
        <div className="grid grid-cols-3 gap-1">
          {DOC_META.map((item) => {
            const active = item.id === docId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateDoc(item.id)}
                className={`rounded-lg py-1.5 text-[12px] font-semibold transition-colors ${
                  active
                    ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#2C214A] dark:text-[#EDE9FE]'
                    : 'text-[#625B77] dark:text-[#A49DB8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main content */}
      <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[260px_1fr] lg:py-10">
        {/* Table of Contents */}
        <aside className="no-print hidden lg:block">
          <div className="sticky top-20 rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="mb-3 flex items-center gap-2 text-[12.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              <ShieldCheck className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <span>فهرست بندها</span>
            </div>
            <ul className="space-y-1 text-[12.5px]">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block rounded-lg px-2.5 py-1.5 leading-5 text-[#58516D] transition-colors hover:bg-[#F3EFFD] hover:text-[#4C1D95] dark:text-[#ABA4BE] dark:hover:bg-[#251E38] dark:hover:text-[#EDE9FE]"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Document Body */}
        <article className="min-w-0 rounded-2xl border border-[#E5E0F0] bg-white p-6 shadow-sm sm:p-9 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="mb-6 border-b border-[#EFEBF7] pb-6 dark:border-[#262236]">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
              <span>{doc.version}</span>
              <span aria-hidden="true">·</span>
              <span>آخرین به‌روزرسانی: {doc.updatedAt}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono text-[11.5px] text-[#7D7593] dark:text-[#9D95B4]">
                {doc.path}
              </span>
            </div>
            <h1 className="text-[clamp(1.45rem,2.4vw,2rem)] font-bold leading-snug text-[#171522] dark:text-[#F5F3FA]">
              {doc.title}
            </h1>
            <p className="mt-2 text-[14px] leading-7 text-[#5F5874] dark:text-[#A49DBB]">
              {doc.subtitle}
            </p>
            <div className="mt-4 rounded-xl border border-[#E5DDFB] bg-[#F7F4FE] p-4 text-[13.5px] leading-7 text-[#382366] dark:border-[#3A2D5C] dark:bg-[#221A38] dark:text-[#E5DCFA]">
              {doc.summary}
            </div>
          </div>

          <div className="space-y-8">
            {doc.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="mb-3 text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  {section.title}
                </h2>
                <div className="space-y-3 text-[14px] leading-8 text-[#3E3752] dark:text-[#D5D0E4]">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                  {section.bullets && (
                    <ul className="list-disc space-y-2 pr-5">
                      {section.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}
          </div>

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEBF7] pt-6 text-[12.5px] text-[#736B88] dark:border-[#262236] dark:text-[#9D95B4]">
            <span>دانورا | DANORA · مستندات رسمی و حقوقی ({doc.version})</span>
            <div className="flex flex-wrap items-center gap-4">
              {DOC_META.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateDoc(item.id)}
                  className={`hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] ${
                    item.id === docId ? 'font-bold text-[#6D28D9] dark:text-[#C4B5FD]' : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
