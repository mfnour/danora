import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AccountType,
  ActiveUserAlert,
  AuthUserSubscriptionSummary,
  ChatApiProviderConfig,
  ModelTierId,
  PaymentGatewayConfig,
  PlatformControlSettings,
  PublicPlatformConfig,
  PurchaseRecord,
  PurchaseStatus,
  SubscriptionPlan,
  UserAlertRule,
  UserSubscriptionRecord,
} from './src/types.ts';

export const GAPGPT_BASE_URL = 'https://api.gapgpt.ir/v1';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const ADMIN_CONFIG_FILE = path.resolve(DATA_DIR, 'admin-config.json');
const ADMIN_SECRETS_FILE = path.resolve(DATA_DIR, 'admin-secrets.json');
const ADMIN_VAULT_KEY_FILE = path.resolve(DATA_DIR, '.admin-vault.key');

const KNOWN_MODEL_IDS: ModelTierId[] = [
  'gpt-6-3-astra',
  'claude-opus-5-5',
  'claude-fable-5-2',
  'gemini-flash',
  'gemini-3.8-flash',
  'gemini-helium',
  'gemini-3.1-pro-preview',
  'gemini-4-argon',
  'gemini-4-carbon',
  'grok-4.7',
  'qwen3.8-flash',
  'kimi-3',
  'glm-5.4',
  'deepseek-v4-pro',
  'deepseek-v4.1-flash',
  'gpt-6-2-sol',
  'claude-sonnet-5-5',
  'gpt-6-1-terra',
  'gpt-6-luna',
  'gapgpt-gemma-26b-a4b',
  'claude-haiku-5-5',
  'deepseek-v4-1-flash',
];

const MODEL_POWER_RANK_SERVER: Record<string, 1 | 2 | 3 | 4 | 5> = {
  'gemini-flash': 1,
  'gemini-3.8-flash': 2,
  'gemini-helium': 3,
  'gemini-3.1-pro-preview': 4,
  'gpt-flash-nano': 1,
  'deepseek-v4-1-flash': 2,
  'claude-haiku-5-5': 2,
  'gpt-6-luna': 2,
  'gapgpt-gemma-26b-a4b': 1,
  'deepseek-v4-pro': 3,
  'gpt-6-1-terra': 3,
  'claude-sonnet-5-5': 4,
  'gemini-4-argon': 4,
  'gemini-4-carbon': 4,
  'grok-4.7': 4,
  'qwen3.8-flash': 2,
  'kimi-3': 4,
  'glm-5.4': 3,
  'deepseek-v4.1-flash': 2,
  'gpt-6-2-sol': 4,
  'claude-opus-5-5': 5,
  'claude-fable-5-2': 5,
  'gpt-6-3-astra': 5,
};

export function getModelPowerRankServer(modelId: string): 1 | 2 | 3 | 4 | 5 {
  return MODEL_POWER_RANK_SERVER[modelId] || 4;
}

type ProviderId = ChatApiProviderConfig['id'];
type GatewayId = PaymentGatewayConfig['id'];

interface StoredProviderMeta {
  id: ProviderId;
  name: string;
  label: string;
  baseUrl: string;
  enabled: boolean;
  isDefault: boolean;
  priority: number;
  notes: string;
  updatedAt: string;
}

interface StoredGatewayMeta {
  id: GatewayId;
  name: string;
  enabled: boolean;
  sandbox: boolean;
  callbackPath: string;
  commissionPct: number;
  minAmountToman: number;
  notes: string;
  updatedAt: string;
}

export interface AdminConfigStore {
  plansCatalogVersion?: number;
  platform: PlatformControlSettings;
  plans: SubscriptionPlan[];
  subscriptions: UserSubscriptionRecord[];
  purchases: PurchaseRecord[];
  providers: StoredProviderMeta[];
  gateways: StoredGatewayMeta[];
  alerts: UserAlertRule[];
}

interface EncryptedSecretsStore {
  providers: Partial<Record<ProviderId, string>>;
  gateways: Partial<Record<GatewayId, { merchant?: string; webhook?: string }>>;
}

