import type {
  AIModelConfig,
  AcademicLevelProfile,
  ArticleFormatProfile,
  ArticleTypeProfile,
  ChatSession,
  JournalProfile,
  Library,
  ModelTierId,
  PowerTier,
  SkillFile,
  UsageLogEntry,
  UsageSettings,
} from '../types';

export const AVATAR_URL = '/src/assets/images/dove_olive_avatar_1797838464951.jpg';

export const POWER_TIERS: PowerTier[] = ['کم', 'سبک', 'متوسط', 'خوب', 'عالی'];

export const DEFAULT_MODEL_ID: ModelTierId = 'claude-sonnet-5-5';
export const DEFAULT_LEVEL_ID = 'lvl-phd';
export const DEFAULT_ADMIN_TOKEN_LIMIT = 60000;
export const DEFAULT_ADMIN_REQUEST_LIMIT = 100;

export const AI_MODELS: AIModelConfig[] = [
  {
    id: 'gemini-3.8-flash',
    apiModel: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    coreUseCase: 'پاسخ سریع، خلاصه‌سازی و بازنویسی متن',
    intelligenceLevel: 'پردازش سریع ۱.۰',
    levelScore: 1.0,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'پردازش سریع ۱.۰ · سبک',
    description: 'مدل متنی Gemini 3.8 Flash در درگاه GapGPT',
    thinkingLevel: 'low',
    quotaMultiplier: 1.0,
  },
  {
    id: 'gemini-flash',
    apiModel: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    coreUseCase: 'پاسخ سریع و پردازش متن',
    intelligenceLevel: 'پردازش پایه ۰.۵',
    levelScore: 0.5,
    powerTier: 'کم',
    powerRank: 1,
    tierLabel: 'پردازش پایه ۰.۵ · کم',
    description: 'مدل متنی سریع در درگاه GapGPT',
    thinkingLevel: 'minimal',
    quotaMultiplier: 0.5,
  },
  {
    id: 'claude-fable-5-2',
    apiModel: 'claude-fable-5-2',
    name: 'Claude Fable 5.2',
    coreUseCase: 'تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل فوق پیشرفته ۴.۰',
    levelScore: 4.0,
    powerTier: 'عالی',
    powerRank: 5,
    tierLabel: 'تحلیل فوق پیشرفته ۴.۰ · عالی',
    description: 'مدل متنی Claude Fable در درگاه GapGPT',
    thinkingLevel: 'high',
    quotaMultiplier: 4.0,
  },
  {
    id: 'claude-opus-5-5',
    apiModel: 'claude-opus-5-6',
    name: 'Claude Opus 5.6',
    coreUseCase: 'استدلال عمیق، کدنویسی و تحلیل متن و تصویر',
    intelligenceLevel: 'تحلیل فوق پیشرفته ۴.۰',
    levelScore: 4.0,
    powerTier: 'عالی',
    powerRank: 5,
    tierLabel: 'تحلیل فوق پیشرفته ۴.۰ · عالی',
    description: 'استدلال عمیق و تحلیل مسائل پیچیده با ورودی متن و تصویر',
    thinkingLevel: 'high',
    quotaMultiplier: 4.0,
  },
  {
    id: 'gpt-6-3-astra',
    apiModel: 'gpt-6.3-astra',
    name: 'GPT-6.3-Astra',
    coreUseCase: 'تحلیل استدلال‌های پیچیده و داوری مقاله',
    intelligenceLevel: 'تحلیل فوق پیشرفته ۴.۰',
    levelScore: 4.0,
    powerTier: 'عالی',
    powerRank: 5,
    tierLabel: 'تحلیل فوق پیشرفته ۴.۰ · عالی',
    description: 'تحلیل استدلال‌های پیچیده و داوری مقاله',
    thinkingLevel: 'high',
    quotaMultiplier: 4.0,
  },
  {
    id: 'gpt-6-2-sol',
    apiModel: 'gpt-6.2-sol',
    name: 'GPT-6.2-Sol',
    coreUseCase: 'استدلال منطقی و ساختاردهی به مقاله',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'استدلال منطقی و ساختاردهی به مقاله',
    thinkingLevel: 'high',
    quotaMultiplier: 3.0,
  },
  {
    id: 'claude-sonnet-5-5',
    apiModel: 'claude-sonnet-5-6',
    name: 'Claude Sonnet 5.6',
    coreUseCase: 'بازنویسی حرفه‌ای و اصلاح لحن',
    intelligenceLevel: 'ویرایش پیشرفته ۲.۵',
    levelScore: 2.5,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'ویرایش پیشرفته ۲.۵ · خوب',
    description: 'بازنویسی حرفه‌ای و اصلاح لحن',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.5,
  },
  {
    id: 'gpt-6-1-terra',
    apiModel: 'gpt-6.1-terra',
    name: 'GPT-6.1-Terra',
    coreUseCase: 'تدوین پیش‌نویس و نگارش بخش‌ها',
    intelligenceLevel: 'نگارش استاندارد ۲.۰',
    levelScore: 2.0,
    powerTier: 'متوسط',
    powerRank: 3,
    tierLabel: 'نگارش استاندارد ۲.۰ · متوسط',
    description: 'تدوین پیش‌نویس و نگارش بخش‌ها',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'gpt-6-luna',
    apiModel: 'gpt-6-luna',
    name: 'GPT-6-Luna',
    coreUseCase: 'اصلاح گرامری و ویراستاری سریع',
    intelligenceLevel: 'ویرایش استاندارد ۱.۵',
    levelScore: 1.5,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'ویرایش استاندارد ۱.۵ · سبک',
    description: 'اصلاح گرامری و ویراستاری سریع',
    thinkingLevel: 'low',
    quotaMultiplier: 1.5,
  },
  {
    id: 'claude-haiku-5-5',
    apiModel: 'claude-haiku-5-5',
    name: 'Claude-Haiku-5-5',
    coreUseCase: 'خلاصه‌سازی و استخراج نکات',
    intelligenceLevel: 'خلاصه‌سازی ۱.۰',
    levelScore: 1.0,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'خلاصه‌سازی ۱.۰ · سبک',
    description: 'خلاصه‌سازی و استخراج نکات',
    thinkingLevel: 'low',
    quotaMultiplier: 1.0,
  },
  {
    id: 'deepseek-v4-1-flash',
    apiModel: 'gapgpt/deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash (میزبانی ایران)',
    coreUseCase: 'پردازش سریع با دسترسی بهینه و هزینه اقتصادی',
    intelligenceLevel: 'پردازش سریع ۱.۰',
    levelScore: 1.0,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'پردازش سریع ۱.۰ · سبک',
    description: 'پردازش سریع با دسترسی بهینه و هزینه اقتصادی',
    thinkingLevel: 'low',
    quotaMultiplier: 1.0,
  },
  {
    id: 'gapgpt-gemma-26b-a4b',
    apiModel: 'gapgpt-gemma-26b-a4b',
    name: 'GapGPT Gemma 26B A4B',
    coreUseCase: 'پرسش و پاسخ، خلاصه‌سازی و بازنویسی متن',
    intelligenceLevel: 'پردازش پایه ۰.۵',
    levelScore: 0.5,
    powerTier: 'کم',
    powerRank: 1,
    tierLabel: 'پردازش پایه ۰.۵ · کم',
    description: 'مدل متنی اقتصادی در درگاه GapGPT',
    thinkingLevel: 'minimal',
    quotaMultiplier: 0.5,
  },
  {
    id: 'gemini-helium',
    apiModel: 'gemini-helium',
    name: 'Gemini Helium',
    coreUseCase: 'تحلیل، خلاصه‌سازی و بازنویسی متن',
    intelligenceLevel: 'پردازش استاندارد ۲.۰',
    levelScore: 2.0,
    powerTier: 'متوسط',
    powerRank: 3,
    tierLabel: 'پردازش استاندارد ۲.۰ · متوسط',
    description: 'مدل متنی Gemini Helium در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 1.5,
  },
  {
    id: 'gemini-3.1-pro-preview',
    apiModel: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro Preview',
    coreUseCase: 'تحلیل، استدلال و نگارش متن',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'مدل متنی Gemini 3.1 Pro Preview در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'gemini-4-argon',
    apiModel: 'gemini-4-argon',
    name: 'Gemini 4 Argon',
    coreUseCase: 'تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'مدل متنی Gemini 4 Argon در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'gemini-4-carbon',
    apiModel: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    coreUseCase: 'تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'مدل متنی Gemini 4 Carbon در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'grok-4.7',
    apiModel: 'grok-4.7',
    name: 'Grok 4.7',
    coreUseCase: 'استدلال، تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'مدل متنی Grok 4.7 در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'deepseek-v4.1-flash',
    apiModel: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash (استاندارد)',
    coreUseCase: 'مکالمه، استدلال و پردازش متن',
    intelligenceLevel: 'پردازش سریع ۱.۰',
    levelScore: 1.0,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'پردازش سریع ۱.۰ · سبک',
    description: 'نسخهٔ استاندارد متنی DeepSeek V4.1 Flash در درگاه GapGPT',
    thinkingLevel: 'low',
    quotaMultiplier: 1.0,
  },
  {
    id: 'deepseek-v4-pro',
    apiModel: 'deepseek-v4-pro',
    name: 'DeepSeek V4 Pro',
    coreUseCase: 'استدلال و تحلیل متن‌های پیچیده',
    intelligenceLevel: 'تحلیل استاندارد ۲.۰',
    levelScore: 2.0,
    powerTier: 'متوسط',
    powerRank: 3,
    tierLabel: 'تحلیل استاندارد ۲.۰ · متوسط',
    description: 'مدل متنی DeepSeek V4 Pro در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'qwen3.8-flash',
    apiModel: 'qwen3.8-flash',
    name: 'Qwen 3.8 Flash',
    coreUseCase: 'پاسخ سریع و پردازش متن',
    intelligenceLevel: 'پردازش سریع ۱.۰',
    levelScore: 1.0,
    powerTier: 'سبک',
    powerRank: 2,
    tierLabel: 'پردازش سریع ۱.۰ · سبک',
    description: 'مدل متنی Qwen 3.8 Flash در درگاه GapGPT',
    thinkingLevel: 'low',
    quotaMultiplier: 1.0,
  },
  {
    id: 'kimi-3',
    apiModel: 'kimi-3',
    name: 'Kimi 3',
    coreUseCase: 'استدلال، تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل پیشرفته ۳.۰',
    levelScore: 3.0,
    powerTier: 'خوب',
    powerRank: 4,
    tierLabel: 'تحلیل پیشرفته ۳.۰ · خوب',
    description: 'مدل متنی Kimi 3 در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 2.0,
  },
  {
    id: 'glm-5.4',
    apiModel: 'glm-5.4',
    name: 'GLM 5.4',
    coreUseCase: 'استدلال، تحلیل و نگارش متن',
    intelligenceLevel: 'تحلیل استاندارد ۲.۰',
    levelScore: 2.0,
    powerTier: 'متوسط',
    powerRank: 3,
    tierLabel: 'تحلیل استاندارد ۲.۰ · متوسط',
    description: 'مدل متنی GLM 5.4 در درگاه GapGPT',
    thinkingLevel: 'medium',
    quotaMultiplier: 1.5,
  },
];

