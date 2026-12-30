export type ResearchCategoryId =
  | 'articles'
  | 'academic_degrees'
  | 'reviews_clinical'
  | 'proposals_conference';

export type ResearchScopeType =
  | 'isi_paper'
  | 'domestic_paper'
  | 'dissertation'
  | 'masters_thesis'
  | 'conference_paper'
  | 'systematic_review'
  | 'meta_analysis'
  | 'narrative_review'
  | 'clinical_trial'
  | 'case_report'
  | 'qualitative_study'
  | 'short_communication'
  | 'research_proposal'
  | 'book_chapter';

export type StrictnessLevelId =
  | 'exploratory'
  | 'standard'
  | 'strict'
  | 'q1_scopus'
  | 'elite';

export type ReportingGuidelineId =
  | 'none'
  | 'imrad'
  | 'prisma'
  | 'consort'
  | 'strobe'
  | 'care'
  | 'srqr'
  | 'stard'
  | 'apa_jars';

export type EvaluationLanguage = 'fa' | 'en' | 'bilingual';

export type DigitStyle = 'persian' | 'latin' | 'flexible';

export type ReviewPersonaId =
  | 'constructive'
  | 'balanced'
  | 'editor_in_chief'
  | 'methodologist'
  | 'devil_advocate';

export type DisciplineId =
  | 'general'
  | 'medical'
  | 'engineering'
  | 'humanities'
  | 'management'
  | 'basic_sciences'
  | 'law_politics'
  | 'art_architecture';

export interface AuditCriteriaToggles {
  checkStructure: boolean;
  checkEthics: boolean;
  checkDataAvailability: boolean;
  checkLimitations: boolean;
  checkStatistics: boolean;
  checkOrthography: boolean;
  checkAbsoluteClaims: boolean;
  checkMixedDigits: boolean;
  checkReportingGuideline: boolean;
}

export interface EvaluationThresholds {
  minWordCount: number;
  maxWordCount: number;
  abstractMaxWords: number;
  maxWordsPerSentence: number;
  minKeywords: number;
  maxKeywords: number;
  minHedgingCount: number;
  maxInformalHits: number;
  maxAbsoluteClaims: number;
  readinessPassScore: number;
}

export interface EvaluationSettings {
  researchScope: ResearchScopeType;
  strictnessLevel: StrictnessLevelId;
  reportingGuideline: ReportingGuidelineId;
  language: EvaluationLanguage;
  digitStyle: DigitStyle;
  reviewPersona: ReviewPersonaId;
  discipline: DisciplineId;
  customNotes: string;
  thresholds: EvaluationThresholds;
  criteria: AuditCriteriaToggles;
  hasCustomThresholds: boolean;
}

export interface ScopeSpecificCheck {
  id: string;
  label: string;
  note: string;
  patternSource: string;
  critical?: boolean;
}

export interface ResearchScopeConfig {
  id: ResearchScopeType;
  category: ResearchCategoryId;
  label: string;
  shortLabel: string;
  badge: string;
  desc: string;
  defaultGuideline: ReportingGuidelineId;
  recommendedCitationStyle: string;
  defaultSections: string[];
  wordRange: { min: number; max: number };
  abstractLimit: number;
  keywordRange: { min: number; max: number };
  requiresStats: boolean;
  scopeChecks: ScopeSpecificCheck[];
}

export interface StrictnessLevelConfig {
  id: StrictnessLevelId;
  rank: number;
  label: string;
  shortLabel: string;
  badge: string;
  desc: string;
  tone: 'slate' | 'emerald' | 'violet' | 'amber' | 'rose';
  maxWordsPerSentence: number;
  informalPenaltyPerHit: number;
  lengthPenaltyScale: number;
  minHedgingCount: number;
  maxInformalHits: number;
  maxAbsoluteClaims: number;
  readinessPassScore: number;
  strictStructuredAbstract: boolean;
  requiresDataAvailabilityByDefault: boolean;
  requiresStatisticsByDefault: boolean;
}

export interface ReportingGuidelineConfig {
  id: ReportingGuidelineId;
  label: string;
  code: string;
  desc: string;
  applicableHint: string;
  requiredChecks: ScopeSpecificCheck[];
}

export interface ResearchCategoryConfig {
  id: ResearchCategoryId;
  label: string;
  desc: string;
}

export const EVALUATION_STORAGE_KEY = 'chat_article_evaluation_settings_v2';

export const RESEARCH_CATEGORIES: ResearchCategoryConfig[] = [
  { id: 'articles', label: 'مقالات علمی و ژورنالی', desc: 'ISI، Scopus، داخلی ISC و گزارش کوتاه' },
  { id: 'academic_degrees', label: 'تحصیلات تکمیلی و کتاب', desc: 'رساله دکتری، پایان‌نامه ارشد و فصل کتاب' },
  { id: 'reviews_clinical', label: 'مرورها و مطالعات بالینی', desc: 'مرور نظام‌مند، فراتحلیل، کارآزمایی و کیفی' },
  { id: 'proposals_conference', label: 'کنفرانس و طرح پژوهش', desc: 'مقاله کنفرانسی و پروپوزال اجرایی' },
];

