import type { ChatAttachment, ModelTierId } from '../types';

export interface AutoModelSelection {
  modelId: ModelTierId;
  reason: string;
  confidence: 'high' | 'medium';
}

const MODEL_POWER_RANKS: Record<ModelTierId, 1 | 2 | 3 | 4 | 5> = {
  'gpt-6-3-astra': 5,
  'claude-opus-5-5': 5,
  'gpt-6-2-sol': 4,
  'gemini-4-argon': 4,
  'claude-sonnet-5-5': 4,
  'gpt-6-1-terra': 3,
  'deepseek-v4-pro': 3,
  'gpt-6-luna': 2,
  'gapgpt-gemma-26b-a4b': 1,
  'claude-haiku-5-5': 2,
  'gemini-flash': 1,
  'gpt-flash-nano': 1,
  'deepseek-v4-1-flash': 2,
};

function capSelectionToPowerRank(
  selection: AutoModelSelection,
  maxPowerRank: 1 | 2 | 3 | 4 | 5,
): AutoModelSelection {
  if (MODEL_POWER_RANKS[selection.modelId] <= maxPowerRank) {
    return selection;
  }
  const fallbackModel: ModelTierId =
    maxPowerRank >= 4
      ? 'claude-sonnet-5-5'
      : maxPowerRank === 3
        ? 'gpt-6-1-terra'
        : maxPowerRank === 2
          ? 'gpt-6-luna'
          : 'gemini-flash';
  return {
    modelId: fallbackModel,
    reason: `${selection.reason} (تطبیق‌شده با سقف مدل اشتراک فعلی شما)`,
    confidence: selection.confidence,
  };
}