const LEGACY_MODEL_MAP: Record<string, ModelTierId> = {
  specialist: 'gpt-6-3-astra',
  advanced: 'gpt-6-2-sol',
  balanced: 'claude-sonnet-5-5',
  'claude-opus-5-6': 'claude-opus-5-5',
  'claude-sonnet-5-6': 'claude-sonnet-5-5',
  lite: 'claude-haiku-5-5',
  'gemini-gpt-flash': 'gemini-flash',
  'gemini-3.5-flash-lite': 'gemini-flash',
  'gpt-6.1-terra': 'gpt-6-1-terra',
  'gpt-6.2-sol': 'gpt-6-2-sol',
  'gpt-6.3-astra': 'gpt-6-3-astra',
  'gapgpt/deepseek-v4.1-flash': 'deepseek-v4-1-flash',
};

export function normalizeModelId(rawId?: string): ModelTierId {
  if (!rawId) return DEFAULT_MODEL_ID;
  if (AI_MODELS.some((m) => m.id === rawId)) return rawId as ModelTierId;
  return LEGACY_MODEL_MAP[rawId] || DEFAULT_MODEL_ID;
}

export function getModelConfig(rawId?: string): AIModelConfig {
  const id = normalizeModelId(rawId);
  return AI_MODELS.find((m) => m.id === id) || AI_MODELS.find((m) => m.id === DEFAULT_MODEL_ID)!;
}