export const RESEARCH_SCOPES: ResearchScopeConfig[] = [
  {
    id: 'isi_paper',
    category: 'articles',
    label: 'مقاله خارجی / ISI (Scopus)',
    shortLabel: 'ISI / Scopus',
    badge: 'بین‌المللی',
    desc: 'استاندارد ناشران بین‌المللی با ساختار IMRaD، شفافیت روش‌شناسی و ارجاع دقیق.',
    defaultGuideline: 'imrad',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'مرور ادبیات', 'روش‌شناسی', 'یافته‌ها', 'بحث و نتیجه‌گیری', 'منابع'],
    wordRange: { min: 3500, max: 8500 },
    abstractLimit: 250,
    keywordRange: { min: 4, max: 6 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-novelty',
        label: 'بیان صریح شکاف پژوهشی و نوآوری مقاله',
        note: 'برای قبولی در مجلات ISI باید تفاوت کار با مطالعات قبلی روشن باشد.',
        patternSource: 'شکاف\\s*پژوهش|نوآوری|دستاورد|research\\s*gap|novelty|contribution',
        critical: true,
      },
      {
        id: 'scope-discussion-compare',
        label: 'مقایسه یافته‌ها با مطالعات پیشین در بخش بحث',
        note: 'هم‌خوانی یا تعارض نتایج با ادبیات جهانی تحلیل شود.',
        patternSource: 'همسو|مطابقت|مغایرت|مطالعات\\s*پیشین|consistent\\s*with|previous\\s*stud|in\\s*line\\s*with',
      },
    ],
  },
  {
    id: 'domestic_paper',
    category: 'articles',
    label: 'مقاله علمی‌پژوهشی داخلی (ISC)',
    shortLabel: 'علمی داخلی',
    badge: 'وزارت علوم',
    desc: 'منطبق با آیین‌نامه نشریات علمی‌پژوهشی ایران، نگارش معیار فارسی و چکیده ساختارمند.',
    defaultGuideline: 'imrad',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'پیشینه پژوهش', 'روش تحقیق', 'یافته‌های پژوهش', 'بحث و نتیجه‌گیری', 'منابع'],
    wordRange: { min: 3000, max: 7500 },
    abstractLimit: 250,
    keywordRange: { min: 3, max: 6 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-extended-abstract',
        label: 'وجود چکیده انگلیسی یا معادل کلیدواژه‌ها',
        note: 'بیشتر مجلات علمی‌پژوهشی داخلی وجود Extended Abstract یا Abstract را الزامی می‌دانند.',
        patternSource: 'abstract|چکیده\\s*انگلیسی|keywords',
      },
      {
        id: 'scope-persian-terms',
        label: 'رعایت ساختار پیشینه و سوالات/فرضیات پژوهش',
        note: 'تفکیک روشن پیشینه داخلی/خارجی و اهداف مقاله ضروری است.',
        patternSource: 'پیشینه|فرضیه|سوال\\s*پژوهش|سؤال\\s*پژوهش|هدف\\s*پژوهش',
      },
    ],
  },
  {
    id: 'short_communication',
    category: 'articles',
    label: 'مقاله کوتاه / نامه به سردبیر',
    shortLabel: 'مقاله کوتاه',
    badge: 'Brief Report',
    desc: 'ارائه سریع یافته کلیدی یا دیدگاه علمی با ایجاز بالا و سقف کلمات فشرده.',
    defaultGuideline: 'imrad',
    recommendedCitationStyle: 'Vancouver',
    defaultSections: ['چکیده', 'مقدمه', 'روش و یافته‌ها', 'بحث کوتاه', 'منابع'],
    wordRange: { min: 800, max: 2500 },
    abstractLimit: 150,
    keywordRange: { min: 3, max: 5 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-concise-takeaway',
        label: 'بیان مستقیم پیام کلیدی در ابتدای متن',
        note: 'در مقالات کوتاه پیام اصلی باید بدون حاشیه‌پردازی منتقل شود.',
        patternSource: 'پیام\\s*اصلی|هدف\\s*این\\s*گزارش|یافته\\s*اصلی|key\\s*finding|main\\s*message',
      },
    ],
  },
  {
    id: 'dissertation',
    category: 'academic_degrees',
    label: 'رساله دکتری (PhD Dissertation)',
    shortLabel: 'رساله دکتری',
    badge: 'دکتری',
    desc: 'ممیزی جامع پنج‌فصلی با تمرکز بر مبانی نظری، استدلال اصیل، روش‌شناسی و اصالت علمی.',
    defaultGuideline: 'apa_jars',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'فصل اول', 'فصل دوم', 'فصل سوم', 'فصل چهارم', 'فصل پنجم', 'منابع', 'پیوست'],
    wordRange: { min: 15000, max: 60000 },
    abstractLimit: 350,
    keywordRange: { min: 5, max: 8 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-chapters',
        label: 'ساختار فصل‌بندی و چارچوب نظری منسجم',
        note: 'ذکر فصل‌ها، مدل مفهومی یا چارچوب نظری در رساله دکتری ضروری است.',
        patternSource: 'فصل\\s*(?:اول|دوم|سوم|چهارم|پنجم|[۱-۵1-5])|چارچوب\\s*نظری|مدل\\s*مفهومی|theoretical\\s*framework',
        critical: true,
      },
      {
        id: 'scope-validity-reliability',
        label: 'بررسی روایی، پایایی یا اعتبارسنجی ابزار پژوهش',
        note: 'اثبات کیفیت ابزار اندازه‌گیری برای جلسه دفاع حیاتی است.',
        patternSource: 'روایی|پایایی|آلفای\\s*کرونباخ|validity|reliability|cronbach',
        critical: true,
      },
      {
        id: 'scope-future-suggestions',
        label: 'پیشنهادهای کاربردی و پژوهشی برای مطالعات آتی',
        note: 'بخش پایانی رساله باید راهبردهای اجرایی و مسیرهای تحقیق بعدی را مشخص کند.',
        patternSource: 'پیشنهادهای\\s*کاربردی|پژوهش\\s*های\\s*آتی|پیشنهاد\\s*می\\s*شود|future\\s*research|recommendations',
      },
    ],
  },
  {
    id: 'masters_thesis',
    category: 'academic_degrees',
    label: 'پایان‌نامه کارشناسی ارشد',
    shortLabel: 'پایان‌نامه ارشد',
    badge: 'ارشد',
    desc: 'سنجش توازن میان ادبیات پژوهش، فرضیه‌ها، تحلیل داده‌ها و نتیجه‌گیری مطابق آیین‌نامه دانشگاه.',
    defaultGuideline: 'apa_jars',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'بیان مسئله', 'ادبیات و پیشینه', 'روش‌شناسی', 'تجزیه‌وتحلیل داده‌ها', 'نتیجه‌گیری و پیشنهادها', 'منابع'],
    wordRange: { min: 8000, max: 30000 },
    abstractLimit: 300,
    keywordRange: { min: 4, max: 7 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-hypothesis',
        label: 'بیان صریح اهداف، سوالات یا فرضیه‌های تحقیق',
        note: 'هم‌راستایی سوالات پژوهش با آزمون‌های فصل چهارم بررسی می‌شود.',
        patternSource: 'فرضیه|سوال\\s*تحقیق|سؤال\\s*پژوهش|اهداف\\s*تحقیق|hypothesis|research\\s*question',
        critical: true,
      },
      {
        id: 'scope-sample-tool',
        label: 'تعریف جامعه آماری، نمونه‌گیری و ابزار گردآوری',
        note: 'توضیح دقیق جامعه، روش نمونه‌گیری و ابزار الزامی است.',
        patternSource: 'جامعه\\s*آماری|نمونه\\s*گیری|پرسشنامه|ابزار\\s*گردآوری|sampling|questionnaire',
      },
    ],
  },
  {
    id: 'book_chapter',
    category: 'academic_degrees',
    label: 'فصل کتاب یا تک‌نگاری علمی',
    shortLabel: 'فصل کتاب',
    badge: 'Monograph',
    desc: 'ارزیابی پیوستگی روایی، عمق آموزشی، مثال‌های کاربردی و کیفیت ارجاعات مرجع.',
    defaultGuideline: 'none',
    recommendedCitationStyle: 'Chicago',
    defaultSections: ['مقدمه', 'مفاهیم پایه', 'تحلیل و مصادیق', 'جمع‌بندی', 'منابع'],
    wordRange: { min: 4000, max: 12000 },
    abstractLimit: 200,
    keywordRange: { min: 4, max: 8 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-chapter-objectives',
        label: 'ارائه اهداف یا جمع‌بندی آموزشی فصل',
        note: 'فصل کتاب علمی باید مخاطب را با نقشه مفهومی و جمع‌بندی مشخص همراه کند.',
        patternSource: 'جمع\\s*بندی|خلاصه\\s*فصل|اهداف\\s*فصل|chapter\\s*summary|learning\\s*objective',
      },
    ],
  },
  {
    id: 'systematic_review',
    category: 'reviews_clinical',
    label: 'مقاله مروری نظام‌مند (PRISMA)',
    shortLabel: 'مرور نظام‌مند',
    badge: 'PRISMA',
    desc: 'سنجش راهبرد جست‌وجو، پایگاه‌های اطلاعاتی، معیارهای ورود/خروج و ارزیابی کیفیت مطالعات.',
    defaultGuideline: 'prisma',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'روش جست‌وجو و غربالگری', 'یافته‌های سنتز', 'بحث و محدودیت‌ها', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 3500, max: 10000 },
    abstractLimit: 300,
    keywordRange: { min: 4, max: 7 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-search-strategy',
        label: 'شرح راهبرد جست‌وجو و پایگاه‌های اطلاعاتی',
        note: 'نام پایگاه‌ها (Scopus, PubMed, WoS و...) و کلیدواژه‌های جست‌وجو باید ذکر شود.',
        patternSource: 'scopus|pubmed|web\\s*of\\s*science|embase|sid|magiran|راهبرد\\s*جست|search\\s*strategy',
        critical: true,
      },
      {
        id: 'scope-inclusion',
        label: 'معیارهای ورود و خروج مطالعات (Inclusion/Exclusion)',
        note: 'شفافیت غربالگری شرط اصلی بازتولیدپذیری مرور نظام‌مند است.',
        patternSource: 'معیار\\s*ورود|معیار\\s*خروج|غربالگری|inclusion\\s*criteria|exclusion\\s*criteria|screening',
        critical: true,
      },
      {
        id: 'scope-rob',
        label: 'ارزیابی کیفیت یا خطر سوگیری (Risk of Bias)',
        note: 'استفاده از ابزارهایی مثل NOS، CASP، JBI یا RoB2 امتیاز کلیدی است.',
        patternSource: 'سوگیری|کیفیت\\s*مطالعات|risk\\s*of\\s*bias|jbi|casp|nos|rob\\s*2',
      },
    ],
  },
  {
    id: 'meta_analysis',
    category: 'reviews_clinical',
    label: 'فراتحلیل آماری (Meta-Analysis)',
    shortLabel: 'فراتحلیل',
    badge: 'Meta',
    desc: 'تمرکز ویژه بر اندازه اثر، ناهمگنی آماری (I²)، نمودار جنگلی و سوگیری انتشار.',
    defaultGuideline: 'prisma',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'روش جست‌وجو و تحلیل آماری', 'نتایج تجمیعی و ناهمگنی', 'بحث', 'منابع'],
    wordRange: { min: 3500, max: 9500 },
    abstractLimit: 300,
    keywordRange: { min: 4, max: 7 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-heterogeneity',
        label: 'گزارش ناهمگنی آماری (I² / Cochran Q) و اندازه اثر',
        note: 'بدون شاخص ناهمگنی و مدل تصادفی/ثابت، فراتحلیل کامل محسوب نمی‌شود.',
        patternSource: 'i2|i\\^2|ناهمگنی|heterogeneity|effect\\s*size|اندازه\\s*اثر|odds\\s*ratio|random[-\\s]effect',
        critical: true,
      },
      {
        id: 'scope-pub-bias',
        label: 'بررسی سوگیری انتشار (Egger / Funnel Plot)',
        note: 'ارزیابی عدم تقارن نمودار قیفی یا آزمون Egger/Begg توصیه می‌شود.',
        patternSource: 'funnel|egger|begg|نمودار\\s*قیفی|سوگیری\\s*انتشار|publication\\s*bias',
      },
    ],
  },
  {
    id: 'narrative_review',
    category: 'reviews_clinical',
    label: 'مقاله مروری روایی و انتقادی',
    shortLabel: 'مروری روایی',
    badge: 'Review',
    desc: 'بررسی تحلیلی، دسته‌بندی موضوعی و نقادانه تحولات علمی یک حوزه پژوهشی.',
    defaultGuideline: 'none',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'محورهای موضوعی و تحلیل ادبیات', 'چالش‌ها و چشم‌انداز آتی', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 3000, max: 9000 },
    abstractLimit: 250,
    keywordRange: { min: 4, max: 6 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-taxonomy',
        label: 'تحلیل انتقادی و دسته‌بندی موضوعی یافته‌ها',
        note: 'مرور روایی نباید صرفاً فهرست خلاصه‌های پراکنده باشد.',
        patternSource: 'دسته‌بندی|مقایسه\\s*رویکردها|چالش\\s*ها|چشم\\s*انداز|taxonomy|synthesis|critical\\s*review',
      },
    ],
  },
  {
    id: 'clinical_trial',
    category: 'reviews_clinical',
    label: 'کارآزمایی بالینی (CONSORT)',
    shortLabel: 'کارآزمایی بالینی',
    badge: 'CONSORT',
    desc: 'ممیزی سخت‌گیرانه تصادفی‌سازی، کورسازی، کد ثبت کارآزمایی و ایمنی/عوارض جانبی.',
    defaultGuideline: 'consort',
    recommendedCitationStyle: 'Vancouver',
    defaultSections: ['چکیده', 'مقدمه', 'روش‌ها و طراحی کارآزمایی', 'نتایج', 'بحث و عوارض جانبی', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 2500, max: 6000 },
    abstractLimit: 300,
    keywordRange: { min: 4, max: 6 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-randomization',
        label: 'گزارش تصادفی‌سازی و کورسازی گروه‌ها',
        note: 'در CONSORT توضیح تخصیص تصادفی و کورسازی الزامی است.',
        patternSource: 'تصادفی|کورسازی|گروه\\s*کنترل|randomiz|blinding|placebo|allocation',
        critical: true,
      },
      {
        id: 'scope-registration',
        label: 'کد ثبت کارآزمایی بالینی (IRCT / ClinicalTrials.gov)',
        note: 'اعلام شناسه ثبت عمومی و رضایت آگاهانه شرکت‌کنندگان ضروری است.',
        patternSource: 'irct|clinicaltrials\\.gov|رضایت\\s*آگاهانه|informed\\s*consent|trial\\s*registration',
        critical: true,
      },
    ],
  },
  {
    id: 'case_report',
    category: 'reviews_clinical',
    label: 'گزارش موردی (CARE)',
    shortLabel: 'گزارش موردی',
    badge: 'CARE',
    desc: 'مستندسازی دقیق سیر بالینی، تشخیص افتراقی، مداخله درمانی و پیگیری بیمار.',
    defaultGuideline: 'care',
    recommendedCitationStyle: 'Vancouver',
    defaultSections: ['چکیده', 'مقدمه', 'معرفی مورد', 'یافته‌های تشخیصی و درمان', 'بحث', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 1200, max: 3500 },
    abstractLimit: 200,
    keywordRange: { min: 3, max: 6 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-case-consent',
        label: 'ثبت رضایت آگاهانه بیمار برای انتشار گزارش مورد',
        note: 'حفظ محرمانگی و اخذ رضایت کتبی بیمار در استاندارد CARE الزامی است.',
        patternSource: 'رضایت\\s*آگاهانه|رضایت\\s*کتبی|informed\\s*consent|patient\\s*consent',
        critical: true,
      },
      {
        id: 'scope-followup',
        label: 'گزارش سیر پیگیری و پیامد درمانی (Follow-up)',
        note: 'نتیجه مداخله و وضعیت پیگیری پس از درمان باید بیان شود.',
        patternSource: 'پیگیری|پاسخ\\s*به\\s*درمان|بهبود|follow[-\\s]?up|outcome',
      },
    ],
  },
  {
    id: 'qualitative_study',
    category: 'reviews_clinical',
    label: 'پژوهش کیفی (SRQR / COREQ)',
    shortLabel: 'پژوهش کیفی',
    badge: 'SRQR',
    desc: 'بررسی اشباع نظری، روش کدگذاری، نقل‌قول مستقیم مشارکت‌کنندگان و قابلیت اعتماد (Trustworthiness).',
    defaultGuideline: 'srqr',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['چکیده', 'مقدمه', 'روش‌شناسی کیفی', 'یافته‌ها و مضامین', 'بحث', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 3500, max: 9000 },
    abstractLimit: 250,
    keywordRange: { min: 4, max: 6 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-saturation',
        label: 'توضیح اشباع نظری/داده‌ها و استراتژی کدگذاری',
        note: 'نحوه رسیدن به اشباع و استخراج مضامین/مقوله‌ها باید شفاف باشد.',
        patternSource: 'اشباع|کدگذاری|مضامین|تحلیل\\s*محتوا|saturation|coding|thematic|grounded\\s*theory',
        critical: true,
      },
      {
        id: 'scope-trustworthiness',
        label: 'معیارهای اعتمادپذیری یافته‌ها (لینکلن و گوبا)',
        note: 'بیان اعتبار، انتقال‌پذیری، اطمینان‌پذیری یا تاییدپذیری امتیاز اصلی پژوهش کیفی است.',
        patternSource: 'اعتمادپذیری|انتقال\\s*پذیری|تاییدپذیری|مثلث\\s*سازی|trustworthiness|credibility|triangulation',
      },
    ],
  },
  {
    id: 'conference_paper',
    category: 'proposals_conference',
    label: 'مقاله کنفرانسی (IEEE / ACM)',
    shortLabel: 'کنفرانسی',
    badge: 'IEEE/ACM',
    desc: 'ارائه متمرکز بر نوآوری فنی، آزمایش‌های مقایسه‌ای و رعایت فشردگی استاندارد کنفرانس.',
    defaultGuideline: 'imrad',
    recommendedCitationStyle: 'IEEE',
    defaultSections: ['چکیده', 'مقدمه', 'کارهای مرتبط', 'روش پیشنهادی', 'آزمایش‌ها و ارزیابی', 'نتیجه‌گیری', 'منابع'],
    wordRange: { min: 2000, max: 5500 },
    abstractLimit: 200,
    keywordRange: { min: 3, max: 6 },
    requiresStats: true,
    scopeChecks: [
      {
        id: 'scope-baseline-compare',
        label: 'مقایسه عددی با روش‌های پایه (Baseline)',
        note: 'ارزیابی فنی در کنفرانس‌ها بدون مقایسه با روش‌های رقیب پذیرفته نمی‌شود.',
        patternSource: 'مقایسه|روش\\s*پایه|معیار\\s*ارزیابی|baseline|benchmark|ablation|outperform',
        critical: true,
      },
      {
        id: 'scope-related-work',
        label: 'مرور مختصر کارهای مرتبط و وجه تمایز',
        note: 'بخش Related Work جایگاه علمی روش پیشنهادی را روشن می‌کند.',
        patternSource: 'کارهای\\s*مرتبط|پژوهش\\s*های\\s*مرتبط|related\\s*work|prior\\s*work',
      },
    ],
  },
  {
    id: 'research_proposal',
    category: 'proposals_conference',
    label: 'طرح تحقیقاتی / پروپوزال',
    shortLabel: 'پروپوزال',
    badge: 'Proposal',
    desc: 'ارزیابی بیان مسئله، ضرورت، اهداف و فرضیات، روش اجرا و زمان‌بندی/منابع مالی.',
    defaultGuideline: 'none',
    recommendedCitationStyle: 'APA 7th',
    defaultSections: ['بیان مسئله', 'اهمیت و ضرورت', 'مرور ادبیات', 'اهداف و فرضیات', 'روش‌شناسی', 'زمان‌بندی اجرا', 'منابع'],
    wordRange: { min: 2000, max: 7000 },
    abstractLimit: 200,
    keywordRange: { min: 3, max: 6 },
    requiresStats: false,
    scopeChecks: [
      {
        id: 'scope-problem-statement',
        label: 'وضوح بیان مسئله و اهمیت/ضرورت اجرای طرح',
        note: 'چرایی انجام پژوهش و خلأ موجود باید قانع‌کننده باشد.',
        patternSource: 'بیان\\s*مسئله|ضرورت|اهمیت|problem\\s*statement|rationale',
        critical: true,
      },
      {
        id: 'scope-timeline-budget',
        label: 'وجود جدول زمان‌بندی (گانت) یا برآورد هزینه/منابع',
        note: 'تحقق‌پذیری اجرایی پروپوزال با زمان‌بندی و برآورد منابع ارزیابی می‌شود.',
        patternSource: 'زمان\\s*بندی|گانت|بودجه|برآورد\\s*هزینه|مراحل\\s*اجرا|timeline|gantt|budget',
      },
      {
        id: 'scope-proposal-goals',
        label: 'اهداف کلی، جزئی و فرضیه‌ها/سوالات قابل آزمون',
        note: 'تفکیک اهداف و فرضیه‌های عملیاتی شفافیت داوری را بالا می‌برد.',
        patternSource: 'هدف\\s*کلی|اهداف\\s*جزئی|فرضیه|سوال\\s*پژوهش|objective|hypothesis',
        critical: true,
      },
    ],
  },
];