export function selectModelForPrompt(
  promptText: string,
  attachments: Array<Pick<ChatAttachment, 'kind' | 'size' | 'extractedText'>> = [],
  maxPowerRank: 1 | 2 | 3 | 4 | 5 = 5,
): AutoModelSelection {
  const text = (promptText || '').trim();
  const lower = text.toLowerCase();

  const hasImageOrPdf = attachments.some((a) => a.kind === 'image' || a.kind === 'pdf');
  const hasSpreadsheet = attachments.some((a) => a.kind === 'spreadsheet');
  const totalExtractedChars = attachments.reduce(
    (sum, a) => sum + (a.extractedText?.length || 0),
    0,
  );
  const totalSize = text.length + totalExtractedChars;

  if (!text && attachments.length === 0) {
    return capSelectionToPowerRank(
      {
        modelId: 'claude-sonnet-5-5',
        reason: 'با نوشتن پرامپت یا پیوست فایل، مدل متناسب با کار شما خودکار انتخاب می‌شود.',
        confidence: 'medium',
      },
      maxPowerRank,
    );
  }

  // 4.0 — GPT-6.3-Astra: Complex reasoning, peer review, methodological critique, rebuttal
  if (
    /داوری|نقد|پاسخ به داور|ایراد|روش‌شناسی|روش شناسی|استدلال پیچیده|تضاد|بازبینی عمیق|تحلیل آماری پیچیده|هم‌بستگی|علیّت|فرضیه|محدودیت علمی|peer\s*review|reviewer|rebuttal|critique|methodology\s*audit|causal|complex\s*reasoning|fallacy/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'gpt-6-3-astra',
        reason: 'تشخیص استدلال پیچیده، نقد روش‌شناسی یا داوری علمی مقاله',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 3.5 — Claude-Opus-5-5: Deep specialist scholarly writing (Q1 / Nature / Science / full paper)
  if (
    /\bq1\b|nature|science|lancet|nejm|jama|مقاله کامل|نگارش تخصصی|عمیق|فوق تخصصی|پایان‌نامه|پایان نامه|رساله|دکتری|مرور نظام‌مند|مرور سیستماتیک|فراتحلیل|systematic\s*review|meta[- ]?analysis|full\s*manuscript|in[- ]?depth/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'claude-opus-5-5',
        reason: 'نیاز به نگارش علمی عمیق، تخصصی یا در تراز مجلات سطح بالا',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 3.0 — Gemini-4-Argon: Multimodal or heavy multi-file data analysis
  if (
    hasImageOrPdf ||
    hasSpreadsheet ||
    attachments.length >= 2 ||
    /اکسل|جدول داده|نمودار|تصویر|عکس|شکل|فایل پیوست|چندوجهی|داده سنگین|excel|csv|pdf|chart|figure|image|multimodal|dataset/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'gemini-4-argon',
        reason: 'تحلیل داده‌های چندوجهی (تصویر، PDF، اکسل) یا فایل‌های پیوست',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 3.0 — GPT-6.2-Sol: Logical reasoning, structuring, outline, framework
  if (
    /ساختار|طرح کلی|چارچوب|سرفصل|بخش‌بندی|بخش بندی|منطق|الگوریتم|تطبیق با مجله|هم‌ترازی|معماری مقاله|outline|structure|framework|blueprint|roadmap|logic/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'gpt-6-2-sol',
        reason: 'استدلال منطقی، ساختاردهی یا تطبیق با قالب مجله',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 2.5 — Claude-Sonnet-5-5: Professional rewriting, tone polishing, academic paraphrasing
  if (
    /بازنویسی|اصلاح لحن|لحن علمی|آکادمیک کن|روان‌تر|پارافریز|تلطیف|بهبود متن|ارتقای کیفی|rewrite|paraphrase|polish|academic\s*tone|formalize|refine/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'claude-sonnet-5-5',
        reason: 'بازنویسی حرفه‌ای و ارتقای لحن آکادمیک متن',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 1.5 — GPT-6-Luna: Grammar, spelling, ZWNJ, quick copy-editing
  if (
    /گرامر|املا|نیم‌فاصله|نیم فاصله|غلط|ویراستاری سریع|علائم نگارشی|فاصله‌گذاری|تصحیح|grammar|spell|proofread|typo|punctuation|quick\s*edit/i.test(
      lower,
    )
  ) {
    return {
      modelId: 'gpt-6-luna',
      reason: 'اصلاح گرامری، املایی یا ویراستاری سریع',
      confidence: 'high',
    };
  }

  // 1.0 — Claude-Haiku-5-5: Summarization & key point extraction
  if (
    /خلاصه|چکیده‌سازی|نکات کلیدی|بولت|استخراج|جمع‌بندی|جمع بندی|مختصر|summarize|summary|bullet|extract|key\s*points|tldr/i.test(
      lower,
    )
  ) {
    return {
      modelId: 'claude-haiku-5-5',
      reason: 'خلاصه‌سازی و استخراج سریع نکات کلیدی',
      confidence: 'high',
    };
  }

  // 2.0 — DeepSeek-V4-Pro: Heavy/long input text with controlled cost
  if (totalSize >= 1200) {
    return capSelectionToPowerRank(
      {
        modelId: 'deepseek-v4-pro',
        reason: 'پردازش متن حجیم یا طولانی با هزینه کنترل‌شده',
        confidence: 'medium',
      },
      maxPowerRank,
    );
  }

  // 2.0 — GPT-6.1-Terra: Standard drafting & section writing
  if (
    /پیش‌نویس|پیش نویس|بنویس|تدوین|توسعه|بسط|مقدمه|چکیده|بحث|نتیجه‌گیری|مواد و روش|یافته‌ها|draft|write|section|introduction|abstract|discussion|conclusion/i.test(
      lower,
    )
  ) {
    return capSelectionToPowerRank(
      {
        modelId: 'gpt-6-1-terra',
        reason: 'تدوین پیش‌نویس و نگارش استاندارد بخش‌های مقاله',
        confidence: 'high',
      },
      maxPowerRank,
    );
  }

  // 0.5 — Gemini-Flash: Short, quick, simple utility requests
  if (text.length <= 100) {
    return {
      modelId: 'gemini-flash',
      reason: 'درخواست کوتاه و سریع با نیاز پردازشی پایه',
      confidence: 'medium',
    };
  }

  // Fallback for general medium academic prompts
  return capSelectionToPowerRank(
    {
      modelId: 'gpt-6-1-terra',
      reason: 'نگارش و ویرایش استاندارد برای درخواست علمی عمومی',
      confidence: 'medium',
    },
    maxPowerRank,
  );
}