export const DEFAULT_JOURNALS: JournalProfile[] = [
  {
    id: 'j-plos-one',
    name: 'PLOS ONE',
    publisher: 'PLOS',
    discipline: 'چندرشته‌ای',
    citationStyle: 'Vancouver',
    wordLimit: 6000,
    abstractWordLimit: 300,
    sections: ['چکیده', 'مقدمه', 'مواد و روش‌ها', 'نتایج', 'بحث', 'منابع'],
    constraints: 'تأکید بر استحکام روش‌شناسی، بازتولیدپذیری، شفافیت داده‌ها و بیانیه اخلاق.',
    template: '## Abstract\n## Introduction\n## Materials and Methods\n## Results\n## Discussion\n## Acknowledgments\n## References',
    isDefault: true,
  },
  {
    id: 'j-scientific-reports',
    name: 'Scientific Reports',
    publisher: 'Springer Nature',
    discipline: 'چندرشته‌ای',
    citationStyle: 'Vancouver',
    wordLimit: 4500,
    abstractWordLimit: 200,
    sections: ['چکیده', 'مقدمه', 'نتایج', 'بحث', 'روش‌ها', 'منابع'],
    constraints: 'چکیده تک‌پاراگرافی بدون ارجاع؛ بخش روش‌ها معمولاً در پایان مقاله می‌آید.',
    template: '## Abstract\n## Introduction\n## Results\n## Discussion\n## Methods\n## References',
    isDefault: true,
  },
  {
    id: 'j-nature',
    name: 'Nature',
    publisher: 'Springer Nature',
    discipline: 'علوم پایه و بین‌رشته‌ای',
    citationStyle: 'Vancouver',
    wordLimit: 3000,
    abstractWordLimit: 200,
    sections: ['چکیده', 'مقدمه', 'نتایج', 'بحث', 'روش‌ها', 'منابع'],
    constraints: 'بیان موجز دستاورد با اهمیت جهانی؛ چکیده بدون ارجاع و زیر ۲۰۰ واژه.',
    template: '## Abstract\n## Main\n## Methods\n## Data Availability\n## References',
    isDefault: true,
  },
  {
    id: 'j-science',
    name: 'Science',
    publisher: 'AAAS',
    discipline: 'علوم پایه و بین‌رشته‌ای',
    citationStyle: 'Vancouver',
    wordLimit: 4500,
    abstractWordLimit: 125,
    sections: ['چکیده', 'مقدمه', 'نتایج', 'بحث', 'روش‌ها', 'منابع'],
    constraints: 'چکیده کوتاه ۱۲۵ واژه‌ای؛ ارجاع‌دهی شماره‌ای در پرانتز.',
    template: '## Abstract\n## One-Sentence Summary\n## Main Text\n## References and Notes',
    isDefault: true,
  },
  {
    id: 'j-lancet',
    name: 'The Lancet',
    publisher: 'Elsevier',
    discipline: 'پزشکی و سلامت',
    citationStyle: 'Vancouver',
    wordLimit: 3500,
    abstractWordLimit: 300,
    sections: ['چکیده ساختاریافته', 'مقدمه', 'روش‌ها', 'یافته‌ها', 'بحث', 'منابع'],
    constraints: 'شامل پنل «Research in context»؛ چکیده ساختاریافته با بخش‌های Background, Methods, Findings, Interpretation.',
    template: '## Summary\n## Research in context\n## Introduction\n## Methods\n## Findings\n## Discussion\n## References',
    isDefault: true,
  },
  {
    id: 'j-bmj',
    name: 'The BMJ',
    publisher: 'BMJ Publishing Group',
    discipline: 'پزشکی و سلامت',
    citationStyle: 'Vancouver',
    wordLimit: 4000,
    abstractWordLimit: 300,
    sections: ['چکیده ساختاریافته', 'مقدمه', 'روش‌ها', 'نتایج', 'بحث', 'منابع'],
    constraints: 'نیازمند کادر «What is already known / What this study adds» و شفافیت در کارآزمایی.',
    template: '## Abstract\n## What is already known\n## Introduction\n## Methods\n## Results\n## Discussion\n## References',
    isDefault: true,
  },
  {
    id: 'j-ieee-access',
    name: 'IEEE Access',
    publisher: 'IEEE',
    discipline: 'مهندسی و علوم کامپیوتر',
    citationStyle: 'IEEE',
    wordLimit: 8000,
    abstractWordLimit: 250,
    sections: ['چکیده', 'مقدمه', 'مرور پیشینه', 'روش‌شناسی', 'نتایج آزمایش', 'بحث', 'نتیجه‌گیری', 'منابع'],
    constraints: 'ارجاع‌دهی شماره‌ای [1] به ترتیب ظاهرشدن؛ ساختار دو ستونی IEEE.',
    template: '## Abstract\n## Index Terms\n## I. Introduction\n## II. Related Work\n## III. Methodology\n## IV. Experiments and Results\n## V. Conclusion\n## References',
    isDefault: true,
  },
  {
    id: 'j-eswa',
    name: 'Expert Systems with Applications',
    publisher: 'Elsevier',
    discipline: 'هوش مصنوعی و مهندسی',
    citationStyle: 'APA',
    wordLimit: 9000,
    abstractWordLimit: 250,
    sections: ['چکیده', 'مقدمه', 'پیشینه پژوهش', 'روش پیشنهادی', 'نتایج', 'بحث', 'نتیجه‌گیری', 'منابع'],
    constraints: 'تأکید بر مقایسه کمی با روش‌های پایه، تحلیل پیچیدگی و نکات برجسته (Highlights).',
    template: '## Abstract\n## Highlights\n## 1. Introduction\n## 2. Literature Review\n## 3. Proposed Method\n## 4. Experimental Results\n## 5. Conclusion\n## References',
    isDefault: true,
  },
  {
    id: 'j-computers-education',
    name: 'Computers & Education',
    publisher: 'Elsevier',
    discipline: 'علوم تربیتی و فناوری',
    citationStyle: 'APA',
    wordLimit: 8000,
    abstractWordLimit: 200,
    sections: ['چکیده', 'مقدمه', 'چارچوب نظری', 'روش پژوهش', 'یافته‌ها', 'بحث', 'نتیجه‌گیری', 'منابع'],
    constraints: 'انطباق کامل با APA 7th؛ ارائه Highlights و پیامدهای آموزشی روشن.',
    template: '## Abstract\n## Keywords\n## 1. Introduction\n## 2. Theoretical Background\n## 3. Method\n## 4. Results\n## 5. Discussion\n## 6. Conclusion\n## References',
    isDefault: true,
  },
  {
    id: 'j-frontiers-psychology',
    name: 'Frontiers in Psychology',
    publisher: 'Frontiers',
    discipline: 'روان‌شناسی',
    citationStyle: 'APA',
    wordLimit: 12000,
    abstractWordLimit: 350,
    sections: ['چکیده', 'مقدمه', 'مواد و روش‌ها', 'نتایج', 'بحث', 'منابع'],
    constraints: 'تأکید بر بیانیه اخلاق، محدوده مشارکت نویسندگان و دسترسی به داده.',
    template: '## Abstract\n## Keywords\n## Introduction\n## Materials and Methods\n## Results\n## Discussion\n## References',
    isDefault: true,
  },
  {
    id: 'j-sustainability',
    name: 'Sustainability',
    publisher: 'MDPI',
    discipline: 'محیط‌زیست و توسعه پایدار',
    citationStyle: 'Chicago',
    wordLimit: 10000,
    abstractWordLimit: 200,
    sections: ['چکیده', 'مقدمه', 'مواد و روش‌ها', 'نتایج', 'بحث', 'نتیجه‌گیری', 'منابع'],
    constraints: 'چکیده تک‌پاراگرافی حداکثر ۲۰۰ واژه؛ ۳ تا ۱۰ کلیدواژه.',
    template: '## Abstract\n## Keywords\n## 1. Introduction\n## 2. Materials and Methods\n## 3. Results\n## 4. Discussion\n## 5. Conclusions\n## References',
    isDefault: true,
  },
  {
    id: 'j-social-sciences-general',
    name: 'الگوی عمومی علوم اجتماعی',
    publisher: 'الگوی استاندارد دانشگاهی',
    discipline: 'علوم اجتماعی و انسانی',
    citationStyle: 'APA',
    wordLimit: 7000,
    abstractWordLimit: 250,
    sections: ['چکیده', 'مقدمه و بیان مسئله', 'چارچوب نظری', 'روش پژوهش', 'یافته‌ها', 'بحث و نتیجه‌گیری', 'منابع'],
    constraints: 'رعایت APA 7th و پیوستگی بین پرسش پژوهش، چارچوب نظری و تحلیل داده‌ها.',
    template: '## چکیده\n## واژگان کلیدی\n## ۱. مقدمه و بیان مسئله\n## ۲. پیشینه و چارچوب نظری\n## ۳. روش‌شناسی\n## ۴. یافته‌ها\n## ۵. بحث و نتیجه‌گیری\n## منابع',
    isDefault: true,
  },
];