export const STRICTNESS_LEVELS: StrictnessLevelConfig[] = [
  {
    id: 'exploratory',
    rank: 1,
    label: 'اکتشافی / پیش‌نویس اولیه',
    shortLabel: 'پیش‌نویس',
    badge: 'سطح ۱',
    desc: 'مناسب مراحل ایده‌پردازی و نگارش اولیه با آستانه‌های منعطف تا جریان نوشتن متوقف نشود.',
    tone: 'slate',
    maxWordsPerSentence: 44,
    informalPenaltyPerHit: 3,
    lengthPenaltyScale: 0.5,
    minHedgingCount: 0,
    maxInformalHits: 6,
    maxAbsoluteClaims: 5,
    readinessPassScore: 55,
    strictStructuredAbstract: false,
    requiresDataAvailabilityByDefault: false,
    requiresStatisticsByDefault: false,
  },
  {
    id: 'standard',
    rank: 2,
    label: 'استاندارد دانشگاهی',
    shortLabel: 'استاندارد',
    badge: 'سطح ۲',
    desc: 'تعادل حرفه‌ای میان خوانایی، لحن علمی و انطباق ساختار؛ مناسب تکالیف و نشریات علمی عمومی.',
    tone: 'emerald',
    maxWordsPerSentence: 36,
    informalPenaltyPerHit: 6,
    lengthPenaltyScale: 1,
    minHedgingCount: 1,
    maxInformalHits: 2,
    maxAbsoluteClaims: 3,
    readinessPassScore: 70,
    strictStructuredAbstract: false,
    requiresDataAvailabilityByDefault: false,
    requiresStatisticsByDefault: true,
  },
  {
    id: 'strict',
    rank: 3,
    label: 'سخت‌گیرانه (ISI / ISC)',
    shortLabel: 'سخت‌گیرانه',
    badge: 'سطح ۳',
    desc: 'ممیزی دقیق لحن، جملات بلند، ساختار چکیده و رعایت استانداردهای داوری نشریات معتبر.',
    tone: 'violet',
    maxWordsPerSentence: 30,
    informalPenaltyPerHit: 9,
    lengthPenaltyScale: 1.25,
    minHedgingCount: 2,
    maxInformalHits: 0,
    maxAbsoluteClaims: 1,
    readinessPassScore: 80,
    strictStructuredAbstract: true,
    requiresDataAvailabilityByDefault: true,
    requiresStatisticsByDefault: true,
  },
  {
    id: 'q1_scopus',
    rank: 4,
    label: 'ممیزی Q1 / Scopus',
    shortLabel: 'Q1 / Scopus',
    badge: 'سطح ۴',
    desc: 'استاندارد مجلات تراز اول بین‌المللی با حساسیت بالا روی آمار، محدودیت‌ها و شفافیت داده‌ها.',
    tone: 'amber',
    maxWordsPerSentence: 26,
    informalPenaltyPerHit: 12,
    lengthPenaltyScale: 1.5,
    minHedgingCount: 3,
    maxInformalHits: 0,
    maxAbsoluteClaims: 0,
    readinessPassScore: 88,
    strictStructuredAbstract: true,
    requiresDataAvailabilityByDefault: true,
    requiresStatisticsByDefault: true,
  },
  {
    id: 'elite',
    rank: 5,
    label: 'نخبه و داوری نهایی (Elite)',
    shortLabel: 'نخبه',
    badge: 'سطح ۵',
    desc: 'سخت‌گیرانه‌ترین سطح ممیزی بدون اغماض در نگارش، ادعاهای مطلق، استدلال و کامل‌بودن چک‌لیست.',
    tone: 'rose',
    maxWordsPerSentence: 23,
    informalPenaltyPerHit: 15,
    lengthPenaltyScale: 1.75,
    minHedgingCount: 4,
    maxInformalHits: 0,
    maxAbsoluteClaims: 0,
    readinessPassScore: 95,
    strictStructuredAbstract: true,
    requiresDataAvailabilityByDefault: true,
    requiresStatisticsByDefault: true,
  },
];

