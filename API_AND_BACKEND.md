# معماری بک‌اند، مسیرهای API و زیرساخت سرور — دانورا | DANORA

> **DANORA Research Studio** — *جایی که دانش شکل می‌گیرد.*

سرور مرکزی پلتفرم **استودیو هوشمند پژوهش دانورا** در فایل `/server.ts` با فریم‌ورک Express.js و زبان TypeScript توسعه یافته است. در محیط توسعه (`npm run dev`) میدلورهای Vite مستقیماً به همین سرور متصل شده و در محیط تولید (`npm run build && npm run start`)، سرور کامپایل‌شده `server.js` تمامی درخواست‌های API و فایل‌های ایستای `dist/` را بر روی پورت ۳۰۰۰ میزبانی می‌کند.

---

## ۱. ساختار ماژول‌های سرور در ریشه پروژه

```
/
├── server.ts                 # نقطه ورود سرور Express، ثبت مسیرهای API، اتصال Vite و کشینگ
├── serverAuth.ts             # رمزنگاری scrypt، کوکی‌های HttpOnly، بررسی نشست‌ها و نقش‌ها
├── serverAdminStore.ts       # مخزن داده‌های مدیریت، کاربران، پلن‌ها، سفارش‌ها و درگاه انحصاری GapGPT
├── serverAdminMetrics.ts     # محاسبات آماری، شاخص‌های درآمدی و تحلیل مصرف
├── serverServiceDesk.ts      # تجمیع اطلاعات کاربری (نشست‌ها، فاکتورها، سهمیه‌ها)
├── serverAdminMetrics.test.ts # آزمون‌های واحد شاخص‌های داشبورد مدیریت
├── serverAdminStore.test.ts   # آزمون‌های واحد عملیات CRUD و اعتبارسنجی درگاه‌ها
└── serverServiceDesk.test.ts  # آزمون‌های واحد سرویس‌دسک و نشست‌ها
```

---

## ۲. مرجع کامل مسیرهای وب‌سرویس (REST API Reference)

### ۲.۱. احراز هویت، ثبت‌نام و مدیریت نشست‌ها (`/api/auth/*`)

| متد | مسیر | سطح دسترسی | بدنه درخواست (Request Body) | خروجی و توضیحات |
| :---: | --- | :---: | --- | --- |
| `GET` | `/api/auth/status` | عمومی | — | بررسی وضعیت کلی سیستم: `hasUsers`، `adminSetupRequired` و `authenticated` |
| `GET` | `/api/auth/captcha` | عمومی | — | تولید کد امنیتی گرافیکی یک‌بارمصرف SVG همراه با شناسه `captchaId` |
| `POST` | `/api/auth/register` | عمومی | `fullName`, `accountType`, `academicLevel`, `university`, `phone`, `username`, `password`, `captchaId`, `captchaCode`, `acceptedLegal` | ثبت‌نام کاربر جدید، اعتبارسنجی فیلدها و صدور کوکی امن نشست `chat_article_session` |
| `POST` | `/api/auth/login` | عمومی | `identifier` (نام کاربری یا ایمیل)، `password` | احراز هویت با الگوریتم مقاوم scrypt و برقراری نشست ورود |
| `GET` | `/api/auth/me` | لاگین‌شده | — | دریافت آبجکت کاربر جاری (`AuthUser`) جهت مقداردهی کلاینت |
| `PUT` | `/api/auth/profile` | لاگین‌شده | `fullName`, `academicLevel`, `university`, `fieldOfStudy`, `academicStatus`, `orcidId`, `studentId` | به‌روزرسانی مشخصات علمی و آکادمیک کاربر |
| `POST` | `/api/auth/logout` | لاگین‌شده | — | باطل‌سازی توکن فعال در سرور و پاک کردن کوکی در مرورگر |

---

### ۲.۲. فضای کاری و پیش‌نویس مقالات (`/api/workspace`)

| متد | مسیر | سطح دسترسی | خروجی و منطق |
| :---: | --- | :---: | --- |
| `GET` | `/api/workspace` | لاگین‌شده | بازیابی آخرین نسخه همگام‌شده فضای کاری کاربر (کتابخانه‌ها، چت‌ها، مجلات سفارشی و مهارت‌ها) |
| `PUT` | `/api/workspace` | لاگین‌شده | ذخیره‌سازی داده‌های فضای کاری با مکانیزم Debounced کلاینت در مسیر ایزوله فایل‌سیستم کاربر |

---

### ۲.۳. دستیار هوش مصنوعی و ارتباط جریانی (`/api/article/assist`)

- **متد**: `POST`
- **پروتکل ارتباطی**: **Server-Sent Events (SSE)**
- **سطح دسترسی**: لاگین‌شده (`requireAuth`)
- **بدنه درخواست**:
  ```json
  {
    "messages": [{ "role": "user", "content": "..." }],
    "modelId": "claude-sonnet-5-5",
    "journal": { "name": "Nature", "wordLimit": 4500 },
    "skills": ["skill-methodology", "skill-abstract"],
    "evaluationContext": {
      "scopeId": "empirical",
      "strictnessLevel": "rigorous",
      "reportingGuideline": "PRISMA 2020",
      "reviewerPersona": "methodologist"
    }
  }
  ```