function assertConfinedFile(filePath: string): void {
  const base = path.resolve(process.cwd());
  if (!DATA_DIR.startsWith(base + path.sep) || !filePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid admin store path configuration.');
  }
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function writeAtomic(filePath: string, data: unknown): void {
  assertConfinedFile(filePath);
  ensureDataDir();
  const tmpFile = path.resolve(
    DATA_DIR,
    `${path.basename(filePath)}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  assertConfinedFile(tmpFile);
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function getVaultKey(): Buffer {
  const envSecret = process.env.ADMIN_VAULT_SECRET?.trim();
  if (envSecret) {
    return crypto.createHash('sha256').update(envSecret, 'utf8').digest();
  }
  assertConfinedFile(ADMIN_VAULT_KEY_FILE);
  ensureDataDir();
  if (fs.existsSync(ADMIN_VAULT_KEY_FILE)) {
    const raw = fs.readFileSync(ADMIN_VAULT_KEY_FILE, 'utf8').trim();
    const buf = Buffer.from(raw, 'hex');
    if (buf.length === 32) return buf;
  }
  const fresh = crypto.randomBytes(32);
  fs.writeFileSync(ADMIN_VAULT_KEY_FILE, fresh.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  return fresh;
}

export function encryptSecret(plaintext: string, keyOverride?: Buffer): string {
  const key = keyOverride || getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string, keyOverride?: Buffer): string | null {
  try {
    const parts = String(payload || '').split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') return null;
    const key = keyOverride || getVaultKey();
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const ciphertext = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function maskSecretValue(secret: string): string {
  const clean = String(secret || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '::' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) return true;
  return false;
}

export function validateHttpsProviderUrl(
  rawUrl: string,
): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'نشانی Base URL نمی‌تواند خالی باشد.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'فرمت نشانی اینترنتی Base URL معتبر نیست.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'نشانی سرویس هوش مصنوعی باید با پروتکل امن https:// آغاز شود.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'نشانی نباید شامل نام کاربری یا رمز عبور باشد.' };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, error: 'استفاده از نشانی‌های محلی یا شبکه داخلی در تنظیمات ارائه‌دهنده مجاز نیست.' };
  }
  return { ok: true, normalized: parsed.toString().replace(/\/+$/, '') };
}

function defaultPlatformSettings(): PlatformControlSettings {
  return {
    maintenanceMode: false,
    maintenanceMessage: 'استودیو هوشمند پژوهش دانورا (DANORA) موقتاً در حال به‌روزرسانی زیرساخت است. لطفاً دقایقی دیگر مراجعه کنید.',
    allowRegistration: true,
    requireLegalAcceptance: true,
    defaultAccountQuotaTokens: 60000,
    defaultAccountQuotaRequests: 100,
    quotaWarningThresholdPct: 80,
    autoAlertQuotaWarning: true,
    vatPercentage: 10,
    invoicePrefix: 'CA-INV',
    disabledModels: [],
    modelMultipliers: {},
  };
}

function defaultPlans(): SubscriptionPlan[] {
  const baseDate = new Date('2026-01-01T00:00:00.000Z').toISOString();
  return [
    {
      id: 'plan-student-free',
      name: 'پایه دانشجویی',
      badgeLabel: 'اشتراک رایگان',
      tierCode: 'free',
      targetAudience: 'student',
      description: 'مناسب تکالیف کلاسی، خلاصه‌سازی منابع و نگارش اولیه مقالات دانشجویی',
      priceToman: 0,
      billingCycle: 'monthly',
      dailyTokenLimit: 60000,
      dailyRequestLimit: 100,
      allowedPowerRank: 3,
      maxLibraries: 2,
      maxActiveSkills: 3,
      maxSnapshotsPerChat: 3,
      features: [
        'سقف روزانه ۶۰٬۰۰۰ توکن و ۱۰۰ پیام تحلیلی',
        'دسترسی به ۷ مدل استاندارد و اقتصادی (تا سطح متوسط ۲.۰)',
        'حداکثر ۲ کتابخانه شخصی، ۳ مهارت فعال هم‌زمان و ۳ نسخه تاریخچه',
        'ارزیاب استناد CrossRef و ابزار تحلیل ساختار مقاله',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-student-pro',
      name: 'پرو دانشجویی (پایان‌نامه)',
      badgeLabel: 'پرو دانشجویی',
      tierCode: 'pro',
      targetAudience: 'student',
      description: 'تعرفه اقتصادی ویژه دانشجویان کارشناسی، ارشد و دکتری برای تدوین پایان‌نامه و مقاله کلاسی',
      priceToman: 190000,
      billingCycle: 'monthly',
      dailyTokenLimit: 250000,
      dailyRequestLimit: 300,
      allowedPowerRank: 4,
      maxLibraries: 10,
      maxActiveSkills: 7,
      maxSnapshotsPerChat: 25,
      recommended: true,
      features: [
        'سقف روزانه ۲۵۰٬۰۰۰ توکن و ۳۰۰ پیام روزانه',
        'دسترسی به ۱۰ مدل تخصصی (شامل Sonnet-5.5، Argon و GPT-6.2-Sol)',
        'آپلود و تحلیل مستقیم PDF، Word (.docx) و جداول اکسل',
        'خروجی استناد BibTeX / RIS و تا ۱۰ کتابخانه تخصصی',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-student-phd',
      name: 'پژوهشی دکتری و ISI',
      badgeLabel: 'پژوهشی دکتری',
      tierCode: 'elite',
      targetAudience: 'student',
      description: 'ظرفیت کامل برای دانشجویان دکتری، نگارش مقالات بین‌المللی Q1 و شبیه‌سازی داوری سخت‌گیرانه',
      priceToman: 360000,
      billingCycle: 'monthly',
      dailyTokenLimit: 500000,
      dailyRequestLimit: 500,
      allowedPowerRank: 5,
      maxLibraries: 25,
      maxActiveSkills: 20,
      maxSnapshotsPerChat: 100,
      features: [
        'سقف روزانه ۵۰۰٬۰۰۰ توکن و ۵۰۰ درخواست',
        'دسترسی کامل به تمام ۱۲ مدل (شامل Claude Opus-5.5 و GPT-6.3-Astra)',
        'دستیار داوری همتای AI، نگارش بخش‌به‌بخش و بازنویسی لحن آکادمیک',
        'حداکثر ۲۵ کتابخانه، ۲۰ مهارت فعال و بایگانی گسترده نسخه‌ها',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-researcher-free',
      name: 'پژوهشگر پایه',
      badgeLabel: 'اشتراک رایگان',
      tierCode: 'free',
      targetAudience: 'researcher',
      description: 'نقطه شروع ویژه اعضای هیئت علمی و پژوهشگران برای ارزیابی سریع و ویراستاری اولیه',
      priceToman: 0,
      billingCycle: 'monthly',
      dailyTokenLimit: 80000,
      dailyRequestLimit: 120,
      allowedPowerRank: 3,
      maxLibraries: 3,
      maxActiveSkills: 4,
      maxSnapshotsPerChat: 5,
      features: [
        'سقف روزانه ۸۰٬۰۰۰ توکن و ۱۲۰ پیام تحلیلی (بیش از پایه دانشجویی)',
        'دسترسی به ۷ مدل استاندارد و اقتصادی (تا سطح متوسط ۲.۰)',
        'اعتبارسنجی آنلاین DOI در پایگاه CrossRef و بررسی سبک نگارش',
        'حداکثر ۳ کتابخانه پروژه‌ای و ۴ مهارت فعال هم‌زمان',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-researcher-pro',
      name: 'پژوهشگر Q1',
      badgeLabel: 'پژوهشگر Q1',
      tierCode: 'pro',
      targetAudience: 'researcher',
      description: 'طراحی‌شده برای نویسندگان مقالات Q1/ISI، پاسخ‌گویی به داوران و تحلیل داده‌های چندرشته‌ای',
      priceToman: 590000,
      billingCycle: 'monthly',
      dailyTokenLimit: 650000,
      dailyRequestLimit: 650,
      allowedPowerRank: 5,
      maxLibraries: 50,
      maxActiveSkills: 25,
      maxSnapshotsPerChat: 150,
      features: [
        'سقف روزانه ۶۵۰٬۰۰۰ توکن و ۶۵۰ درخواست',
        'دسترسی به مدل‌های مرجع مجاز در سقف بودجه از جمله Opus-5.5 و GPT-6.3-Astra',
        'ماژول شبیه‌سازی داور #2 و تدوین نامه پاسخ به داوران (Response Letter)',
        'تحلیل پیوست‌های حجیم PDF و اکسل با ۵۰ کتابخانه تخصصی',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-faculty-elite',
      name: 'ویژه هیئت علمی و سردبیر',
      badgeLabel: 'هیئت علمی',
      tierCode: 'elite',
      targetAudience: 'researcher',
      description: 'بالاترین سطح انفرادی برای اساتید راهنما، سردبیران مجلات و پروژه‌های گرنت و داوری هم‌زمان',
      priceToman: 980000,
      billingCycle: 'monthly',
      dailyTokenLimit: 1200000,
      dailyRequestLimit: 1200,
      allowedPowerRank: 5,
      maxLibraries: 100,
      maxActiveSkills: 50,
      maxSnapshotsPerChat: 300,
      recommended: true,
      features: [
        'سقف روزانه ۱٬۲۰۰٬۰۰۰ توکن و ۱٬۲۰۰ درخواست با اولویت صف',
        'دسترسی کامل به تمام ۱۲ مدل تحلیلی و داوری فوق‌پیشرفته (سطح ۴.۰)',
        'ابزارهای ارزیابی پایان‌نامه دانشجویان، گرنت‌نویسی و ممیزی مجلات',
        '۱۰۰ کتابخانه پژوهشی و ذخیره گسترده تاریخچه نسخه‌ها',
      ],
      active: true,
      createdAt: baseDate,
    },
    {
      id: 'plan-institution-lab',
      name: 'آزمایشگاه و گروه پژوهشی',
      badgeLabel: 'گروه پژوهشی',
      tierCode: 'team',
      targetAudience: 'institution',
      description: 'سهمیه سازمانی سه‌ماهه با ظرفیت بالا ویژه هسته‌های پژوهشی، دپارتمان‌ها و تیم‌های نویسندگی',
      priceToman: 1490000,
      billingCycle: 'quarterly',
      dailyTokenLimit: 1800000,
      dailyRequestLimit: 1800,
      allowedPowerRank: 5,
      maxLibraries: 200,
      maxActiveSkills: 100,
      maxSnapshotsPerChat: 500,
      features: [
        'سقف روزانه ۱٬۸۰۰٬۰۰۰ توکن و ۱٬۸۰۰ درخواست در دوره فصلی',
        'صدور فاکتور رسمی سازمانی جهت ارائه به معاونت پژوهشی دانشگاه',
        'دسترسی به مدل‌های مجاز، قالب‌های مجلات و مهارت‌ها در سقف بودجه و سهمیه',
      ],
      active: true,
      createdAt: baseDate,
    },
  ];
}

function defaultProviders(): StoredProviderMeta[] {
  const now = new Date('2026-01-01T00:00:00.000Z').toISOString();
  return [
    {
      id: 'gapgpt',
      name: 'GapGPT Gateway',
      label: 'درگاه یکپارچه مدل‌های هوش مصنوعی',
      baseUrl: GAPGPT_BASE_URL,
      enabled: true,
      isDefault: true,
      priority: 1,
      notes:
        'کلید API این درگاه برای دسترسی یکپارچه به تمام مدل‌های هوش مصنوعی در خزانه امن سرور نگهداری می‌شود یا از متغیر محیطی GAPGPT_API_KEY خوانده می‌شود.',
      updatedAt: now,
    },
  ];
}

function defaultGateways(): StoredGatewayMeta[] {
  const now = new Date('2026-01-01T00:00:00.000Z').toISOString();
  return [
    {
      id: 'zarinpal',
      name: 'زرین‌پال (ZarinPal)',
      enabled: true,
      sandbox: true,
      callbackPath: '/api/payments/callback/zarinpal',
      commissionPct: 1,
      minAmountToman: 10000,
      notes: 'درگاه شتابی پیش‌فرض برای پرداخت اشتراک‌های ریالی/تومانی.',
      updatedAt: now,
    },
    {
      id: 'zibal',
      name: 'زیبال (Zibal)',
      enabled: false,
      sandbox: true,
      callbackPath: '/api/payments/callback/zibal',
      commissionPct: 1,
      minAmountToman: 10000,
      notes: 'درگاه پرداخت آنلاین شتابی با پشتیبانی از تسویه سریع.',
      updatedAt: now,
    },
    {
      id: 'idpay',
      name: 'آیدی‌پی (IDPay)',
      enabled: false,
      sandbox: true,
      callbackPath: '/api/payments/callback/idpay',
      commissionPct: 1,
      minAmountToman: 10000,
      notes: 'درگاه پرداخت مناسب پذیرنده‌های حقیقی و حقوقی.',
      updatedAt: now,
    },
    {
      id: 'payping',
      name: 'پی‌پینگ (PayPing)',
      enabled: false,
      sandbox: true,
      callbackPath: '/api/payments/callback/payping',
      commissionPct: 1,
      minAmountToman: 10000,
      notes: 'لینک پرداخت سریع برای فاکتورهای سازمانی.',
      updatedAt: now,
    },
    {
      id: 'stripe',
      name: 'Stripe (بین‌المللی)',
      enabled: false,
      sandbox: true,
      callbackPath: '/api/payments/callback/stripe',
      commissionPct: 2.9,
      minAmountToman: 50000,
      notes: 'پشتیبانی از پرداخت‌های ارزی بین‌المللی پژوهشگران خارج از کشور.',
      updatedAt: now,
    },
  ];
}

const PLANS_CATALOG_VERSION = 2;

function defaultAdminConfig(): AdminConfigStore {
  return {
    plansCatalogVersion: PLANS_CATALOG_VERSION,
    platform: defaultPlatformSettings(),
    plans: defaultPlans(),
    subscriptions: [],
    purchases: [],
    providers: defaultProviders(),
    gateways: defaultGateways(),
    alerts: [],
  };
}

function mergeCatalogV2(existingPlans: SubscriptionPlan[] | undefined, v2Defaults: SubscriptionPlan[]): SubscriptionPlan[] {
  if (!Array.isArray(existingPlans) || existingPlans.length === 0) {
    return v2Defaults;
  }
  const v2ById = new Map(v2Defaults.map((p) => [p.id, p]));
  const existingIds = new Set(existingPlans.map((p) => p.id));
  const customPlans = existingPlans.filter((p) => !v2ById.has(p.id));
  // For built-in plans, apply v2 rich catalog when migrating from v1 (keeping active state if custom-toggled)
  const existingMap = new Map(existingPlans.map((p) => [p.id, p]));
  const upgradedDefaults = v2Defaults.map((def) => {
    const prev = existingMap.get(def.id);
    if (!prev) return def;
    return {
      ...def,
      active: typeof prev.active === 'boolean' ? prev.active : def.active,
    };
  });
  return [...upgradedDefaults, ...customPlans.filter((c) => !existingIds.has(c.id) || !v2ById.has(c.id))];
}

export function readAdminConfig(): AdminConfigStore {
  assertConfinedFile(ADMIN_CONFIG_FILE);
  const defaults = defaultAdminConfig();
  try {
    if (!fs.existsSync(ADMIN_CONFIG_FILE)) return defaults;
    const raw = JSON.parse(fs.readFileSync(ADMIN_CONFIG_FILE, 'utf8')) as Partial<AdminConfigStore>;
    const rawPlatform = (raw.platform || {}) as Partial<PlatformControlSettings>;
    const platform: PlatformControlSettings = {
      ...defaults.platform,
      ...rawPlatform,
      disabledModels: Array.isArray(rawPlatform.disabledModels)
        ? rawPlatform.disabledModels.filter((m): m is ModelTierId => KNOWN_MODEL_IDS.includes(m))
        : [],
      modelMultipliers:
        rawPlatform.modelMultipliers && typeof rawPlatform.modelMultipliers === 'object'
          ? rawPlatform.modelMultipliers
          : {},
    };
    const plans =
      raw.plansCatalogVersion === PLANS_CATALOG_VERSION && Array.isArray(raw.plans) && raw.plans.length > 0
        ? raw.plans
        : mergeCatalogV2(raw.plans, defaults.plans);
    return {
      plansCatalogVersion: PLANS_CATALOG_VERSION,
      platform,
      plans,
      subscriptions: Array.isArray(raw.subscriptions) ? raw.subscriptions : [],
      purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
      providers: (() => {
        const defGapgpt = defaults.providers[0];
        const existingGapgpt = Array.isArray(raw.providers)
          ? raw.providers.find((p) => p.id === 'gapgpt')
          : undefined;
        if (!existingGapgpt) return defaults.providers;
        return [
          {
            ...defGapgpt,
            ...existingGapgpt,
            baseUrl: existingGapgpt.baseUrl?.replace(/\/+$/, '') === 'https://api.gapgpt.app/v1'
              ? GAPGPT_BASE_URL
              : existingGapgpt.baseUrl || GAPGPT_BASE_URL,
            id: 'gapgpt',
            isDefault: true,
            priority: 1,
          },
        ];
      })(),
      gateways:
        Array.isArray(raw.gateways) && raw.gateways.length > 0 ? raw.gateways : defaults.gateways,
      alerts: Array.isArray(raw.alerts) ? raw.alerts : [],
    };
  } catch {
    return defaults;
  }
}

function writeAdminConfig(next: AdminConfigStore): void {
  writeAtomic(ADMIN_CONFIG_FILE, next);
}

function readSecretsStore(): EncryptedSecretsStore {
  assertConfinedFile(ADMIN_SECRETS_FILE);
  try {
    if (!fs.existsSync(ADMIN_SECRETS_FILE)) {
      return { providers: {}, gateways: {} };
    }
    const raw = JSON.parse(fs.readFileSync(ADMIN_SECRETS_FILE, 'utf8')) as Partial<EncryptedSecretsStore>;
    return {
      providers: raw.providers && typeof raw.providers === 'object' ? raw.providers : {},
      gateways: raw.gateways && typeof raw.gateways === 'object' ? raw.gateways : {},
    };
  } catch {
    return { providers: {}, gateways: {} };
  }
}

function writeSecretsStore(next: EncryptedSecretsStore): void {
  writeAtomic(ADMIN_SECRETS_FILE, next);
}

function getEnvProviderKey(id: ProviderId): string {
  if (id === 'gapgpt') {
    return process.env.GAPGPT_API_KEY?.trim() || '';
  }
  return '';
}

function getEnvGatewaySecrets(id: GatewayId): { merchant: string; webhook: string } {
  switch (id) {
    case 'zarinpal':
      return {
        merchant: process.env.ZARINPAL_MERCHANT_ID?.trim() || '',
        webhook: process.env.ZARINPAL_WEBHOOK_SECRET?.trim() || '',
      };
    case 'zibal':
      return {
        merchant: process.env.ZIBAL_MERCHANT_ID?.trim() || '',
        webhook: process.env.ZIBAL_WEBHOOK_SECRET?.trim() || '',
      };
    case 'idpay':
      return {
        merchant: process.env.IDPAY_API_KEY?.trim() || '',
        webhook: process.env.IDPAY_WEBHOOK_SECRET?.trim() || '',
      };
    case 'payping':
      return {
        merchant: process.env.PAYPING_TOKEN?.trim() || '',
        webhook: process.env.PAYPING_WEBHOOK_SECRET?.trim() || '',
      };
    case 'stripe':
      return {
        merchant: process.env.STRIPE_SECRET_KEY?.trim() || '',
        webhook: process.env.STRIPE_WEBHOOK_SECRET?.trim() || '',
      };
  }
}

function readProviderVaultKey(secrets: EncryptedSecretsStore, id: ProviderId): string | null {
  const encrypted = secrets.providers[id];
  return encrypted ? decryptSecret(encrypted) : null;
}

export function getGapGptApiKey(): string {
  return readProviderVaultKey(readSecretsStore(), 'gapgpt') || getEnvProviderKey('gapgpt');
}

export function getChatProvidersPublic(): ChatApiProviderConfig[] {
  const cfg = readAdminConfig();
  const secrets = readSecretsStore();
  return cfg.providers
    .slice()
    .sort((a, b) => a.priority - b.priority)
    .map((p) => {
      const vaultPlain = readProviderVaultKey(secrets, p.id);
      const envPlain = getEnvProviderKey(p.id);
      const effectivePlain = vaultPlain || envPlain || '';
      const secretSource: 'vault' | 'env' | 'none' = vaultPlain
        ? 'vault'
        : envPlain
          ? 'env'
          : 'none';
      return {
        ...p,
        hasSecret: Boolean(effectivePlain),
        secretMasked: maskSecretValue(effectivePlain),
        secretSource,
      };
    });
}

export function getPaymentGatewaysPublic(): PaymentGatewayConfig[] {
  const cfg = readAdminConfig();
  const secrets = readSecretsStore();
  return cfg.gateways.map((g) => {
    const vaultGw = secrets.gateways[g.id] || {};
    const vaultMerchant = vaultGw.merchant ? decryptSecret(vaultGw.merchant) : null;
    const vaultWebhook = vaultGw.webhook ? decryptSecret(vaultGw.webhook) : null;
    const envGw = getEnvGatewaySecrets(g.id);
    const effectiveMerchant = vaultMerchant || envGw.merchant || '';
    const effectiveWebhook = vaultWebhook || envGw.webhook || '';
    const secretSource: 'vault' | 'env' | 'none' =
      vaultMerchant || vaultWebhook
        ? 'vault'
        : envGw.merchant || envGw.webhook
          ? 'env'
          : 'none';
    return {
      ...g,
      hasMerchantSecret: Boolean(effectiveMerchant),
      merchantMasked: maskSecretValue(effectiveMerchant),
      hasWebhookSecret: Boolean(effectiveWebhook),
      webhookMasked: maskSecretValue(effectiveWebhook),
      secretSource,
    };
  });
}

export function updatePlatformControlSettings(
  patch: Partial<PlatformControlSettings>,
): PlatformControlSettings {
  const cfg = readAdminConfig();
  const cur = cfg.platform;
  const nextMultipliers: Record<string, number> = { ...cur.modelMultipliers };
  if (patch.modelMultipliers && typeof patch.modelMultipliers === 'object') {
    for (const [k, v] of Object.entries(patch.modelMultipliers)) {
      if (!KNOWN_MODEL_IDS.includes(k as ModelTierId)) continue;
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0.25 && num <= 10) {
        nextMultipliers[k] = Math.round(num * 100) / 100;
      }
    }
  }
  const next: PlatformControlSettings = {
    maintenanceMode:
      typeof patch.maintenanceMode === 'boolean' ? patch.maintenanceMode : cur.maintenanceMode,
    maintenanceMessage:
      typeof patch.maintenanceMessage === 'string' && patch.maintenanceMessage.trim()
        ? patch.maintenanceMessage.trim().slice(0, 400)
        : cur.maintenanceMessage,
    allowRegistration:
      typeof patch.allowRegistration === 'boolean' ? patch.allowRegistration : cur.allowRegistration,
    requireLegalAcceptance:
      typeof patch.requireLegalAcceptance === 'boolean'
        ? patch.requireLegalAcceptance
        : cur.requireLegalAcceptance,
    defaultAccountQuotaTokens:
      typeof patch.defaultAccountQuotaTokens === 'number' &&
      Number.isFinite(patch.defaultAccountQuotaTokens)
        ? Math.max(1000, Math.min(50_000_000, Math.floor(patch.defaultAccountQuotaTokens)))
        : cur.defaultAccountQuotaTokens,
    defaultAccountQuotaRequests:
      typeof patch.defaultAccountQuotaRequests === 'number' &&
      Number.isFinite(patch.defaultAccountQuotaRequests)
        ? Math.max(1, Math.min(100_000, Math.floor(patch.defaultAccountQuotaRequests)))
        : cur.defaultAccountQuotaRequests,
    quotaWarningThresholdPct:
      typeof patch.quotaWarningThresholdPct === 'number' &&
      Number.isFinite(patch.quotaWarningThresholdPct)
        ? Math.max(10, Math.min(99, Math.floor(patch.quotaWarningThresholdPct)))
        : cur.quotaWarningThresholdPct,
    autoAlertQuotaWarning:
      typeof patch.autoAlertQuotaWarning === 'boolean'
        ? patch.autoAlertQuotaWarning
        : cur.autoAlertQuotaWarning,
    vatPercentage:
      typeof patch.vatPercentage === 'number' && Number.isFinite(patch.vatPercentage)
        ? Math.max(0, Math.min(50, Math.round(patch.vatPercentage * 10) / 10))
        : cur.vatPercentage,
    invoicePrefix:
      typeof patch.invoicePrefix === 'string' && patch.invoicePrefix.trim()
        ? patch.invoicePrefix.trim().slice(0, 20)
        : cur.invoicePrefix,
    disabledModels: Array.isArray(patch.disabledModels)
      ? patch.disabledModels.filter((m): m is ModelTierId => KNOWN_MODEL_IDS.includes(m))
      : cur.disabledModels,
    modelMultipliers: nextMultipliers,
  };
  writeAdminConfig({ ...cfg, platform: next });
  return next;
}

export function getPublicPlatformConfig(): PublicPlatformConfig {
  const cfg = readAdminConfig();
  return {
    maintenanceMode: cfg.platform.maintenanceMode,
    maintenanceMessage: cfg.platform.maintenanceMessage,
    allowRegistration: cfg.platform.allowRegistration,
    disabledModels: cfg.platform.disabledModels,
    modelMultipliers: cfg.platform.modelMultipliers,
    quotaWarningThresholdPct: cfg.platform.quotaWarningThresholdPct,
    plans: cfg.plans.filter((p) => p.active),
  };
}

export function isModelDisabledByAdmin(modelId: string): boolean {
  const cfg = readAdminConfig();
  return cfg.platform.disabledModels.includes(modelId as ModelTierId);
}

export function getEffectiveModelMultiplier(modelId: string, clientFallback: number): number {
  const cfg = readAdminConfig();
  const override = cfg.platform.modelMultipliers[modelId];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return override;
  }
  return Number.isFinite(clientFallback) && clientFallback > 0 && clientFallback <= 10
    ? clientFallback
    : 1;
}

export function resolveActiveSubscriptionForUser(
  userId: string,
  subscriptions?: UserSubscriptionRecord[],
  plans?: SubscriptionPlan[],
  nowMs: number = Date.now(),
): { subscription: UserSubscriptionRecord | null; plan: SubscriptionPlan | null } {
  const cfg = subscriptions && plans ? null : readAdminConfig();
  const subList = subscriptions || cfg!.subscriptions;
  const planList = plans || cfg!.plans;
  const sub = subList.find((s) => s.userId === userId) || null;
  if (!sub) return { subscription: null, plan: null };
  if (sub.status !== 'active' && sub.status !== 'trial') {
    return { subscription: sub, plan: null };
  }
  const exp = new Date(sub.expiresAt).getTime();
  if (Number.isFinite(exp) && exp < nowMs) {
    return { subscription: { ...sub, status: 'expired' }, plan: null };
  }
  const plan = planList.find((p) => p.id === sub.planId) || null;
  return { subscription: sub, plan };
}

export function resolveDefaultFreePlanForAccountType(
  accountType?: AccountType,
  plans?: SubscriptionPlan[],
): SubscriptionPlan | null {
  const list = plans || readAdminConfig().plans;
  const preferredId = accountType === 'researcher' ? 'plan-researcher-free' : 'plan-student-free';
  return (
    list.find((p) => p.id === preferredId && p.active) ||
    list.find((p) => p.targetAudience === (accountType || 'student') && p.priceToman <= 0 && p.active) ||
    list.find((p) => p.priceToman <= 0 && p.active) ||
    null
  );
}

export function resolveUserSubscriptionSummary(user: {
  id: string;
  role?: 'admin' | 'user';
  accountType?: AccountType;
}): AuthUserSubscriptionSummary {
  if (user.role === 'admin') {
    return {
      planId: 'admin-unlimited',
      planName: 'دسترسی کامل مدیریت',
      badgeLabel: 'مدیریت کل',
      isFree: false,
      status: 'active',
      allowedPowerRank: 5,
      dailyTokenLimit: 1_000_000,
      dailyRequestLimit: 1000,
    };
  }
  const cfg = readAdminConfig();
  const { subscription, plan } = resolveActiveSubscriptionForUser(
    user.id,
    cfg.subscriptions,
    cfg.plans,
  );
  if (plan) {
    const isFree = plan.priceToman <= 0;
    return {
      planId: plan.id,
      planName: plan.name,
      badgeLabel: isFree ? 'اشتراک رایگان' : (plan.badgeLabel?.trim() || plan.name),
      isFree,
      status: subscription?.status || 'active',
      allowedPowerRank: plan.allowedPowerRank,
      dailyTokenLimit: plan.dailyTokenLimit,
      dailyRequestLimit: plan.dailyRequestLimit,
      expiresAt: subscription?.expiresAt,
    };
  }
  const freePlan = resolveDefaultFreePlanForAccountType(user.accountType, cfg.plans);
  if (freePlan) {
    return {
      planId: freePlan.id,
      planName: freePlan.name,
      badgeLabel: 'اشتراک رایگان',
      isFree: true,
      status: subscription?.status === 'expired' ? 'expired' : 'active',
      allowedPowerRank: freePlan.allowedPowerRank,
      dailyTokenLimit: freePlan.dailyTokenLimit,
      dailyRequestLimit: freePlan.dailyRequestLimit,
    };
  }
  const isResearcher = user.accountType === 'researcher';
  return {
    planId: isResearcher ? 'plan-researcher-free' : 'plan-student-free',
    planName: isResearcher ? 'پژوهشگر پایه' : 'پایه دانشجویی',
    badgeLabel: 'اشتراک رایگان',
    isFree: true,
    status: 'active',
    allowedPowerRank: 3,
    dailyTokenLimit: isResearcher ? 80_000 : 60_000,
    dailyRequestLimit: isResearcher ? 120 : 100,
  };
}

export function upsertPlan(input: Partial<SubscriptionPlan> & { name: string }): {
  ok: true;
  plan: SubscriptionPlan;
} | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const cleanName = String(input.name || '').trim().slice(0, 80);
  if (cleanName.length < 2) {
    return { ok: false, error: 'نام پلن اشتراک باید حداقل ۲ نویسه باشد.' };
  }
  const priceToman = Math.max(0, Math.min(500_000_000, Math.floor(Number(input.priceToman) || 0)));
  const dailyTokenLimit = Math.max(
    1000,
    Math.min(50_000_000, Math.floor(Number(input.dailyTokenLimit) || 60000)),
  );
  const dailyRequestLimit = Math.max(
    1,
    Math.min(100_000, Math.floor(Number(input.dailyRequestLimit) || 100)),
  );
  const rawRank = Number(input.allowedPowerRank) || 5;
  const allowedPowerRank = ([1, 2, 3, 4, 5].includes(rawRank) ? rawRank : 5) as 1 | 2 | 3 | 4 | 5;
  const targetAudience =
    input.targetAudience === 'researcher' || input.targetAudience === 'institution'
      ? input.targetAudience
      : 'student';
  const billingCycle =
    input.billingCycle === 'quarterly' || input.billingCycle === 'yearly'
      ? input.billingCycle
      : 'monthly';
  const features = Array.isArray(input.features)
    ? input.features.map((f) => String(f).trim().slice(0, 120)).filter(Boolean).slice(0, 10)
    : [];

  const badgeLabel =
    typeof input.badgeLabel === 'string' && input.badgeLabel.trim()
      ? input.badgeLabel.trim().slice(0, 40)
      : priceToman <= 0
        ? 'اشتراک رایگان'
        : cleanName;

  const existingIdx = input.id ? cfg.plans.findIndex((p) => p.id === input.id) : -1;
  if (existingIdx !== -1) {
    const prev = cfg.plans[existingIdx];
    const updated: SubscriptionPlan = {
      ...prev,
      name: cleanName,
      badgeLabel,
      tierCode: input.tierCode || prev.tierCode,
      targetAudience,
      description: String(input.description || '').trim().slice(0, 260),
      priceToman,
      billingCycle,
      dailyTokenLimit,
      dailyRequestLimit,
      allowedPowerRank,
      maxLibraries:
        typeof input.maxLibraries === 'number' && Number.isFinite(input.maxLibraries)
          ? Math.max(1, Math.floor(input.maxLibraries))
          : prev.maxLibraries,
      maxActiveSkills:
        typeof input.maxActiveSkills === 'number' && Number.isFinite(input.maxActiveSkills)
          ? Math.max(1, Math.floor(input.maxActiveSkills))
          : prev.maxActiveSkills,
      maxSnapshotsPerChat:
        typeof input.maxSnapshotsPerChat === 'number' && Number.isFinite(input.maxSnapshotsPerChat)
          ? Math.max(1, Math.floor(input.maxSnapshotsPerChat))
          : prev.maxSnapshotsPerChat,
      recommended: typeof input.recommended === 'boolean' ? input.recommended : prev.recommended,
      features,
      active: typeof input.active === 'boolean' ? input.active : prev.active,
    };
    const nextPlans = [...cfg.plans];
    nextPlans[existingIdx] = updated;
    writeAdminConfig({ ...cfg, plansCatalogVersion: PLANS_CATALOG_VERSION, plans: nextPlans });
    return { ok: true, plan: updated };
  }

  const created: SubscriptionPlan = {
    id: `plan-${crypto.randomBytes(4).toString('hex')}`,
    name: cleanName,
    badgeLabel,
    tierCode: input.tierCode,
    targetAudience,
    description: String(input.description || '').trim().slice(0, 260),
    priceToman,
    billingCycle,
    dailyTokenLimit,
    dailyRequestLimit,
    allowedPowerRank,
    maxLibraries:
      typeof input.maxLibraries === 'number' && Number.isFinite(input.maxLibraries)
        ? Math.max(1, Math.floor(input.maxLibraries))
        : undefined,
    maxActiveSkills:
      typeof input.maxActiveSkills === 'number' && Number.isFinite(input.maxActiveSkills)
        ? Math.max(1, Math.floor(input.maxActiveSkills))
        : undefined,
    maxSnapshotsPerChat:
      typeof input.maxSnapshotsPerChat === 'number' && Number.isFinite(input.maxSnapshotsPerChat)
        ? Math.max(1, Math.floor(input.maxSnapshotsPerChat))
        : undefined,
    recommended: Boolean(input.recommended),
    features,
    active: input.active !== false,
    createdAt: new Date().toISOString(),
  };
  writeAdminConfig({ ...cfg, plansCatalogVersion: PLANS_CATALOG_VERSION, plans: [...cfg.plans, created] });
  return { ok: true, plan: created };
}

export function deletePlanById(planId: string): { ok: true } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  if (cfg.plans.length <= 1) {
    return { ok: false, error: 'حداقل یک پلن اشتراک باید در سیستم باقی بماند.' };
  }
  const exists = cfg.plans.some((p) => p.id === planId);
  if (!exists) return { ok: false, error: 'پلن مورد نظر یافت نشد.' };
  writeAdminConfig({
    ...cfg,
    plansCatalogVersion: PLANS_CATALOG_VERSION,
    plans: cfg.plans.filter((p) => p.id !== planId),
  });
  return { ok: true };
}

export function upsertUserSubscription(input: {
  userId: string;
  planId: string;
  status?: UserSubscriptionRecord['status'];
  expiresAt?: string;
  autoRenew?: boolean;
  note?: string;
}): { ok: true; subscription: UserSubscriptionRecord } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === input.planId);
  if (!plan) {
    return { ok: false, error: 'پلن اشتراک انتخاب‌شده یافت نشد.' };
  }
  const now = new Date();
  const defaultDays =
    plan.billingCycle === 'yearly' ? 365 : plan.billingCycle === 'quarterly' ? 90 : 30;
  const fallbackExpiry = new Date(now.getTime() + defaultDays * 86400 * 1000).toISOString();
  const expiresAt =
    input.expiresAt && !Number.isNaN(new Date(input.expiresAt).getTime())
      ? new Date(input.expiresAt).toISOString()
      : fallbackExpiry;
  const status =
    input.status === 'expired' || input.status === 'cancelled' || input.status === 'trial'
      ? input.status
      : 'active';
  const record: UserSubscriptionRecord = {
    userId: input.userId,
    planId: plan.id,
    planName: plan.name,
    status,
    startedAt: now.toISOString(),
    expiresAt,
    autoRenew: Boolean(input.autoRenew),
    note: typeof input.note === 'string' ? input.note.trim().slice(0, 200) : undefined,
  };
  const rest = cfg.subscriptions.filter((s) => s.userId !== input.userId);
  writeAdminConfig({ ...cfg, subscriptions: [record, ...rest] });
  return { ok: true, subscription: record };
}

export function recordPurchase(input: {
  userId: string;
  userName: string;
  userIdentifier: string;
  planId: string;
  amountToman?: number;
  gatewayId?: GatewayId;
  trackingCode?: string;
  status?: PurchaseStatus;
  note?: string;
}): { ok: true; purchase: PurchaseRecord } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === input.planId);
  if (!plan) {
    return { ok: false, error: 'پلن انتخاب‌شده یافت نشد.' };
  }
  const gateway = cfg.gateways.find((g) => g.id === input.gatewayId) || cfg.gateways[0];
  const amount =
    typeof input.amountToman === 'number' && Number.isFinite(input.amountToman) && input.amountToman >= 0
      ? Math.floor(input.amountToman)
      : plan.priceToman;
  const status: PurchaseStatus =
    input.status === 'pending' || input.status === 'failed' || input.status === 'refunded'
      ? input.status
      : 'paid';
  const purchase: PurchaseRecord = {
    id: `pur_${crypto.randomBytes(6).toString('hex')}`,
    userId: input.userId,
    userName: String(input.userName || 'کاربر').slice(0, 80),
    userIdentifier: String(input.userIdentifier || input.userId).slice(0, 100),
    planId: plan.id,
    planName: plan.name,
    amountToman: amount,
    gatewayId: gateway?.id || 'zarinpal',
    gatewayName: gateway?.name || 'زرین‌پال',
    trackingCode:
      String(input.trackingCode || '').trim().slice(0, 40) ||
      `${cfg.platform.invoicePrefix}-${crypto.randomInt(100000, 999999)}`,
    status,
    createdAt: new Date().toISOString(),
    note: typeof input.note === 'string' ? input.note.trim().slice(0, 200) : undefined,
  };
  writeAdminConfig({ ...cfg, purchases: [purchase, ...cfg.purchases].slice(0, 2000) });
  if (status === 'paid') {
    upsertUserSubscription({
      userId: input.userId,
      planId: plan.id,
      status: 'active',
      autoRenew: false,
      note: `تراکنش ${purchase.trackingCode}`,
    });
  }
  return { ok: true, purchase };
}

export function updatePurchaseStatus(
  purchaseId: string,
  status: PurchaseStatus,
  note?: string,
): { ok: true; purchase: PurchaseRecord } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const idx = cfg.purchases.findIndex((p) => p.id === purchaseId);
  if (idx === -1) return { ok: false, error: 'تراکنش مورد نظر یافت نشد.' };
  const next: PurchaseRecord = {
    ...cfg.purchases[idx],
    status,
    ...(typeof note === 'string' ? { note: note.trim().slice(0, 200) } : {}),
  };
  const updated = [...cfg.purchases];
  updated[idx] = next;
  writeAdminConfig({ ...cfg, purchases: updated });
  if (status === 'paid') {
    upsertUserSubscription({
      userId: next.userId,
      planId: next.planId,
      status: 'active',
      note: `تأیید تراکنش ${next.trackingCode}`,
    });
  }
  return { ok: true, purchase: next };
}

export function isSupportedGapUrl(url: string): boolean {
  const normalized = url.replace(/\/+$/, '');
  return normalized === GAPGPT_BASE_URL || normalized === `${GAPGPT_BASE_URL}/chat/completions`;
}

export function updateChatApiProvider(
  providerId: ProviderId,
  patch: {
    baseUrl?: string;
    enabled?: boolean;
    isDefault?: boolean;
    priority?: number;
    notes?: string;
    apiKey?: string;
    clearSecret?: boolean;
  },
): { ok: true; provider: ChatApiProviderConfig } | { ok: false; error: string } {
  if (providerId !== 'gapgpt') {
    return { ok: false, error: 'تنها درگاه GapGPT برای مدل‌های هوش مصنوعی پشتیبانی می‌شود.' };
  }
  const cfg = readAdminConfig();
  const idx = cfg.providers.findIndex((p) => p.id === providerId);
  if (idx === -1) return { ok: false, error: 'سرویس ارائه‌دهنده یافت نشد.' };

  let nextBaseUrl = cfg.providers[idx].baseUrl;
  if (typeof patch.baseUrl === 'string') {
    const check = validateHttpsProviderUrl(patch.baseUrl);
    if (!check.ok) return { ok: false, error: check.error };
    if (!isSupportedGapUrl(check.normalized)) {
      return { ok: false, error: 'نشانی درگاه GapGPT باید https://api.gapgpt.ir/v1 باشد.' };
    }
    nextBaseUrl = check.normalized;
  }

  const nowIso = new Date().toISOString();
  const nextProviders = cfg.providers.map((p, i) => {
    if (i === idx) {
      return {
        ...p,
        baseUrl: nextBaseUrl,
        enabled: typeof patch.enabled === 'boolean' ? patch.enabled : p.enabled,
        isDefault: true,
        priority: 1,
        notes: typeof patch.notes === 'string' ? patch.notes.trim().slice(0, 260) : p.notes,
        updatedAt: nowIso,
      };
    }
    return p;
  });

  const secrets = readSecretsStore();
  if (patch.clearSecret === true) {
    delete secrets.providers[providerId];
    writeSecretsStore(secrets);
  } else if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
    secrets.providers[providerId] = encryptSecret(patch.apiKey.trim());
    writeSecretsStore(secrets);
  }

  writeAdminConfig({ ...cfg, providers: nextProviders });
  const updatedPublic = getChatProvidersPublic().find((p) => p.id === providerId)!;
  return { ok: true, provider: updatedPublic };
}

export function updatePaymentGateway(
  gatewayId: GatewayId,
  patch: {
    enabled?: boolean;
    sandbox?: boolean;
    callbackPath?: string;
    commissionPct?: number;
    minAmountToman?: number;
    notes?: string;
    merchantSecret?: string;
    webhookSecret?: string;
    clearSecrets?: boolean;
  },
): { ok: true; gateway: PaymentGatewayConfig } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const idx = cfg.gateways.findIndex((g) => g.id === gatewayId);
  if (idx === -1) return { ok: false, error: 'درگاه پرداخت یافت نشد.' };

  const cur = cfg.gateways[idx];
  let callbackPath = cur.callbackPath;
  if (typeof patch.callbackPath === 'string' && patch.callbackPath.trim()) {
    const cleaned = patch.callbackPath.trim();
    if (!cleaned.startsWith('/')) {
      return { ok: false, error: 'مسیر بازگشت درگاه باید با / آغاز شود.' };
    }
    callbackPath = cleaned.slice(0, 120);
  }

  const nextGateways = [...cfg.gateways];
  nextGateways[idx] = {
    ...cur,
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : cur.enabled,
    sandbox: typeof patch.sandbox === 'boolean' ? patch.sandbox : cur.sandbox,
    callbackPath,
    commissionPct:
      typeof patch.commissionPct === 'number' && Number.isFinite(patch.commissionPct)
        ? Math.max(0, Math.min(25, Math.round(patch.commissionPct * 100) / 100))
        : cur.commissionPct,
    minAmountToman:
      typeof patch.minAmountToman === 'number' && Number.isFinite(patch.minAmountToman)
        ? Math.max(1000, Math.min(50_000_000, Math.floor(patch.minAmountToman)))
        : cur.minAmountToman,
    notes: typeof patch.notes === 'string' ? patch.notes.trim().slice(0, 260) : cur.notes,
    updatedAt: new Date().toISOString(),
  };

  const secrets = readSecretsStore();
  if (patch.clearSecrets === true) {
    delete secrets.gateways[gatewayId];
    writeSecretsStore(secrets);
  } else {
    const currentSecretObj = secrets.gateways[gatewayId] || {};
    let changed = false;
    if (typeof patch.merchantSecret === 'string' && patch.merchantSecret.trim()) {
      currentSecretObj.merchant = encryptSecret(patch.merchantSecret.trim());
      changed = true;
    }
    if (typeof patch.webhookSecret === 'string' && patch.webhookSecret.trim()) {
      currentSecretObj.webhook = encryptSecret(patch.webhookSecret.trim());
      changed = true;
    }
    if (changed) {
      secrets.gateways[gatewayId] = currentSecretObj;
      writeSecretsStore(secrets);
    }
  }

  writeAdminConfig({ ...cfg, gateways: nextGateways });
  const updatedPublic = getPaymentGatewaysPublic().find((g) => g.id === gatewayId)!;
  return { ok: true, gateway: updatedPublic };
}

export function upsertUserAlertRule(
  input: Partial<UserAlertRule> & { title: string; message: string },
): { ok: true; alert: UserAlertRule } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  const title = String(input.title || '').trim().slice(0, 120);
  const message = String(input.message || '').trim().slice(0, 500);
  if (title.length < 2 || message.length < 3) {
    return { ok: false, error: 'عنوان و متن هشدار باید تکمیل شود.' };
  }
  const severity =
    input.severity === 'warning' || input.severity === 'critical' || input.severity === 'promo'
      ? input.severity
      : 'info';
  const target =
    input.target === 'student' || input.target === 'researcher' || input.target === 'specific'
      ? input.target
      : 'all';

  let actionUrl: string | undefined;
  if (typeof input.actionUrl === 'string' && input.actionUrl.trim()) {
    const rawUrl = input.actionUrl.trim();
    if (rawUrl.startsWith('/') || /^https?:\/\//i.test(rawUrl)) {
      actionUrl = rawUrl.slice(0, 200);
    }
  }

  const expiresAt =
    input.expiresAt && !Number.isNaN(new Date(input.expiresAt).getTime())
      ? new Date(input.expiresAt).toISOString()
      : undefined;

  const existingIdx = input.id ? cfg.alerts.findIndex((a) => a.id === input.id) : -1;
  if (existingIdx !== -1) {
    const updated: UserAlertRule = {
      ...cfg.alerts[existingIdx],
      title,
      message,
      severity,
      target,
      targetUserId: target === 'specific' ? String(input.targetUserId || '').trim() || undefined : undefined,
      dismissible: typeof input.dismissible === 'boolean' ? input.dismissible : cfg.alerts[existingIdx].dismissible,
      active: typeof input.active === 'boolean' ? input.active : cfg.alerts[existingIdx].active,
      actionLabel: typeof input.actionLabel === 'string' ? input.actionLabel.trim().slice(0, 40) || undefined : undefined,
      actionUrl,
      expiresAt,
    };
    const nextAlerts = [...cfg.alerts];
    nextAlerts[existingIdx] = updated;
    writeAdminConfig({ ...cfg, alerts: nextAlerts });
    return { ok: true, alert: updated };
  }

  const created: UserAlertRule = {
    id: `alt_${crypto.randomBytes(5).toString('hex')}`,
    title,
    message,
    severity,
    target,
    targetUserId: target === 'specific' ? String(input.targetUserId || '').trim() || undefined : undefined,
    dismissible: input.dismissible !== false,
    active: input.active !== false,
    actionLabel: typeof input.actionLabel === 'string' ? input.actionLabel.trim().slice(0, 40) || undefined : undefined,
    actionUrl,
    createdAt: new Date().toISOString(),
    expiresAt,
  };
  writeAdminConfig({ ...cfg, alerts: [created, ...cfg.alerts].slice(0, 200) });
  return { ok: true, alert: created };
}

export function deleteUserAlertRule(alertId: string): { ok: true } | { ok: false; error: string } {
  const cfg = readAdminConfig();
  if (!cfg.alerts.some((a) => a.id === alertId)) {
    return { ok: false, error: 'هشدار مورد نظر یافت نشد.' };
  }
  writeAdminConfig({ ...cfg, alerts: cfg.alerts.filter((a) => a.id !== alertId) });
  return { ok: true };
}

export function getActiveAlertsForUser(params: {
  userId: string;
  accountType?: AccountType;
  todayTokens: number;
  tokenLimit: number;
  todayRequests: number;
  requestLimit: number;
  alerts?: UserAlertRule[];
  platform?: PlatformControlSettings;
  nowMs?: number;
}): ActiveUserAlert[] {
  const cfg = params.alerts && params.platform ? null : readAdminConfig();
  const rules = params.alerts || cfg!.alerts;
  const platform = params.platform || cfg!.platform;
  const nowMs = params.nowMs ?? Date.now();
  const result: ActiveUserAlert[] = [];

  if (platform.autoAlertQuotaWarning) {
    const tokenPct = params.tokenLimit > 0 ? Math.round((params.todayTokens / params.tokenLimit) * 100) : 0;
    const reqPct = params.requestLimit > 0 ? Math.round((params.todayRequests / params.requestLimit) * 100) : 0;
    const maxPct = Math.max(tokenPct, reqPct);
    if (maxPct >= platform.quotaWarningThresholdPct) {
      result.push({
        id: 'auto-quota-warning',
        title: maxPct >= 100 ? 'سقف مصرف روزانه تکمیل شده است' : 'هشدار نزدیک شدن به سقف مصرف روزانه',
        message:
          maxPct >= 100
            ? 'سهمیه توکن یا درخواست امروز شما تکمیل شده است. برای ادامه، می‌توانید ارتقای اشتراک یا بازنشانی ساعت ۰۰:۰۰ UTC را بررسی کنید.'
            : `تا این لحظه ${maxPct.toLocaleString('fa-IR')}٪ از سهمیه روزانه شما مصرف شده است. در صورت نیاز به مدل‌های سبک‌تر یا ارتقای پلن توجه کنید.`,
        severity: maxPct >= 100 ? 'critical' : 'warning',
        dismissible: maxPct < 100,
        isAutoQuotaWarning: true,
      });
    }
  }

  for (const rule of rules) {
    if (!rule.active) continue;
    if (rule.expiresAt) {
      const exp = new Date(rule.expiresAt).getTime();
      if (Number.isFinite(exp) && exp <= nowMs) continue;
    }
    const matchesTarget =
      rule.target === 'all' ||
      (rule.target === 'student' && params.accountType === 'student') ||
      (rule.target === 'researcher' && params.accountType === 'researcher') ||
      (rule.target === 'specific' && rule.targetUserId === params.userId);
    if (!matchesTarget) continue;
    result.push({
      id: rule.id,
      title: rule.title,
      message: rule.message,
      severity: rule.severity,
      dismissible: rule.dismissible,
      actionLabel: rule.actionLabel,
      actionUrl: rule.actionUrl,
    });
  }
  return result;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildPurchasesCsv(purchases: PurchaseRecord[]): string {
  const header = [
    'شناسه تراکنش',
    'کد رهگیری',
    'کاربر',
    'شناسه کاربر',
    'پلن',
    'مبلغ (تومان)',
    'درگاه',
    'وضعیت',
    'تاریخ ثبت',
    'توضیحات',
  ];
  const rows = purchases.map((p) =>
    [
      p.id,
      p.trackingCode,
      p.userName,
      p.userIdentifier,
      p.planName,
      p.amountToman,
      p.gatewayName,
      p.status,
      p.createdAt,
      p.note || '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `\uFEFF${header.map(escapeCsvCell).join(',')}\n${rows.join('\n')}`;
}
