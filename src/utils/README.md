# ابزارها، منطق محاسباتی خالص و تست‌های واحد (`/src/utils`) — دانورا | DANORA

> **DANORA Research Studio** — *جایی که دانش شکل می‌گیرد.*

پوشه `/src/utils` قلب تپنده منطق محاسباتی، اعتبارسنجی‌ها، تحلیل‌های آماری، مسیریابی و موتورهای پردازش متن پلتفرم **استودیو هوشمند پژوهش دانورا** است. تمامی ماژول‌های این بخش به صورت **توابع خالص (Pure Functions)** و بدون وابستگی مستقیم به DOM طراحی شده‌اند تا در هر دو محیط کلاینت و نود (تست‌های خودکار) به صورت قطعی و قابل پیش‌بینی اجرا شوند.

---

## ۱. فهرست کامل ماژول‌ها و فایل‌های تست واحد متناظر

| ماژول اصلی | فایل تست واحد (`node:test`) | مسئولیت محاسباتی و منطقی |
| --- | --- | --- |
| **`appRoutes.ts`** | `appRoutes.test.ts` | ثابت‌های رسمی هویت برند (`DANORA`، `DANORA Research Studio`، `استودیو هوشمند پژوهش دانورا`، شعار `جایی که دانش شکل می‌گیرد.`)، مسیرهای اختصاصی بخش‌ها (`/library`، `/journals`، `/evaluation` و...)، نام مستعارهای سازگار، تطبیق آدرس و تولید عنوان صفحه (`getDocumentTitle`) |
| **`articleLogic.ts`** | `articleLogic.test.ts` | پردازش ساختار مقاله، تفکیک فصول و بخش‌ها، محاسبه تعداد کلمات بدون کاراکترهای مارک‌داون، سنجش انطباق با سقف کلمات مجله، تجمیع بسته‌های مهارت و پاک‌سازی نام فایل‌های خروجی |
| **`articleAnalyzers.ts`** | `articleAnalyzers.test.ts` | موتور تحلیل علمی مقاله شامل شاخص خوانایی گانینگ فاگ، استخراج واژگان پرتکرار و اصطلاحات آکادمیک، بررسی جامعیت چکیده، ارزیابی ادعاها و درجه قطعیت، ویراستاری خطاهای املایی فارسی (`autoFixPersianOrthography`) و چک‌لیست ۴گانه ارسال (`core`, `scope`, `guideline`, `quality`) |
| **`evaluationConfig.ts`** | `evaluationConfig.test.ts` | موتور زیرساخت داوری و ارزیابی متن: ۱۴ نوع پژوهش در ۴ دسته، ۵ سطح سخت‌گیری کالیبره‌شده، ۹ استاندارد گزارش‌دهی علمی، ۵ رویکرد داور هوش مصنوعی، ۸ رشته علمی، ۹ کلید معیار، آستانه‌های عددی سفارشی، محاسبه شاخص سخت‌گیری (`estimateStrictnessScoreDelta`)، خلاصه‌سازی کانتکست پرامپت (`summarizeEvaluationPromptContext`) و ذخیره تحت کلید اختصاصی `chat_article_evaluation_settings_v2` |
| **`libraryPresets.ts`** | `libraryPresets.test.ts` | مدیریت کاتالوگ کتابخانه‌ها: ۶ نوع پژوهش (`LIBRARY_KINDS`)، ۶ تم رنگی آکادمیک (`LIBRARY_ACCENTS`)، ۶ قالب آماده (`LIBRARY_TEMPLATES`)، فیلتر و مرتب‌سازی با اولویت سنجاق‌شده‌ها (`filterAndSortLibraries`) و محاسبه شاخص‌های زنده آماری (`computeLibraryStats`) |
| **`usageAnalytics.ts`** | `usageAnalytics.test.ts` | تحلیل و تجسم داده‌های مصرف روزانه: شمارش معکوس بازنشانی سهمیه به وقت گرینویچ (`00:00 UTC`)، آهنگ مصرف و پیش‌بینی وضعیت پایان روز، توازن توکن‌های پرامپت و پاسخ، میانگین ۷ روزه، توزیع ساعتی، جدول کارایی مدل‌ها، فیلتر سوابق و خروجی CSV استاندارد با بایت مارک BOM سازگار با اکسل |
| **`citationValidator.ts`** | `citationValidator.test.ts` | اعتبارسنجی ساختار منابع علمی، اعتبارسنجی شناسه‌های رقومی اشیاء (**DOI**)، تشخیص منابع توهمی (Hallucinated Citations) و بررسی هم‌پوشانی ارجاعات درون‌متنی با کتاب‌نامه |
| **`citationTools.ts`** | `citationTools.test.ts` | فرمت‌بندی و تبدیل استنادها به استانداردهای بین‌المللی دانشگاهی (APA 7، IEEE، Vancouver، Chicago و Harvard) |
| **`modelRouter.ts`** | `modelRouter.test.ts` | مسیریابی هوشمند پرامپت به مناسب‌ترین مدل پردازشی بر اساس طول متن و حوزه، نگاشت شناسه‌های قدیمی مدل‌ها (`LEGACY_MODEL_MAP`) به مدل‌های مدرن فعال |
| **`subscriptionAccess.ts`** | `subscriptionAccess.test.ts` | بررسی دسترسی کاربر به مدل‌ها و قابلیت‌های پیشرفته بر اساس پلن فعال اشتراک و رتبه توانمندی مدل (سطح ۱ تا ۵) |
| **`authValidation.ts`** | `authValidation.test.ts` | اعتبارسنجی فیلدهای فرم ورود و ثبت‌نام سه‌مرحله‌ای، نرمال‌سازی شماره موبایل، ایمیل و کد ملی، ارزیابی مقاومت رمز عبور و سنجش شروط اخلاق پژوهش |
| **`authSession.ts`** | — | نگهداری امن توکن در حافظه موقت کلاینت (بدون ذخیره در localStorage) و تزریق هدرهای اعتبارسنجی `Authorization: Bearer` |
| **`exportArticle.ts`** | — | تولید و دانلود اسناد نهایی مقاله در فرمت‌های استاندارد Word (`.docx` با متادیتا و جهت‌دهی دوطرفه)، Markdown (`.md`) و متن ساده |
| **`fileUpload.ts`** | — | اعتبارسنجی نوع، پسوند و حجم فایل‌های پیوست پژوهشی و آماده‌سازی برای ارسال به موتور استخراج متن `/api/files/parse` |
| **`storage.ts`** | — | رابط امن برای خواندن و نوشتن در `localStorage` مرورگر با مدیریت نسخه‌های قدیمی و پاک‌سازی داده‌های منسوخ |