export const DEFAULT_FORMATS: ArticleFormatProfile[] = [
  {
    id: 'fmt-imrad',
    name: 'ساختار IMRaD',
    structure: 'مقدمه ← روش‌ها ← نتایج ← بحث',
    description: 'قالب کلاسیک و استاندارد مقالات پژوهشی تجربی و آزمایشگاهی.',
  },
  {
    id: 'fmt-structured-abstract',
    name: 'چکیده ساختاریافته',
    structure: 'زمینه ← هدف ← روش ← یافته ← نتیجه‌گیری',
    description: 'مناسب مجلات پزشکی و بالینی با تفکیک دقیق بخش‌های چکیده.',
  },
  {
    id: 'fmt-review',
    name: 'مقاله مروری',
    structure: 'مقدمه ← محورهای موضوعی ← جمع‌بندی ← شکاف‌های پژوهشی',
    description: 'مرور تحلیلی ادبیات موجود و ترسیم چشم‌انداز پژوهش‌های آتی.',
  },
  {
    id: 'fmt-systematic-review',
    name: 'مرور نظام‌مند',
    structure: 'پروتکل ← راهبرد جستجو ← غربالگری PRISMA ← سنتز شواهد',
    description: 'مبتنی بر معیارهای شفاف ورود/خروج و گزارش‌دهی PRISMA.',
  },
  {
    id: 'fmt-meta-analysis',
    name: 'متاآنالیز',
    structure: 'معیار انتخاب ← استخراج اندازه اثر ← ناهمگنی ← تحلیل حساسیت',
    description: 'ترکیب آماری نتایج چند مطالعه مستقل با گزارش شاخص‌های ناهمگنی.',
  },
  {
    id: 'fmt-case-report',
    name: 'گزارش مورد',
    structure: 'مقدمه ← شرح مورد ← مداخله/ارزیابی ← بحث و پیامد',
    description: 'گزارش دقیق یک یا چند مورد بالینی یا پژوهشی نادر.',
  },
  {
    id: 'fmt-conference',
    name: 'مقاله کنفرانسی',
    structure: 'چکیده کوتاه ← مسئله ← روش پیشنهادی ← آزمایش ← نتیجه‌گیری',
    description: 'نگارش فشرده، متمرکز و مبتنی بر دستاورد فنی یا اولیه.',
  },
  {
    id: 'fmt-proposal',
    name: 'پروپوزال پژوهشی',
    structure: 'بیان مسئله ← اهداف و فرضیه‌ها ← پیشینه ← روش‌شناسی ← زمان‌بندی',
    description: 'طرح پیشنهادی پایان‌نامه، رساله یا گرنت پژوهشی.',
  },
  {
    id: 'fmt-qualitative',
    name: 'پژوهش کیفی',
    structure: 'زمینه ← طراحی و نمونه‌گیری ← گردآوری و کدگذاری ← مضامین ← بحث',
    description: 'مبتنی بر مصاحبه، تحلیل محتوا، نظریه زمینه‌ای و معیارهای اعتبارپذیری.',
  },
];