export const REPORTING_GUIDELINES: ReportingGuidelineConfig[] = [
  {
    id: 'none',
    label: 'بدون استاندارد گزارش‌دهی خاص',
    code: 'عمومی',
    desc: 'ارزیابی تنها بر اساس معیارهای نوع پژوهش و مجله هدف انجام می‌شود.',
    applicableHint: 'مناسب یادداشت‌ها، فصول کتاب و پیش‌نویس‌های آزاد',
    requiredChecks: [],
  },
  {
    id: 'imrad',
    label: 'ساختار کلاسیک IMRaD',
    code: 'IMRaD',
    desc: 'توالی استاندارد مقدمه، روش‌ها، یافته‌ها و بحث برای مقالات اصیل علمی.',
    applicableHint: 'مقالات ISI، ISC، کنفرانسی و گزارش کوتاه',
    requiredChecks: [
      {
        id: 'guide-imrad-methods',
        label: 'تفکیک واضح بخش روش‌شناسی (Methods) و یافته‌ها (Results)',
        note: 'در IMRaD داده‌های خام و روش نباید با تفسیر بخش بحث آمیخته شوند.',
        patternSource: '(?:روش|متد|method)[\\s\\S]{0,4000}(?:یافته|نتایج|result)',
      },
    ],
  },
  {
    id: 'prisma',
    label: 'استاندارد PRISMA 2020',
    code: 'PRISMA',
    desc: 'راهنمای بین‌المللی گزارش‌دهی مقالات مرور نظام‌مند و فراتحلیل.',
    applicableHint: 'مرور نظام‌مند و فراتحلیل',
    requiredChecks: [
      {
        id: 'guide-prisma-flow',
        label: 'اشاره به نمودار یا فرآیند غربالگری PRISMA',
        note: 'تعداد مقالات بازیابی‌شده، حذف‌شده و نهایی باید مستند شود.',
        patternSource: 'prisma|نمودار\\s*جریان|flow\\s*diagram|تعداد\\s*مطالعات\\s*نهایی',
        critical: true,
      },
    ],
  },
  {
    id: 'consort',
    label: 'استاندارد CONSORT 2010',
    code: 'CONSORT',
    desc: 'استاندارد طلایی گزارش‌دهی کارآزمایی‌های بالینی تصادفی‌شده (RCT).',
    applicableHint: 'کارآزمایی بالینی',
    requiredChecks: [
      {
        id: 'guide-consort-arms',
        label: 'گزارش مشخصات گروه‌های مداخله و کنترل و ریزش نمونه',
        note: 'شفافیت ریزش شرکت‌کنندگان (Drop-out / Attrition) الزامی است.',
        patternSource: 'مداخله|کنترل|ریزش|attrition|drop[-\\s]?out|intention[-\\s]to[-\\s]treat',
        critical: true,
      },
    ],
  },
  {
    id: 'strobe',
    label: 'استاندارد STROBE',
    code: 'STROBE',
    desc: 'راهنمای گزارش‌دهی مطالعات مشاهده‌ای (هم‌گروهی، مورد-شاهدی و مقطعی).',
    applicableHint: 'پژوهش‌های اپیدمیولوژیک و مشاهده‌ای',
    requiredChecks: [
      {
        id: 'guide-strobe-confounders',
        label: 'اشاره به متغیرهای مخدوش‌گر یا تعدیل آماری',
        note: 'مدیریت مخدوش‌گرها در مطالعات مشاهده‌ای برای اعتبار علمی ضروری است.',
        patternSource: 'مخدوش|confounder|confounding|تعدیل\\s*شده|adjusted',
      },
    ],
  },
  {
    id: 'care',
    label: 'استاندارد CARE',
    code: 'CARE',
    desc: 'چارچوب ۱۳گانه برای گزارش‌دهی استاندارد کیس‌ریپورت‌های پزشکی.',
    applicableHint: 'گزارش موردی',
    requiredChecks: [
      {
        id: 'guide-care-timeline',
        label: 'ارائه خط زمانی (Timeline) رویدادهای بالینی و درمانی',
        note: 'توالی زمانی علائم، تشخیص، درمان و پیامد بیمار مشخص باشد.',
        patternSource: 'خط\\s*زمانی|گاه\\s*شمار|timeline|سیر\\s*بالینی',
      },
    ],
  },
  {
    id: 'srqr',
    label: 'استاندارد SRQR / COREQ',
    code: 'SRQR',
    desc: 'راهنمای جامع شفافیت روش‌شناسی و بازتاب‌پذیری در پژوهش‌های کیفی.',
    applicableHint: 'پژوهش کیفی',
    requiredChecks: [
      {
        id: 'guide-srqr-quotes',
        label: 'ارائه شواهد مستقیم یا نقل‌قول از مشارکت‌کنندگان',
        note: 'اتصال مضامین به داده‌های خام مصاحبه/مشاهده اعتبار تحلیل را افزایش می‌دهد.',
        patternSource: 'مشارکت\\s*کننده|مصاحبه\\s*شونده|نقل\\s*قول|participant|interviewee|quote',
      },
    ],
  },
  {
    id: 'stard',
    label: 'استاندارد STARD 2015',
    code: 'STARD',
    desc: 'چارچوب گزارش‌دهی مطالعات دقت تشخیصی (حساسیت، ویژگی، ROC/AUC).',
    applicableHint: 'مطالعات تشخیصی و یادگیری ماشین پزشکی',
    requiredChecks: [
      {
        id: 'guide-stard-metrics',
        label: 'گزارش معیارهای دقت تشخیصی (حساسیت، ویژگی، AUC)',
        note: 'مقایسه با استاندارد طلایی (Reference Standard) الزامی است.',
        patternSource: 'حساسیت|ویژگی|sensitivity|specificity|auc|roc|reference\\s*standard',
      },
    ],
  },
  {
    id: 'apa_jars',
    label: 'استاندارد APA JARS',
    code: 'JARS',
    desc: 'راهنمای انجمن روان‌شناسی آمریکا برای مقالات کمی، کیفی و ترکیبی.',
    applicableHint: 'علوم انسانی، روان‌شناسی، مدیریت، رساله و پایان‌نامه',
    requiredChecks: [
      {
        id: 'guide-jars-power',
        label: 'توضیح منطق حجم نمونه یا توان آماری پژوهش',
        note: 'توجیه تعداد شرکت‌کنندگان/آزمودنی‌ها جزو الزامات اصلی JARS است.',
        patternSource: 'توان\\s*آماری|حجم\\s*نمونه|کوکران|مورگان|g\\*?power|sample\\s*size|power\\s*analysis',
      },
    ],
  },
];