- **فرآیند سرور**:
  1. بررسی دسترسی کاربر به سطح قدرت مدل انتخابی متناسب با پلن اشتراک فعال.
  2. بررسی سقف مصرف روزانه توکن و تعداد درخواست مجاز.
  3. تزریق قوانین مجله و پرامپت مهارت‌ها به دستورالعمل سیستم (System Instruction).
  4. ارسال درخواست از طریق ارتباط سرورمحور امن به لایه پردازش هوش مصنوعی.
  5. بازگرداندن توکن‌ها به صورت جریانی با فرمت `data: {"text": "..."}\n\n`.
  6. ثبت تعداد توکن‌های مصرف‌شده در دفترکل مصرف روزانه کاربر.

---

### ۲.۴. استعلام قیمت، وضعیت مدل‌ها و ارزیابی استنادها

| متد | مسیر | سطح دسترسی | توضیحات و منطق |
| :---: | --- | :---: | --- |
| `GET` | `/api/models/pricing` | عمومی | دریافت وضعیت زنده پایداری و تعرفه مدل‌های هوش مصنوعی؛ دارای **کش ۲۴ ساعته** سمت سرور جهت پایداری بالا |
| `POST` | `/api/citations/verify` | لاگین‌شده | استعلام صحت شناسه‌های DOI و انطباق با پایگاه رسمی CrossRef بدون ارسال متن کامل مقاله |
| `POST` | `/api/files/parse` | لاگین‌شده | استخراج امن متن از فایل‌های بارگذاری‌شده Word (`.docx`)، Excel (`.xlsx`) و متنی |
| `GET` | `/api/usage` | لاگین‌شده | استعلام وضعیت مصرف امروز، سقف توکن/درخواست، زمان بازنشانی و تاریخچه مصرف |

---

### ۲.۵. سرویس‌دسک شخصی کاربر (`/api/account/*`)

| متد | مسیر | سطح دسترسی | توضیحات |
| :---: | --- | :---: | --- |
| `GET` | `/api/account/service-desk` | لاگین‌شده | دریافت فهرست نشست‌های فعال با مشخصات دستگاه و سوابق کامل فاکتورهای خرید |
| `POST` | `/api/account/sessions/revoke-others` | لاگین‌شده | باطل‌سازی آنی تمامی نشست‌های باز دیگر کاربر به جز نشست جاری |
| `POST` | `/api/account/purchases` | لاگین‌شده | ثبت درخواست خرید یا ارتقای پلن اشتراک |

---

### ۲.۶. پرتال مدیریت کل سیستم (`/api/admin/*`)

تمامی این مسیرها مستلزم احراز نقش مدیر ارشد (`requireAdmin`) هستند:

- **مدیریت کاربران**:
  - `GET /api/admin/users`: جست‌وجو و لیست کاربران با صفحه‌بندی
  - `POST /api/admin/users`: تعریف کاربر جدید با سهمیه اختصاصی
  - `PUT /api/admin/users/:id`: تغییر نقش، وضعیت، سقف سهمیه یا مقطع
  - `DELETE /api/admin/users/:id`: حذف دائم حساب کاربری
  - `GET /api/admin/users/:id/dossier`: دریافت پرونده کامل کاربر
  - `POST /api/admin/users/:id/reset-usage`: بازنشانی مصرف روزانه
  - `POST /api/admin/users/:id/revoke-sessions`: ابطال اجباری نشست‌ها
- **مدیریت تجاری و مالی**:
  - `GET /api/admin/plans` و `POST /api/admin/plans`: تعریف و ویرایش پلن‌های اشتراک
  - `GET /api/admin/purchases`: پایش تمامی تراکنش‌های خرید
  - `PUT /api/admin/purchases/:id/status`: تغییر وضعیت فاکتور به تاییدشده یا لغو
  - `GET /api/admin/purchases/export.csv`: خروجی گزارش مالی با فرمت استاندارد CSV
- **زیرساخت و درگاه انحصاری GapGPT**:
  - `GET /api/admin/providers`: استعلام وضعیت اتصال به درگاه GapGPT
  - `PUT /api/admin/providers/gapgpt`: **پیکربندی انحصاری درگاه GapGPT** با متد نوشتن-فقط (Write-Only) و اعتبارسنجی URL
  - `PUT /api/admin/gateways/:id`: پیکربندی درگاه‌های پرداخت بانکی
  - `PUT /api/admin/platform/settings`: تنظیم حالت نگهداری و ضرایب مصرف مدل‌ها
  - `POST /api/admin/alerts`: انتشار بنر اعلان و هشدار عمومی برای همه کاربران

---

## ۳. اجرای آزمون‌های سرور

تست‌های ماژول‌های سرور با دستور زیر اجرا می‌شوند:

```bash
npx --yes tsx --test serverAdminMetrics.test.ts serverAdminStore.test.ts serverServiceDesk.test.ts
```