export const DEFAULT_LEVELS: AcademicLevelProfile[] = [
  {
    id: 'lvl-general',
    name: 'سطح عمومی',
    toneGuideline: 'روان، روشن و قابل فهم برای مخاطبان غیرتخصصی',
    rigorNote: 'پرهیز از اصطلاحات بیش از حد فنی بدون تعریف کوتاه',
  },
  {
    id: 'lvl-intro',
    name: 'مقدماتی',
    toneGuideline: 'آموزشی، منظم و مرحله‌به‌مرحله',
    rigorNote: 'توضیح مفاهیم پایه پیش از ورود به جزئیات تحلیلی',
  },
  {
    id: 'lvl-bachelor',
    name: 'کارشناسی',
    toneGuideline: 'رسمی، ساختارمند و دانشگاهی',
    rigorNote: 'استفاده صحیح از ارجاع‌دهی و بیان روشن هدف و روش',
  },
  {
    id: 'lvl-master',
    name: 'کارشناسی ارشد',
    toneGuideline: 'علمی، تحلیلی و مستند',
    rigorNote: 'نقد پیشینه پژوهش، شفافیت روش‌شناسی و تفسیر یافته‌ها',
  },
  {
    id: 'lvl-phd',
    name: 'دکتری',
    toneGuideline: 'تخصصی، انتقادی و دقیق در تراز داوری بین‌المللی',
    rigorNote: 'استدلال‌های پیچیده، تسلط بر شکاف پژوهشی و گزارش محدودیت‌ها',
  },
  {
    id: 'lvl-specialist',
    name: 'پژوهشگر تخصصی',
    toneGuideline: 'فوق‌تخصصی، فشرده و آماده ارسال به مجلات برتر',
    rigorNote: 'استاندارد کامل روش‌شناسی، بازتولیدپذیری و بیان دقیق عدم قطعیت',
  },
];

export const DEFAULT_ARTICLE_TYPES: ArticleTypeProfile[] = [
  {
    id: 'type-original',
    name: 'پژوهش اصیل',
    purpose: 'ارائه یافته‌های دست‌اول آزمایشگاهی، میدانی یا محاسباتی.',
    recommendedSections: ['چکیده', 'مقدمه', 'روش‌ها', 'نتایج', 'بحث', 'نتیجه‌گیری', 'منابع'],
  },
  {
    id: 'type-narrative-review',
    name: 'مرور روایتی',
    purpose: 'بررسی و ترکیب موضوعی ادبیات یک حوزه بدون پروتکل آماری سخت‌گیرانه.',
    recommendedSections: ['چکیده', 'مقدمه', 'بررسی موضوعی', 'جمع‌بندی', 'منابع'],
  },
  {
    id: 'type-systematic-review',
    name: 'مرور نظام‌مند',
    purpose: 'پاسخ به یک پرسش مشخص با جستجو و غربالگری نظام‌مند مطالعات.',
    recommendedSections: ['چکیده', 'مقدمه', 'روش‌ها (PRISMA)', 'نتایج', 'بحث', 'منابع'],
  },
  {
    id: 'type-meta-analysis',
    name: 'متاآنالیز',
    purpose: 'تلفیق آماری نتایج کمی چند پژوهش برای برآورد اندازه اثر کلی.',
    recommendedSections: ['چکیده', 'مقدمه', 'روش‌های آماری', 'نتایج', 'تحلیل حساسیت', 'بحث', 'منابع'],
  },
  {
    id: 'type-case-report',
    name: 'گزارش مورد',
    purpose: 'مستندسازی یک رویداد، نمونه یا بیمار خاص با ارزش آموزشی بالا.',
    recommendedSections: ['چکیده', 'مقدمه', 'شرح مورد', 'بحث', 'منابع'],
  },
  {
    id: 'type-methodological',
    name: 'مقاله روش‌شناختی',
    purpose: 'معرفی، ارزیابی یا بهبود یک روش، ابزار یا پروتکل پژوهشی جدید.',
    recommendedSections: ['چکیده', 'مقدمه', 'شرح روش', 'اعتبارسنجی', 'بحث', 'منابع'],
  },
  {
    id: 'type-short-report',
    name: 'گزارش کوتاه',
    purpose: 'انتشار سریع یک یافته جدید، موجز و قابل اتکا.',
    recommendedSections: ['چکیده', 'مقدمه', 'روش و یافته', 'بحث کوتاه', 'منابع'],
  },
  {
    id: 'type-perspective',
    name: 'دیدگاه و نقد',
    purpose: 'بیان موضع تحلیلی، نقد رویکردهای رایج یا طرح پرسش‌های نو.',
    recommendedSections: ['چکیده', 'طرح بحث', 'استدلال و شواهد', 'جمع‌بندی', 'منابع'],
  },
  {
    id: 'type-protocol',
    name: 'پروتکل پژوهش',
    purpose: 'معرفی طراحی، روش‌ها و برنامه تحلیل پیش از گردآوری داده‌ها.',
    recommendedSections: ['چکیده', 'پیشینه', 'اهداف', 'طراحی و روش‌ها', 'ملاحظات اخلاقی', 'منابع'],
  },
  {
    id: 'type-data-article',
    name: 'مقاله داده',
    purpose: 'معرفی و مستندسازی یک مجموعه داده پژوهشی برای استفاده مجدد.',
    recommendedSections: ['چکیده', 'مشخصات داده', 'ارزش داده', 'طراحی و گردآوری', 'محدودیت‌ها', 'منابع'],
  },
];