export const REVIEW_PERSONAS: Array<{
  id: ReviewPersonaId;
  label: string;
  desc: string;
}> = [
  {
    id: 'constructive',
    label: 'مربی سازنده',
    desc: 'بازخورد انگیزشی، راهکارهای گام‌به‌گام و تمرکز بر ارتقای متن.',
  },
  {
    id: 'balanced',
    label: 'داور همتای متوازن',
    desc: 'ترکیب منصفانه نقاط قوت، کاستی‌های روش‌شناسی و پیشنهاد اصلاح.',
  },
  {
    id: 'editor_in_chief',
    label: 'سردبیر مجله (Desk Review)',
    desc: 'تصمیم‌گیری سریع درباره تناسب دامنه، نوآوری و کیفیت ظاهری پیش از ارسال به داور.',
  },
  {
    id: 'methodologist',
    label: 'متخصص روش‌شناسی و آمار',
    desc: 'ذربین روی طراحی پژوهش، حجم نمونه، آزمون‌های آماری و سوگیری‌ها.',
  },
  {
    id: 'devil_advocate',
    label: 'داور منتقد سخت‌گیر',
    desc: 'به چالش کشیدن تمام فرضیات و ادعاها برای آماده شدن پیش از سخت‌ترین داوری‌ها.',
  },
];