---

## ۲. راهنمای دستورات اجرای تست‌های خودکار

تمامی تست‌های واحد با فریم‌ورک بومی `node:test` و از طریق موتور سریع `tsx` اجرا می‌شوند. هیچ وابستگی به ابزارهای سنگین یا شبیه‌سازهای مرورگر در این لایه وجود ندارد:

```bash
# ۱. اجرای آزمون سیستم مسیریابی اختصاصی و عناوین صفحات
npx --yes tsx --test src/utils/appRoutes.test.ts

# ۲. اجرای آزمون موتور ارزیابی و سطوح سخت‌گیری
npx --yes tsx --test src/utils/evaluationConfig.test.ts

# ۳. اجرای آزمون تحلیلگرهای متن و چک‌لیست استانداردهای نشر
npx --yes tsx --test src/utils/articleAnalyzers.test.ts

# ۴. اجرای آزمون کاتالوگ کتابخانه‌ها و تم‌های رنگی
npx --yes tsx --test src/utils/libraryPresets.test.ts

# ۵. اجرای آزمون محاسبات مصرف روزانه و تولید خروجی CSV
npx --yes tsx --test src/utils/usageAnalytics.test.ts

# ۶. اجرای آزمون اعتبارسنجی احراز هویت و رمز عبور
npx --yes tsx --test src/utils/authValidation.test.ts

# ۷. اجرای یکپارچه تمامی ۱۱ فایل تست کلاینت
npx --yes tsx --test \
  src/utils/appRoutes.test.ts \
  src/utils/evaluationConfig.test.ts \
  src/utils/articleAnalyzers.test.ts \
  src/utils/libraryPresets.test.ts \
  src/utils/usageAnalytics.test.ts \
  src/utils/articleLogic.test.ts \
  src/utils/authValidation.test.ts \
  src/utils/citationTools.test.ts \
  src/utils/citationValidator.test.ts \
  src/utils/modelRouter.test.ts \
  src/utils/subscriptionAccess.test.ts
```

---

## ۳. اصول معماری و قراردادهای توسعه در `/src/utils`

1. **توابع بدون اثر جانبی (Zero Side-Effects)**: توابع محاسباتی نباید به وضعیت عمومی (Global State) یا آبجکت `window` متکی باشند؛ تمامی ورودی‌ها از طریق پارامترها و تمامی نتایج به عنوان خروجی بازگردانده می‌شوند.
2. **پشتیبانی کامل از کاراکترهای فارسی و یونیکد**: در تمام توابع پردازش متن، عبارات باقاعده (RegExp) و شمارش واژگان، کاراکترهای نیم‌فاصله (`\u200C`)، اعراب و حروف خاص الفبای فارسی به دقت پشتیبانی می‌شوند.
3. **تطبیق بلادرنگ تست‌ها**: در صورت افزودن یا اصلاح هر یک از توابع منطقی یا کاتالوگ‌ها، فایل تست واحد متناظر باید متناسب با آن به‌روزرسانی شده و با موفقیت کامل پاس شود.