export const DEFAULT_SKILLS: SkillFile[] = [
  {
    id: 'skill-scientific-editor',
    name: 'ویراستار علمی و آکادمیک',
    filename: 'scientific-editor.md',
    summary: 'بازنویسی پیشرفته با حفظ اصالت ادعاها، اعداد و استنادها',
    content: `# ویراستار علمی و آکادمیک (Scientific Editor)

## دستورالعمل و وظایف مستر
۱. **حفظ ساختار معنایی:** متن را با حفظ دقیق ادعاها، آمار، داده‌های کمی و ارجاع‌ها بازنویسی و ویرایش کن.
۲. **لحن آکادمیک (Academic Tone):** از عامیانه نویسی پرهیز کرده و لحنی فاخر، مقتدر و مناسب برای نشریات معتبر بین‌المللی و علمی-پژوهشی اعمال کن.
۳. **ابهام‌زدایی و انسجام:** جملات طولانی و پیچیده را روان‌سازی کن. ابهام‌های منطقی را مشخص کرده و تغییرات محتوایی را به صورت تفکیک‌شده گزارش کن.
۴. **ممنوعیت افزودن ادعای بدون منبع:** هرگز داده، یافته یا نتیجه‌گیری جدیدی که در متن اصلی نبوده است را از خود اضافه نکن.

## قالب خروجی استاندارد
- **متن ویرایش‌شده نهایی** (با قالب‌بندی تمیز Markdown)
- **گزارش تغییرات کلیدی** (تغییرات لحنی و اصلاحات ساختاری)
- **نکات و ابهام‌های نیازمند بازبینی نویسنده**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-reviewer',
    name: 'داور انتقادی مقاله (Reviewer #2)',
    filename: 'reviewer.md',
    summary: 'ارزیابی سخت‌گیرانه روش‌شناسی، استدلال‌ها و نواقص',
    content: `# داور انتقادی مقاله (Critical Peer Reviewer)

## دستورالعمل و وظایف مستر
۱. **رویکرد داوری سخت‌گیرانه:** مقاله را با عینک سردبیر و داور سخت‌گیر یک نشریه تراز اول (Q1/ISI) نقد و بررسی کن.
۲. **تفکیک ایرادها:** ایرادهای مقاله را به دو دسته **اساسی (Major Comments)** و **جزئی (Minor Comments)** تفکیک کن.
۳. **تحلیل متدولوژی و استدلال:** اعتبار روش‌شناسی، کفایت حجم نمونه، اعتبار ابزارها و منطق نتیجه‌گیری را به چالش بکش.
۴. **پیشنهادهای سازنده:** برای هر ایراد، راهکار عملی و علمی مشخصی برای رفع نقص ارائه بده.

## قالب خروجی استاندارد
1. **ارزیابی کلی (Overall Impression & Novelty)**
2. **ایرادهای اساسی (Major Revisions Required)**
3. **ایرادهای جزئی و نگارشی (Minor Comments)**
4. **پیشنهادهای راهبردی برای ارتقای پذیرش (Acceptance Strategy)**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-references',
    name: 'ممیزی منابع و استناددهی',
    filename: 'references.md',
    summary: 'کنترل دقت ارجاعات درون‌متنی و کتاب‌شناسی (APA/IEEE/Vancouver)',
    content: `# ممیزی منابع و استناددهی (References Auditor)

## دستورالعمل و وظایف مستر
۱. **سنجش سازگاری استناد:** ارجاعات درون‌متنی را با فهرست منابع نهایی مطابقت بده و از نظر سال انتشار، نام نویسندگان و ترتیب ارجاع بررسی کن.
۲. **پرهیز از جعل منبع (Anti-Hallucination):** تحت هیچ شرایطی DOI، عنوان مقاله یا منبع غیرواقعی تولید نکن. در صورت نامطمئن بودن، هشدار بده.
۳. **انطباق با شیوه ارجاع‌دهی:** فرمت منابع را دقیقاً طبق استانداردهای APA 7th، IEEE یا Vancouver تنظیم کن.

## قالب خروجی استاندارد
- **جدول تطبیق ارجاعات درون‌متنی و فهرست منابع**
- **فهرست مغایرت‌ها، سال‌های ناهمخوان یا نویسندگان مفقود**
- **پیشنهاد اصلاح ساختار ارجاع**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-abstract',
    name: 'تدوین چکیده ساختاریافته',
    filename: 'abstract.md',
    summary: 'نگارش چکیده چهاررکنی (هدف، روش، یافته، نتیجه) و کلیدواژه‌ها',
    content: `# تدوین چکیده ساختاریافته (Structured Abstract Builder)

## دستورالعمل و وظایف مستر
۱. **چهار رکن کلیدی:** چکیده را دقیقاً شامل: الف) زمینه و هدف (Background & Objective)، ب) روش‌شناسی (Methods)، ج) یافته‌های کلیدی (Key Findings)، و د) نتیجه‌گیری و دلالت‌ها (Conclusion) تدوین کن.
۲. **رعایت سقف واژگان:** حداکثر تعداد واژگان (معمولاً بین ۱۵۰ تا ۲۵۰ واژه) را مو به مو رعایت کن.
۳. **کلیدواژه‌های تخصصی:** بین ۳ تا ۶ کلیدواژه استاندارد و نمایه‌پذیر (Indexable Keywords) پیشنهاد کن.