export const DISCIPLINE_PRESETS: Array<{
  id: DisciplineId;
  label: string;
}> = [
  { id: 'general', label: 'عمومی / میان‌رشته‌ای' },
  { id: 'medical', label: 'پزشکی، سلامت و زیست‌پزشکی' },
  { id: 'engineering', label: 'مهندسی، فنی و علوم کامپیوتر' },
  { id: 'humanities', label: 'علوم انسانی، اجتماعی و تربیتی' },
  { id: 'management', label: 'مدیریت، اقتصاد و بازرگانی' },
  { id: 'basic_sciences', label: 'علوم پایه (فیزیک، شیمی، ریاضی)' },
  { id: 'law_politics', label: 'حقوق و علوم سیاسی' },
  { id: 'art_architecture', label: 'هنر و معماری' },
];

export function getResearchScopeConfig(id: ResearchScopeType): ResearchScopeConfig {
  return RESEARCH_SCOPES.find((s) => s.id === id) || RESEARCH_SCOPES[0];
}

export function getStrictnessConfig(id: StrictnessLevelId): StrictnessLevelConfig {
  return STRICTNESS_LEVELS.find((l) => l.id === id) || STRICTNESS_LEVELS[2];
}

export function getReportingGuidelineConfig(id: ReportingGuidelineId): ReportingGuidelineConfig {
  return REPORTING_GUIDELINES.find((g) => g.id === id) || REPORTING_GUIDELINES[0];
}