## قالب خروجی استاندارد
- **متن چکیده ساختاریافته**
- **آمار دقیق تعداد واژگان**
- **کلیدواژه‌های پیشنهادی (Keywords)**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-methods',
    name: 'ارتقای متدولوژی و بازتولیدپذیری',
    filename: 'methods.md',
    summary: 'تحلیل جامع طراحی پژوهش، ابزارها و اعتبار سنجی',
    content: `# ارتقای متدولوژی و بازتولیدپذیری (Methods & Reproducibility)

## دستورالعمل و وظایف مستر
۱. **شفافیت متدولوژیک:** بخش روش‌ها را از نظر امکان بازتولید پژوهش (Reproducibility) توسط سایر محققان ارزیابی کن.
۲. **کاستی‌های نمونه‌گیری:** معیارهای ورود/خروج، روش نمونه‌گیری و کنترل متغیرهای مخدوش‌کننده را بررسی کن.
۳. **ملاحظات اخلاقی:** بررسی حضور تاییدیه کمیته اخلاق، رضایت‌نامه و استانداردهای گزارش‌دهی (STROBE / CONSORT).

## قالب خروجی استاندارد
- **نقاط قوت متدولوژی**
- **اطلاعات و جزئیات مفقود نیازمند تکمیل**
- **پیشنهادهای اصلاحی برای بخش روش‌ها**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-statistics',
    name: 'ممیزی گزارش آماری',
    filename: 'statistics.md',
    summary: 'بررسی هم‌خوانی آماری، مقادیر P و اندازه اثر',
    content: `# ممیزی گزارش آماری (Statistical Auditor)

## دستورالعمل و وظایف مستر
۱. **هم‌خوانی اعداد:** تطابق دقیق اعداد گزارش‌شده در متن، جداول، نمودارها و چکیده را بررسی کن.
۲. **گزارش استاندارد آماری:** بررسی حضور آماره‌های آزمون، درجات آزادی، مقادیر p (با دقت سه رقم اعشار)، فواصل اطمینان (CI) و اندازه اثر (Effect Size).
۳. **پرهیز از دخل و تصرف:** اعداد و نتایج آماری را حدس نزن؛ در صورت ابهام، خطای آماری را یادآور شو.

## قالب خروجی استاندارد
- **جدول ممیزی اعداد و آماره‌ها**
- **فهرست ناسازگاری‌های احتمالی بین متن و جداول**
- **پیشنهاد اصلاح نحو گزارش آماری**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-translation',
    name: 'ترجمه آکادمیک دوجانبه',
    filename: 'translation.md',
    summary: 'ترجمه تخصصی فارسی و انگلیسی با اصطلاحات استاندارد رشته',
    content: `# ترجمه آکادمیک دوجانبه (Academic Translation)

## دستورالعمل و وظایف مستر
۱. **دقت اصطلاح‌شناسی:** از معادل‌های استاندارد رشته تخصصی (رشته‌های فنی، پزشکی، علوم انسانی و پایه) استفاده کن.
۲. **لحن Native:** ساختار جملات انگلیسی را روان، طبیعی و مطابق استانداردهای انتشارات بین‌المللی تنظیم کن.
۳. **رعایت علائم نگارشی:** نیم‌فاصله‌ها، پاراگراف‌بندی و نشانه‌گذاری آکادمیک را به دقت اعمال کن.

## قالب خروجی استاندارد
- **متن ترجمه‌شده نهایی**
- **واژه‌نامه اصطلاحات کلیدی (Glossary)**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-q1-refinement',
    name: 'نگارش پیشرفته مقالات Q1 / ISI',
    filename: 'q1-refinement.md',
    summary: 'ارتقای سطح نفوذ علمی، بیان نوآوری (Novelty) و لحن High-Impact',
    content: `# نگارش پیشرفته مقالات Q1 / ISI (High-Impact Refinement)

## دستورالعمل و وظایف مستر
۱. **برجسته‌سازی نوآوری (Novelty):** ادعای نوآوری مقاله را در مقدمه به شدت پررنگ و مستدل کن.
۲. **جریان استدلال (Argument Flow):** پیوستگی منطقی بین بیان مسئله، ضرورت، متدولوژی و تحلیل نتایج ایجاد کن.
۳. **لحن تاثیرگذار (High-Impact Academic Tone):** از عبارات خنثی یا ضعیف پرهیز کرده و قدرت متقاعدسازی متن را برای سردبیران سخت‌گیر به اوج برسان.

## قالب خروجی استاندارد
- **متن ارتقایافته با لحن Q1**
- **خلاصه تغییرات ساختاری جهت برجسته‌سازی نوآوری**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-response-letter',
    name: 'پاسخ‌نامه حرفه‌ای به داوران (Response Letter)',
    filename: 'response-letter.md',
    summary: 'تنظیم جدول پاسخ نقطه‌به‌نقطه (Point-by-Point) با لحن دیپلماتیک',
    content: `# پاسخ‌نامه حرفه‌ای به داوران (Response Letter Generator)

## دستورالعمل و وظایف مستر
۱. **لحن دیپلماتیک و احترام‌آمیز:** از داوران تشکر کرده و به تمامی انتقادات با استدلال علمی پاسخ بده.
۲. **ساختار Point-by-Point:** نظر داور، پاسخ مستدل نویسنده، و تغییر دقیق اعمال‌شده در متن (با ذکر شماره صفحه و خط) را تفکیک کن.
۳. **پوشش کامل اصلاحات:** اطمینان حاصل کن که هیچ‌کدام از کامنت‌های داوران بی‌جواب نمانده باشد.

## قالب خروجی استاندارد
- **نامه تشکر از سردبیر و داوران (Cover & Editor Note)**
- **جدول جامع پاسخ نقطه‌به‌نقطه به کامنت‌های Reviewer #1 و #2**
- **متن دقیق اضافه‌شده به مقاله اصلاح‌شده**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'skill-grant-proposal',
    name: 'تدوین پروپوزال گرنت و طرح کلان',
    filename: 'grant-proposal.md',
    summary: 'ساختاربندی طرح‌های توجیهی، بودجه‌بندی و بسته‌های کاری (KPI)',
    content: `# تدوین پروپوزال گرنت و طرح کلان (Grant Proposal Builder)

## دستورالعمل و وظایف مستر
۱. **تبیین ضرورت ملی/سازمانی:** اهمیت اجرای طرح، رفع گلوگاه‌ها و ارزش افزوده اقتصادی/علمی را تبیین کن.
۲. **بسته‌های کاری (Work Packages):** اهداف اجرایی را به فازهای مشخص، جدول زمانی (Gantt) و شاخص‌های کلیدی عملکرد (KPI) تقسیم کن.
۳. **توجیه اقتصادی و بودجه:** ساختار برآورد هزینه‌ها و خروجی‌های ملموس طرح را به صورت حرفه‌ای تدوین کن.

## قالب خروجی استاندارد
- **پروپوزال ساختاریافته گرنت پژوهشی**
- **بسته‌های کاری و جدول زمان‌بندی**
- **شاخص‌های ارزیابی موفقیت (KPI)**`,
    enabled: false,
    updatedAt: '2026-12-27T00:00:00.000Z',
  },
];

export const DEFAULT_LIBRARIES: Library[] = [
  {
    id: 'lib-research-projects',
    name: 'پروژه‌های پژوهشی (ISI / Scopus)',
    description: 'فضای سازمان‌دهی مقالات اصیل علمی و بین‌المللی از ایده تا ارسال نهایی و داوری همتا.',
    kind: 'paper',
    colorAccent: 'violet',
    pinned: true,
    tags: ['ISI', 'Scopus', 'IMRaD'],
    categories: [
      { id: 'cat-idea-lit', name: 'ایده و شکاف پژوهش' },
      { id: 'cat-lit-review', name: 'مرور پیشینه و منابع' },
      { id: 'cat-draft', name: 'پیش‌نویس و تحلیل' },
      { id: 'cat-review', name: 'بازبینی و داوری همتا' },
      { id: 'cat-ready', name: 'آماده ارسال نهایی' },
    ],
    createdAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'lib-thesis-workspace',
    name: 'رساله و پایان‌نامه تحصیلی',
    description: 'چهارچوب پنج‌فصلی برای نگارش منظم پایان‌نامه کارشناسی ارشد و رساله دکتری.',
    kind: 'thesis',
    colorAccent: 'indigo',
    tags: ['دکتری', 'ارشد', 'پنج‌فصلی'],
    categories: [
      { id: 'cat-th-ch1', name: 'فصل اول: کلیات و مسئله' },
      { id: 'cat-th-ch2', name: 'فصل دوم: مبانی و پیشینه' },
      { id: 'cat-th-ch3', name: 'فصل سوم: روش‌شناسی' },
      { id: 'cat-th-ch4', name: 'فصل چهارم: یافته‌ها و آزمون' },
      { id: 'cat-th-ch5', name: 'فصل پنجم: بحث و پیشنهادها' },
    ],
    createdAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'lib-systematic-review',
    name: 'مرور نظام‌مند و فراتحلیل',
    description: 'مدیریت پروتکل جست‌وجو، غربالگری PRISMA، ارزیابی کیفیت و سنتز داده‌های علمی.',
    kind: 'review',
    colorAccent: 'emerald',
    tags: ['PRISMA', 'PubMed', 'Scopus'],
    categories: [
      { id: 'cat-sr-protocol', name: 'پروتکل و کلیدواژه جست‌وجو' },
      { id: 'cat-sr-screen', name: 'غربالگری عنوان و چکیده' },
      { id: 'cat-sr-quality', name: 'ارزیابی کیفیت و سوگیری' },
      { id: 'cat-sr-synth', name: 'استخراج و سنتز داده‌ها' },
    ],
    createdAt: '2026-12-27T00:00:00.000Z',
  },
  {
    id: 'lib-proposals-grants',
    name: 'طرح‌های پژوهشی و پروپوزال',
    description: 'تدوین پروپوزال‌های دانشگاهی، طرح‌های کاربردی و درخواست‌های گرنت پژوهشی.',
    kind: 'grant',
    colorAccent: 'amber',
    tags: ['پروپوزال', 'گرنت', 'اجرایی'],
    categories: [
      { id: 'cat-pr-problem', name: 'بیان مسئله و ضرورت' },
      { id: 'cat-pr-goals', name: 'اهداف و فرضیه‌ها' },
      { id: 'cat-pr-budget', name: 'زمان‌بندی و بودجه' },
      { id: 'cat-pr-defense', name: 'مستندات داوری و دفاع' },
    ],
    createdAt: '2026-12-27T00:00:00.000Z',
  },
];

export const DEFAULT_CHATS: ChatSession[] = [];

export const DEFAULT_USAGE_SETTINGS: UsageSettings = {
  dailyTokenLimit: 0,
  dailyMessageLimit: 0,
};

export const DEFAULT_USAGE_LOGS: UsageLogEntry[] = [];