export function buildDefaultEvaluationSettings(
  scopeId: ResearchScopeType = 'isi_paper',
  strictnessId: StrictnessLevelId = 'strict',
): EvaluationSettings {
  const scope = getResearchScopeConfig(scopeId);
  const strictness = getStrictnessConfig(strictnessId);

  return {
    researchScope: scope.id,
    strictnessLevel: strictness.id,
    reportingGuideline: scope.defaultGuideline,
    language: scope.id === 'domestic_paper' || scope.id === 'masters_thesis' ? 'fa' : 'bilingual',
    digitStyle: scope.id === 'domestic_paper' ? 'persian' : 'flexible',
    reviewPersona: strictness.rank >= 4 ? 'devil_advocate' : strictness.rank <= 1 ? 'constructive' : 'balanced',
    discipline: 'general',
    customNotes: '',
    thresholds: {
      minWordCount: scope.wordRange.min,
      maxWordCount: scope.wordRange.max,
      abstractMaxWords: scope.abstractLimit,
      maxWordsPerSentence: strictness.maxWordsPerSentence,
      minKeywords: scope.keywordRange.min,
      maxKeywords: scope.keywordRange.max,
      minHedgingCount: strictness.minHedgingCount,
      maxInformalHits: strictness.maxInformalHits,
      maxAbsoluteClaims: strictness.maxAbsoluteClaims,
      readinessPassScore: strictness.readinessPassScore,
    },
    criteria: {
      checkStructure: true,
      checkEthics: scope.category !== 'proposals_conference' || strictness.rank >= 3,
      checkDataAvailability: strictness.requiresDataAvailabilityByDefault && scope.requiresStats,
      checkLimitations: strictness.rank >= 2,
      checkStatistics: scope.requiresStats && strictness.requiresStatisticsByDefault,
      checkOrthography: true,
      checkAbsoluteClaims: strictness.rank >= 2,
      checkMixedDigits: strictness.rank >= 2,
      checkReportingGuideline: scope.defaultGuideline !== 'none',
    },
    hasCustomThresholds: false,
  };
}

export function applyScopeAndStrictnessPreset(
  current: EvaluationSettings,
  nextScope: ResearchScopeType,
  nextStrictness: StrictnessLevelId,
): EvaluationSettings {
  const fresh = buildDefaultEvaluationSettings(nextScope, nextStrictness);
  return {
    ...fresh,
    language: current.language,
    digitStyle: current.digitStyle,
    discipline: current.discipline,
    customNotes: current.customNotes,
    reviewPersona:
      nextStrictness !== current.strictnessLevel ? fresh.reviewPersona : current.reviewPersona,
    hasCustomThresholds: false,
  };
}

export function countActiveCriteria(criteria: AuditCriteriaToggles): number {
  return Object.values(criteria).filter(Boolean).length;
}

export function estimateStrictnessScoreDelta(settings: EvaluationSettings): number {
  const strictness = getStrictnessConfig(settings.strictnessLevel);
  const activeCount = countActiveCriteria(settings.criteria);
  const baseFromRank = strictness.rank * 15; // 15..75
  const criteriaBoost = Math.round((activeCount / 9) * 18); // 0..18
  const sentenceTightness = settings.thresholds.maxWordsPerSentence <= 24 ? 7 : settings.thresholds.maxWordsPerSentence <= 30 ? 4 : 0;
  return Math.min(100, Math.max(10, baseFromRank + criteriaBoost + sentenceTightness));
}

export function summarizeEvaluationPromptContext(settings: EvaluationSettings): string {
  const scope = getResearchScopeConfig(settings.researchScope);
  const strictness = getStrictnessConfig(settings.strictnessLevel);
  const guideline = getReportingGuidelineConfig(settings.reportingGuideline);
  const persona = REVIEW_PERSONAS.find((p) => p.id === settings.reviewPersona);
  const discipline = DISCIPLINE_PRESETS.find((d) => d.id === settings.discipline);
  const langLabel =
    settings.language === 'fa' ? 'فارسی' : settings.language === 'en' ? 'انگلیسی' : 'دوزبانه (فارسی/انگلیسی)';
  const digitLabel =
    settings.digitStyle === 'persian' ? 'ارقام فارسی یکنواخت' : settings.digitStyle === 'latin' ? 'ارقام لاتین یکنواخت' : 'هماهنگ با زبان هر بخش';

  const lines = [
    `نوع پژوهش هدف: ${scope.label}`,
    `سطح سخت‌گیری ارزیابی: ${strictness.label} (${strictness.badge})`,
    `رویکرد داور: ${persona?.label || 'متوازن'}`,
    `حوزه علمی: ${discipline?.label || 'عمومی'}`,
    `استاندارد گزارش‌دهی: ${guideline.label}`,
    `زبان خروجی و ارقام: ${langLabel} / ${digitLabel}`,
    `آستانه‌ها: حداکثر ${settings.thresholds.maxWordsPerSentence} واژه در جمله، چکیده حداکثر ${settings.thresholds.abstractMaxWords} واژه، حجم هدف ${settings.thresholds.minWordCount} تا ${settings.thresholds.maxWordCount} واژه، نمره قبولی چک‌لیست ${settings.thresholds.readinessPassScore}٪`,
  ];
  if (settings.customNotes.trim()) {
    lines.push(`تاکیدات اختصاصی پژوهشگر: ${settings.customNotes.trim().slice(0, 400)}`);
  }
  return lines.join('\n');
}

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeEvaluationSettings(raw: unknown): EvaluationSettings {
  const fallback = buildDefaultEvaluationSettings('isi_paper', 'strict');
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<EvaluationSettings>;

  const scopeValid = RESEARCH_SCOPES.some((s) => s.id === obj.researchScope)
    ? (obj.researchScope as ResearchScopeType)
    : fallback.researchScope;
  const strictValid = STRICTNESS_LEVELS.some((l) => l.id === obj.strictnessLevel)
    ? (obj.strictnessLevel as StrictnessLevelId)
    : fallback.strictnessLevel;
  const base = buildDefaultEvaluationSettings(scopeValid, strictValid);

  const guidelineValid = REPORTING_GUIDELINES.some((g) => g.id === obj.reportingGuideline)
    ? (obj.reportingGuideline as ReportingGuidelineId)
    : base.reportingGuideline;
  const languageValid: EvaluationLanguage =
    obj.language === 'fa' || obj.language === 'en' || obj.language === 'bilingual'
      ? obj.language
      : base.language;
  const digitValid: DigitStyle =
    obj.digitStyle === 'persian' || obj.digitStyle === 'latin' || obj.digitStyle === 'flexible'
      ? obj.digitStyle
      : base.digitStyle;
  const personaValid = REVIEW_PERSONAS.some((p) => p.id === obj.reviewPersona)
    ? (obj.reviewPersona as ReviewPersonaId)
    : base.reviewPersona;
  const disciplineValid = DISCIPLINE_PRESETS.some((d) => d.id === obj.discipline)
    ? (obj.discipline as DisciplineId)
    : base.discipline;

  const t = (obj.thresholds || {}) as Partial<EvaluationThresholds>;
  const minWordCount = clampNumber(t.minWordCount, base.thresholds.minWordCount, 100, 100000);
  const maxWordCount = Math.max(
    minWordCount + 200,
    clampNumber(t.maxWordCount, base.thresholds.maxWordCount, 300, 200000),
  );
  const minKeywords = clampNumber(t.minKeywords, base.thresholds.minKeywords, 1, 10);
  const maxKeywords = Math.max(
    minKeywords,
    clampNumber(t.maxKeywords, base.thresholds.maxKeywords, 2, 15),
  );

  const c = (obj.criteria || {}) as Partial<AuditCriteriaToggles>;
  return {
    researchScope: scopeValid,
    strictnessLevel: strictValid,
    reportingGuideline: guidelineValid,
    language: languageValid,
    digitStyle: digitValid,
    reviewPersona: personaValid,
    discipline: disciplineValid,
    customNotes: typeof obj.customNotes === 'string' ? obj.customNotes.slice(0, 600) : '',
    thresholds: {
      minWordCount,
      maxWordCount,
      abstractMaxWords: clampNumber(t.abstractMaxWords, base.thresholds.abstractMaxWords, 50, 1000),
      maxWordsPerSentence: clampNumber(t.maxWordsPerSentence, base.thresholds.maxWordsPerSentence, 12, 80),
      minKeywords,
      maxKeywords,
      minHedgingCount: clampNumber(t.minHedgingCount, base.thresholds.minHedgingCount, 0, 20),
      maxInformalHits: clampNumber(t.maxInformalHits, base.thresholds.maxInformalHits, 0, 20),
      maxAbsoluteClaims: clampNumber(t.maxAbsoluteClaims, base.thresholds.maxAbsoluteClaims, 0, 20),
      readinessPassScore: clampNumber(t.readinessPassScore, base.thresholds.readinessPassScore, 30, 100),
    },
    criteria: {
      checkStructure: typeof c.checkStructure === 'boolean' ? c.checkStructure : base.criteria.checkStructure,
      checkEthics: typeof c.checkEthics === 'boolean' ? c.checkEthics : base.criteria.checkEthics,
      checkDataAvailability:
        typeof c.checkDataAvailability === 'boolean'
          ? c.checkDataAvailability
          : base.criteria.checkDataAvailability,
      checkLimitations: typeof c.checkLimitations === 'boolean' ? c.checkLimitations : base.criteria.checkLimitations,
      checkStatistics: typeof c.checkStatistics === 'boolean' ? c.checkStatistics : base.criteria.checkStatistics,
      checkOrthography: typeof c.checkOrthography === 'boolean' ? c.checkOrthography : base.criteria.checkOrthography,
      checkAbsoluteClaims:
        typeof c.checkAbsoluteClaims === 'boolean' ? c.checkAbsoluteClaims : base.criteria.checkAbsoluteClaims,
      checkMixedDigits: typeof c.checkMixedDigits === 'boolean' ? c.checkMixedDigits : base.criteria.checkMixedDigits,
      checkReportingGuideline:
        typeof c.checkReportingGuideline === 'boolean'
          ? c.checkReportingGuideline
          : base.criteria.checkReportingGuideline,
    },
    hasCustomThresholds: Boolean(obj.hasCustomThresholds),
  };
}

export function loadEvaluationSettings(): EvaluationSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return buildDefaultEvaluationSettings('isi_paper', 'strict');
    }
    const raw = window.localStorage.getItem(EVALUATION_STORAGE_KEY);
    if (!raw) return buildDefaultEvaluationSettings('isi_paper', 'strict');
    return sanitizeEvaluationSettings(JSON.parse(raw));
  } catch {
    return buildDefaultEvaluationSettings('isi_paper', 'strict');
  }
}

export function saveEvaluationSettings(settings: EvaluationSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(EVALUATION_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
