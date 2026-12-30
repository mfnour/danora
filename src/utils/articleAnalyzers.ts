import type { JournalProfile } from '../types';
import { countWordsAndChars, formatPersianNumber } from './articleLogic';
import {
  getReportingGuidelineConfig,
  getResearchScopeConfig,
  getStrictnessConfig,
  type DigitStyle,
  type EvaluationSettings,
} from './evaluationConfig';

const PERSIAN_STOP_WORDS = new Set([
  'و', 'در', 'به', 'از', 'که', 'این', 'را', 'با', 'برای', 'آن', 'است', 'می', 'شود', 'شد',
  'های', 'ها', 'یک', 'یا', 'تا', 'بر', 'نیز', 'بود', 'دارد', 'هم', 'اما', 'اگر', 'چون',
  'خود', 'ما', 'شما', 'آنها', 'او', 'بی', 'پس', 'هر', 'چه', 'همه', 'باید', 'توان', 'شده',
  'مورد', 'بین', 'روی', 'دیگر', 'تر', 'ترین', 'کند', 'کنند', 'بوده', 'خواهد', 'باشد', 'نیست',
  'طور', 'صورت', 'عنوان', 'بخش', 'مقاله', 'پژوهش', 'مطالعه', 'تحقیق', 'نتایج',
]);

const ENGLISH_STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'had', 'not', 'but', 'can', 'will', 'would', 'into', 'more', 'also', 'such', 'than',
  'then', 'they', 'their', 'there', 'which', 'when', 'where', 'while', 'about', 'using',
  'used', 'based', 'between', 'through', 'these', 'those', 'both', 'each', 'only', 'study',
  'paper', 'article', 'results', 'method', 'methods',
]);

const INFORMAL_TERMS = [
  'خیلی', 'واقعاً', 'واقعا', 'اینطوری', 'اونطوری', 'یه جورایی', 'عالی', 'فوق‌العاده',
  'بی‌نظیر', 'شگفت‌انگیز', 'انقلابی', 'باحال', 'مطمئناً', 'قطعاً', 'همه‌چیز',
  'very', 'really', 'awesome', 'amazing', 'huge', 'stuff', 'things', 'totally', 'definitely',
  'obviously', 'literally', 'crazy', 'kind of', 'sort of', 'a lot of',
];

const ABSOLUTE_CLAIM_TERMS = [
  'همیشه', 'هرگز', 'ثابت می‌کند', 'ثابت شد', 'بدون شک', 'صد درصد', 'کاملاً قطعی',
  'proves', 'proven', 'always', 'never', 'undoubtedly', 'guaranteed', '100%', 'conclusively proves',
];

const HEDGING_TERMS = [
  'نشان می‌دهد', 'پیشنهاد می‌کند', 'احتمالاً', 'ممکن است', 'به نظر می‌رسد', 'در حدود',
  'suggests', 'indicates', 'may', 'might', 'could', 'likely', 'approximately', 'potentially',
];

export interface ReadabilityOptions {
  maxWordsPerSentence?: number;
  informalPenaltyPerHit?: number;
  lengthPenaltyScale?: number;
  minHedgingCount?: number;
  maxInformalHits?: number;
}

export interface ReadabilityReport {
  sentenceCount: number;
  avgWordsPerSentence: number;
  longSentencesCount: number;
  longSentenceSamples: string[];
  paragraphCount: number;
  avgWordsPerParagraph: number;
  readingTimeMinutes: number;
  informalHits: Array<{ term: string; count: number }>;
  hedgingHits: number;
  academicScore: number; // 0-100 structural tone cleanliness indicator
  maxWordsPerSentenceUsed: number;
  hedgingDeficit: boolean;
  informalExceeded: boolean;
}

function splitSentences(text: string): string[] {
  return text
    .replace(/^#{1,6}\s+.*$/gm, '')
    .split(/[.؟!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => countWordsAndChars(s).wordCount >= 3);
}

export function analyzeReadabilityAndTone(
  text: string,
  options?: ReadabilityOptions,
): ReadabilityReport {
  const maxWordsPerSentenceUsed = options?.maxWordsPerSentence ?? 35;
  const informalPenaltyPerHit = options?.informalPenaltyPerHit ?? 6;
  const lengthPenaltyScale = options?.lengthPenaltyScale ?? 1;
  const minHedgingCount = options?.minHedgingCount ?? 0;
  const maxInformalHits = options?.maxInformalHits ?? 99;

  const { wordCount } = countWordsAndChars(text);
  const sentences = splitSentences(text);
  const paragraphs = text
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#{1,6}\s/.test(p));

  const sentenceLengths = sentences.map((s) => countWordsAndChars(s).wordCount);
  const avgWordsPerSentence =
    sentences.length > 0
      ? Math.round((sentenceLengths.reduce((a, b) => a + b, 0) / sentences.length) * 10) / 10
      : 0;

  const longSentences = sentences.filter((_, idx) => sentenceLengths[idx] > maxWordsPerSentenceUsed);
  const avgWordsPerParagraph =
    paragraphs.length > 0 ? Math.round(wordCount / paragraphs.length) : 0;
  const readingTimeMinutes = Math.max(wordCount > 0 ? 1 : 0, Math.ceil(wordCount / 210));

  const lower = text.toLowerCase();
  const informalHits: Array<{ term: string; count: number }> = [];
  for (const term of INFORMAL_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = /[a-z]/i.test(term)
      ? new RegExp(`\\b${escaped}\\b`, 'gi')
      : new RegExp(escaped, 'g');
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      informalHits.push({ term, count: matches.length });
    }
  }

  let hedgingHits = 0;
  for (const term of HEDGING_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = /[a-z]/i.test(term)
      ? new RegExp(`\\b${escaped}\\b`, 'gi')
      : new RegExp(escaped, 'g');
    hedgingHits += (lower.match(regex) || []).length;
  }

  const totalInformalCount = informalHits.reduce((s, h) => s + h.count, 0);
  const informalPenalty = Math.min(50, totalInformalCount * informalPenaltyPerHit);
  const avgWarningThreshold = Math.max(18, maxWordsPerSentenceUsed - 1);
  const avgCautionThreshold = Math.max(15, maxWordsPerSentenceUsed - 7);
  const baseLengthPenalty =
    avgWordsPerSentence > avgWarningThreshold
      ? 20
      : avgWordsPerSentence > avgCautionThreshold
        ? 10
        : 0;
  const lengthPenalty = Math.round(baseLengthPenalty * lengthPenaltyScale);
  const longRatioPenalty =
    sentences.length > 0 && longSentences.length / sentences.length > 0.3
      ? Math.round(15 * lengthPenaltyScale)
      : 0;
  const hedgingDeficit = wordCount >= 40 && minHedgingCount > 0 && hedgingHits < minHedgingCount;
  const hedgingPenalty = hedgingDeficit ? Math.min(12, (minHedgingCount - hedgingHits) * 3) : 0;

  const academicScore =
    wordCount === 0
      ? 0
      : Math.max(0, 100 - informalPenalty - lengthPenalty - longRatioPenalty - hedgingPenalty);

  return {
    sentenceCount: sentences.length,
    avgWordsPerSentence,
    longSentencesCount: longSentences.length,
    longSentenceSamples: longSentences
      .slice(0, 3)
      .map((s) => s.slice(0, 120) + (s.length > 120 ? '…' : '')),
    paragraphCount: paragraphs.length,
    avgWordsPerParagraph,
    readingTimeMinutes,
    informalHits,
    hedgingHits,
    academicScore,
    maxWordsPerSentenceUsed,
    hedgingDeficit,
    informalExceeded: totalInformalCount > maxInformalHits,
  };
}

export interface AbstractOptions {
  minKeywords?: number;
  maxKeywords?: number;
  strictStructured?: boolean;
}

export interface AbstractAnalysisReport {
  found: boolean;
  abstractText: string;
  wordCount: number;
  wordLimit: number;
  isOverLimit: boolean;
  hasBackground: boolean;
  hasMethods: boolean;
  hasFindings: boolean;
  hasConclusion: boolean;
  hasForbiddenCitations: boolean;
  keywords: string[];
  keywordCount: number;
  minKeywords: number;
  maxKeywords: number;
  keywordsInRange: boolean;
  structuredScorePct: number;
}

export function analyzeAbstractAndKeywords(
  text: string,
  abstractLimit = 250,
  options?: AbstractOptions,
): AbstractAnalysisReport {
  const minKeywords = options?.minKeywords ?? 3;
  const maxKeywords = options?.maxKeywords ?? 8;
  const normalized = text.replace(/\r\n/g, '\n');
  const absMatch =
    /(?:^|\n)\s*(?:#{1,4}\s*|\*{2}\s*)?(?:چکیده(?:\s*ساختاریافته)?|abstract)\s*(?:\*{2})?\s*:?\s*\n([\s\S]*?)(?=\n\s*(?:#{1,4}\s|\*{2}(?:کلید|واژگان|keywords)|---)|$)/i.exec(
      normalized,
    );

  const abstractText = absMatch ? absMatch[1].trim() : '';
  const { wordCount } = countWordsAndChars(abstractText);

  const kwMatch =
    /(?:کلید\s*واژه‌ها|کلیدواژه‌ها|واژگان\s*کلیدی|keywords)\s*\*?\*?\s*:?\s*([^\n]+)/i.exec(normalized);
  const keywords = kwMatch
    ? kwMatch[1]
        .replace(/[*_`]/g, '')
        .split(/[،,;؛]/)
        .map((k) => k.trim())
        .filter((k) => k.length > 1)
    : [];

  const lower = abstractText.toLowerCase();
  const hasBackground = /زمینه|هدف|مقدمه|مسئله|background|objective|aim|purpose/.test(lower);
  const hasMethods = /روش|متد|داده‌ها|نمونه|method|approach|design|material/.test(lower);
  const hasFindings = /یافته|نتیجه|دقت|کاهش|افزایش|result|finding|achiev|show/.test(lower);
  const hasConclusion = /تفسیر|نتیجه‌گیری|پیشنهاد|کاربرد|conclusion|interpretation|implication/.test(lower);
  const hasForbiddenCitations = /\[\d+\]|\([A-Za-z\u0600-\u06FF]+[,،]\s*(?:19|20|13|14)\d{2}\)/.test(
    abstractText,
  );
  const structuredScorePct = Math.round(
    ([hasBackground, hasMethods, hasFindings, hasConclusion].filter(Boolean).length / 4) * 100,
  );

  return {
    found: Boolean(abstractText),
    abstractText,
    wordCount,
    wordLimit: abstractLimit,
    isOverLimit: abstractLimit > 0 && wordCount > abstractLimit,
    hasBackground,
    hasMethods,
    hasFindings,
    hasConclusion,
    hasForbiddenCitations,
    keywords,
    keywordCount: keywords.length,
    minKeywords,
    maxKeywords,
    keywordsInRange: keywords.length >= minKeywords && keywords.length <= maxKeywords,
    structuredScorePct,
  };
}

export interface WordStatsReport {
  wordCount: number;
  charWithSpaces: number;
  charWithoutSpaces: number;
  uniqueWordCount: number;
  lexicalDiversityPct: number;
  headingCount: number;
  tableCount: number;
  listItemCount: number;
  topRepeatedWords: Array<{ word: string; count: number }>;
}

export function analyzeWordStatsAndRepetition(text: string): WordStatsReport {
  const { wordCount } = countWordsAndChars(text);
  const charWithSpaces = text.length;
  const charWithoutSpaces = text.replace(/\s+/g, '').length;
  const headingCount = (text.match(/^#{1,6}\s+.+/gm) || []).length;
  const tableCount = (text.match(/^\|[\s:|-]+\|$/gm) || []).length;
  const listItemCount = (text.match(/^(?:\s*[-*•]|\s*\d+\.)\s+/gm) || []).length;

  const cleanedTokens = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[^\p{L}\p{N}\s‌]/gu, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w));

  const uniqueSet = new Set(cleanedTokens);
  const freq = new Map<string, number>();
  for (const tok of cleanedTokens) {
    if (PERSIAN_STOP_WORDS.has(tok) || ENGLISH_STOP_WORDS.has(tok)) continue;
    freq.set(tok, (freq.get(tok) || 0) + 1);
  }

  const topRepeatedWords = [...freq.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  const lexicalDiversityPct =
    cleanedTokens.length > 0 ? Math.round((uniqueSet.size / cleanedTokens.length) * 100) : 0;

  return {
    wordCount,
    charWithSpaces,
    charWithoutSpaces,
    uniqueWordCount: uniqueSet.size,
    lexicalDiversityPct,
    headingCount,
    tableCount,
    listItemCount,
    topRepeatedWords,
  };
}

export interface ClaimsOptions {
  maxAbsoluteClaims?: number;
  requireStats?: boolean;
}

export interface ClaimsAndEvidenceReport {
  absoluteClaims: Array<{ term: string; count: number }>;
  totalAbsoluteClaimCount: number;
  maxAbsoluteClaimsAllowed: number;
  exceedsClaimThreshold: boolean;
  claimRiskLevel: 'low' | 'medium' | 'high';
  statisticalMentions: Array<{ pattern: string; count: number }>;
  missingRequiredStats: boolean;
  placeholders: string[];
  figureTableRefs: number;
}

export function analyzeClaimsAndPlaceholders(
  text: string,
  options?: ClaimsOptions,
): ClaimsAndEvidenceReport {
  const maxAbsoluteClaimsAllowed = options?.maxAbsoluteClaims ?? 2;
  const requireStats = Boolean(options?.requireStats);
  const lower = text.toLowerCase();
  const absoluteClaims: Array<{ term: string; count: number }> = [];
  for (const term of ABSOLUTE_CLAIM_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = lower.match(new RegExp(escaped, 'gi'));
    if (matches && matches.length > 0) {
      absoluteClaims.push({ term, count: matches.length });
    }
  }
  const totalAbsoluteClaimCount = absoluteClaims.reduce((s, c) => s + c.count, 0);

  const statDefs: Array<{ label: string; regex: RegExp }> = [
    { label: 'p-value', regex: /\bp\s*[<>=]\s*0?\.\d+/gi },
    { label: 'CI (فاصله اطمینان)', regex: /95%\s*ci|فاصله\s*اطمینان\s*[۹9][۵5]/gi },
    { label: 'AUC / ROC', regex: /\b(?:auc|roc)\b/gi },
    { label: 'Mean / SD', regex: /\b(?:sd|std|rmse|mae|f1)\s*[:=]/gi },
    { label: 'حجم نمونه (n=)', regex: /\bn\s*=\s*\d+/gi },
    { label: 'I² / ناهمگنی', regex: /\bi\^?2\s*[:=]|i²\s*[:=]/gi },
  ];
  const statisticalMentions = statDefs
    .map((d) => ({ pattern: d.label, count: (text.match(d.regex) || []).length }))
    .filter((s) => s.count > 0);

  const placeholderMatches =
    text.match(/\[(?:مقدار|تعداد|درصد|نام|سال|منبع|TBD|TODO|INSERT|XX)[^\]]*\]/gi) || [];
  const placeholders = [...new Set(placeholderMatches)];

  const figureTableRefs = (
    text.match(/(?:شکل|جدول|نمودار|fig\.?|figure|table)\s*[۰-۹\d]+/gi) || []
  ).length;

  const exceedsClaimThreshold = totalAbsoluteClaimCount > maxAbsoluteClaimsAllowed;
  const missingRequiredStats =
    requireStats && text.trim().length > 0 && statisticalMentions.length === 0;
  const claimRiskLevel: 'low' | 'medium' | 'high' =
    placeholders.length > 0 || (exceedsClaimThreshold && totalAbsoluteClaimCount >= maxAbsoluteClaimsAllowed + 2)
      ? 'high'
      : exceedsClaimThreshold || missingRequiredStats
        ? 'medium'
        : 'low';

  return {
    absoluteClaims,
    totalAbsoluteClaimCount,
    maxAbsoluteClaimsAllowed,
    exceedsClaimThreshold,
    claimRiskLevel,
    statisticalMentions,
    missingRequiredStats,
    placeholders,
    figureTableRefs,
  };
}

export interface PersianOrthographyIssue {
  id: string;
  label: string;
  count: number;
  suggestion: string;
}

export interface PersianOrthographyOptions {
  digitStyle?: DigitStyle;
  checkDigits?: boolean;
}

export interface PersianOrthographyReport {
  totalIssues: number;
  arabicYehCount: number;
  arabicKafCount: number;
  missingZwnjMiCount: number;
  missingZwnjPluralCount: number;
  spacingIssueCount: number;
  mixedDigitsWarning: boolean;
  issues: PersianOrthographyIssue[];
}

export function analyzePersianOrthography(
  text: string,
  options?: PersianOrthographyOptions,
): PersianOrthographyReport {
  const digitStyle: DigitStyle = options?.digitStyle ?? 'persian';
  const checkDigits = options?.checkDigits ?? true;

  const arabicYehCount = (text.match(/ي/g) || []).length;
  const arabicKafCount = (text.match(/ك/g) || []).length;
  const normalizedLetters = text.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  const missingZwnjMiCount = (
    normalizedLetters.match(/(?:^|[\s(«])(ن?می)\s+([\u0600-\u06FF]{2,})/g) || []
  ).length;
  const missingZwnjPluralCount = (
    normalizedLetters.match(/[\u0600-\u06FF]{2,}\s+(های|هایی|ها|ترین|تر)(?=[\s.,،؛:)!»]|$)/g) || []
  ).length;
  const spacingIssueCount = (text.match(/\s+[،؛:.!?]|[ \t]{2,}/g) || []).length;

  const textNoUrls = text.replace(/https?:\/\/\S+/gi, '');
  const hasPersianDigits = /[۰-۹]/.test(textNoUrls);
  const hasLatinDigits = /[0-9]/.test(textNoUrls);
  const hasPersianLetters = /[\u0600-\u06FF]/.test(textNoUrls);

  let mixedDigitsWarning = false;
  let digitIssueLabel = 'ترکیب ارقام فارسی و انگلیسی در متن فارسی';
  let digitIssueSuggestion = 'در کل متن یک سبک عددنویسی (ترجیحاً ارقام فارسی) را یکنواخت رعایت کنید.';

  if (checkDigits && hasPersianLetters) {
    if (digitStyle === 'persian' && hasLatinDigits) {
      mixedDigitsWarning = hasPersianDigits || hasLatinDigits;
      digitIssueLabel = hasPersianDigits
        ? 'ترکیب ارقام فارسی و انگلیسی در متن فارسی'
        : 'استفاده از ارقام لاتین در حالت ترجیحی ارقام فارسی';
      digitIssueSuggestion = 'مطابق تنظیم انتخاب‌شده، اعداد درون متن فارسی را به ارقام فارسی (۰-۹) یکدست کنید.';
    } else if (digitStyle === 'latin' && hasPersianDigits) {
      mixedDigitsWarning = true;
      digitIssueLabel = hasLatinDigits
        ? 'ترکیب ارقام فارسی و انگلیسی در متن'
        : 'استفاده از ارقام فارسی در حالت ترجیحی ارقام لاتین';
      digitIssueSuggestion = 'مطابق تنظیم انتخاب‌شده، اعداد را به ارقام لاتین (0-9) یکدست کنید.';
    }
  }

  const issues: PersianOrthographyIssue[] = [];
  if (arabicYehCount > 0) {
    issues.push({
      id: 'ar-yeh',
      label: 'نویسه عربی «ي» به‌جای فارسی «ی»',
      count: arabicYehCount,
      suggestion: 'با دکمه اصلاح خودکار همه موارد به «ی» فارسی تبدیل می‌شوند.',
    });
  }
  if (arabicKafCount > 0) {
    issues.push({
      id: 'ar-kaf',
      label: 'نویسه عربی «ك» به‌جای فارسی «ک»',
      count: arabicKafCount,
      suggestion: 'با دکمه اصلاح خودکار همه موارد به «ک» فارسی تبدیل می‌شوند.',
    });
  }
  if (missingZwnjMiCount > 0) {
    issues.push({
      id: 'zwnj-mi',
      label: 'نبود نیم‌فاصله پس از پیشوند «می / نمی‌»',
      count: missingZwnjMiCount,
      suggestion: 'مثال درست: می‌شود، نمی‌تواند، می‌پردازد.',
    });
  }
  if (missingZwnjPluralCount > 0) {
    issues.push({
      id: 'zwnj-plural',
      label: 'نبود نیم‌فاصله پیش از «ها / های / تر / ترین»',
      count: missingZwnjPluralCount,
      suggestion: 'مثال درست: داده‌ها، پژوهش‌های، دقیق‌تر، بهترین.',
    });
  }
  if (spacingIssueCount > 0) {
    issues.push({
      id: 'spacing',
      label: 'فاصله اضافی پیش از علائم نگارشی یا فاصله دوگانه',
      count: spacingIssueCount,
      suggestion: 'علامت‌های نگارشی باید به کلمه قبل چسبیده باشند.',
    });
  }
  if (mixedDigitsWarning) {
    issues.push({
      id: 'digits',
      label: digitIssueLabel,
      count: 1,
      suggestion: digitIssueSuggestion,
    });
  }

  return {
    totalIssues: issues.reduce((s, i) => s + i.count, 0),
    arabicYehCount,
    arabicKafCount,
    missingZwnjMiCount,
    missingZwnjPluralCount,
    spacingIssueCount,
    mixedDigitsWarning,
    issues,
  };
}

export function autoFixPersianOrthography(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/(^|[\s(«])(ن?می)\s+([\u0600-\u06FF]{2,})/g, '$1$2\u200c$3')
    .replace(/([\u0600-\u06FF]{2,})\s+(های|هایی|ها|ترین|تر)(?=[\s.,،؛:)!»]|$)/g, '$1\u200c$2')
    .replace(/\s+([،؛:.!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ');
}

export interface SubmissionCheckItem {
  id: string;
  label: string;
  passed: boolean;
  note: string;
  group: 'core' | 'scope' | 'guideline' | 'quality';
  critical?: boolean;
}

export interface SubmissionChecklistResult {
  items: SubmissionCheckItem[];
  passedCount: number;
  readinessPct: number;
  targetScorePct: number;
  meetsTargetThreshold: boolean;
  missingCriticalCount: number;
}

export function evaluateSubmissionChecklist(
  text: string,
  journal?: JournalProfile,
  settings?: EvaluationSettings,
): SubmissionChecklistResult {
  const { wordCount } = countWordsAndChars(text);
  const effectiveAbstractLimit = settings?.hasCustomThresholds
    ? settings.thresholds.abstractMaxWords
    : journal?.abstractWordLimit || settings?.thresholds.abstractMaxWords || 250;
  const minKeywords = settings?.thresholds.minKeywords ?? 3;
  const maxKeywords = settings?.thresholds.maxKeywords ?? 8;
  const minWordCount = settings?.thresholds.minWordCount ?? 100;
  const maxWordCount = settings?.hasCustomThresholds
    ? settings.thresholds.maxWordCount
    : journal?.wordLimit || settings?.thresholds.maxWordCount || 12000;
  const targetScorePct = settings?.thresholds.readinessPassScore ?? 75;

  const abs = analyzeAbstractAndKeywords(text, effectiveAbstractLimit, {
    minKeywords,
    maxKeywords,
    strictStructured: settings ? getStrictnessConfig(settings.strictnessLevel).strictStructuredAbstract : false,
  });
  const strictness = settings ? getStrictnessConfig(settings.strictnessLevel) : null;
  const readability = analyzeReadabilityAndTone(text, {
    maxWordsPerSentence: settings?.thresholds.maxWordsPerSentence,
    informalPenaltyPerHit: strictness?.informalPenaltyPerHit,
    lengthPenaltyScale: strictness?.lengthPenaltyScale,
    minHedgingCount: settings?.thresholds.minHedgingCount,
    maxInformalHits: settings?.thresholds.maxInformalHits,
  });
  const claims = analyzeClaimsAndPlaceholders(text, {
    maxAbsoluteClaims: settings?.thresholds.maxAbsoluteClaims,
    requireStats: settings?.criteria.checkStatistics,
  });
  const ortho = analyzePersianOrthography(text, {
    digitStyle: settings?.digitStyle ?? 'persian',
    checkDigits: settings?.criteria.checkMixedDigits ?? true,
  });

  const lower = text.toLowerCase();
  const criteria = settings?.criteria;
  const items: SubmissionCheckItem[] = [];

  if (!criteria || criteria.checkStructure) {
    items.push(
      {
        id: 'title',
        label: 'وجود عنوان مشخص مقاله',
        passed: /^#\s+.{6,}/m.test(text),
        note: 'عنوان اصلی باید با یک # در ابتدای متن مشخص شود.',
        group: 'core',
        critical: true,
      },
      {
        id: 'abstract',
        label: 'چکیده در محدوده مجاز کلمات',
        passed: abs.found && !abs.isOverLimit,
        note: abs.found
          ? `${formatPersianNumber(abs.wordCount)} از سقف ${formatPersianNumber(abs.wordLimit)} واژه`
          : 'بخش چکیده یافت نشد.',
        group: 'core',
        critical: true,
      },
      {
        id: 'keywords',
        label: `کلیدواژه‌ها (${formatPersianNumber(minKeywords)} تا ${formatPersianNumber(maxKeywords)} مورد)`,
        passed: abs.keywordsInRange,
        note: `${formatPersianNumber(abs.keywordCount)} کلیدواژه شناسایی شد.`,
        group: 'core',
      },
      {
        id: 'wordlimit',
        label: journal
          ? `انطباق حجم با ${journal.name}`
          : `انطباق حجم با بازه هدف`,
        passed: wordCount >= (journal && !settings?.hasCustomThresholds ? 1 : minWordCount) && wordCount <= maxWordCount,
        note:
          journal && !settings?.hasCustomThresholds
            ? `${formatPersianNumber(wordCount)} از سقف ${formatPersianNumber(maxWordCount)} واژه`
            : `${formatPersianNumber(wordCount)} واژه (بازه هدف: ${formatPersianNumber(minWordCount)} تا ${formatPersianNumber(maxWordCount)})`,
        group: 'core',
      },
      {
        id: 'references',
        label: 'وجود بخش منابع / References',
        passed: /(?:منابع|مراجع|کتابنامه|references|bibliography)/i.test(text),
        note: 'بخش پایانی منابع الزامی است.',
        group: 'core',
        critical: true,
      },
    );
  }

  items.push({
    id: 'placeholders',
    label: 'نبود جای‌نگهدار تکمیل‌نشده ([مقدار] / TBD)',
    passed: wordCount > 0 && claims.placeholders.length === 0,
    note:
      claims.placeholders.length > 0
        ? `${formatPersianNumber(claims.placeholders.length)} جای‌نگهدار نیازمند تکمیل`
        : 'موردی باقی نمانده است.',
    group: 'core',
    critical: true,
  });

  if (settings && strictness?.strictStructuredAbstract) {
    items.push({
      id: 'abstract-structured',
      label: 'ساختاریافته بودن چکیده (زمینه، روش، یافته، نتیجه)',
      passed: abs.found && abs.structuredScorePct >= 75,
      note: `پوشش فعلی اجزای چکیده: ${formatPersianNumber(abs.structuredScorePct)}٪`,
      group: 'quality',
      critical: strictness.rank >= 4,
    });
  }

  if (!criteria || criteria.checkEthics) {
    items.push({
      id: 'ethics',
      label: 'بیانیه اخلاق، تعارض منافع یا منابع مالی',
      passed: /اخلاق|تعارض\s*منافع|حمایت\s*مالی|ethics|conflict\s*of\s*interest|funding|acknowledgment/i.test(
        lower,
      ),
      note: 'برای اغلب مجلات بین‌المللی، بالینی و پایان‌نامه‌ها الزامی است.',
      group: 'core',
    });
  }

  if (!criteria || criteria.checkDataAvailability) {
    items.push({
      id: 'data',
      label: 'بیانیه دسترسی به داده‌ها / کد',
      passed: /دسترسی\s*به\s*داده|data\s*availability|code\s*availability|github|zenodo|figshare/i.test(lower),
      note: 'شفافیت و بازتولیدپذیری داده/کد امتیاز کلیدی در داوری مدرن است.',
      group: 'core',
    });
  }

  if (!criteria || criteria.checkLimitations) {
    items.push({
      id: 'limitations',
      label: 'بیان محدودیت‌های پژوهش',
      passed: /محدودیت|limitation/i.test(lower),
      note: 'ذکر منصفانه محدودیت‌ها داوری را تسهیل می‌کند.',
      group: 'core',
    });
  }

  if (settings && criteria?.checkStatistics) {
    items.push({
      id: 'statistics-evidence',
      label: 'حضور شواهد و شاخص‌های آماری (p-value / CI / SD / n=)',
      passed: claims.statisticalMentions.length > 0,
      note:
        claims.statisticalMentions.length > 0
          ? `${formatPersianNumber(claims.statisticalMentions.length)} دسته شاخص آماری شناسایی شد.`
          : 'الگوی آماری معتبری در متن یافت نشد.',
      group: 'quality',
    });
  }

  if (settings && criteria?.checkAbsoluteClaims) {
    items.push({
      id: 'claims-rigor',
      label: `رعایت سقف ادعاهای مطلق (حداکثر ${formatPersianNumber(settings.thresholds.maxAbsoluteClaims)} مورد)`,
      passed: wordCount > 0 && !claims.exceedsClaimThreshold,
      note:
        claims.totalAbsoluteClaimCount === 0
          ? 'ادعای مطلق بدون پشتوانه یافت نشد.'
          : `${formatPersianNumber(claims.totalAbsoluteClaimCount)} مورد ادعای قطعی شناسایی شد.`,
      group: 'quality',
      critical: strictness ? strictness.rank >= 4 : false,
    });
  }

  if (settings && criteria?.checkOrthography) {
    items.push({
      id: 'orthography-tone',
      label: 'کیفیت نگارش، نیم‌فاصله و لحن رسمی آکادمیک',
      passed:
        wordCount > 0 &&
        ortho.totalIssues <= (strictness && strictness.rank >= 4 ? 0 : strictness && strictness.rank >= 3 ? 2 : 6) &&
        !readability.informalExceeded,
      note: `ایراد نگارشی: ${formatPersianNumber(ortho.totalIssues)} · امتیاز لحن علمی: ${formatPersianNumber(readability.academicScore)}٪`,
      group: 'quality',
    });
  }

  if (settings) {
    const scope = getResearchScopeConfig(settings.researchScope);
    for (const check of scope.scopeChecks) {
      let passed = false;
      try {
        passed = new RegExp(check.patternSource, 'i').test(text);
      } catch {
        passed = false;
      }
      items.push({
        id: check.id,
        label: check.label,
        passed,
        note: check.note,
        group: 'scope',
        critical: check.critical,
      });
    }

    if (settings.criteria.checkReportingGuideline && settings.reportingGuideline !== 'none') {
      const guideline = getReportingGuidelineConfig(settings.reportingGuideline);
      for (const check of guideline.requiredChecks) {
        let passed = false;
        try {
          passed = new RegExp(check.patternSource, 'i').test(text);
        } catch {
          passed = false;
        }
        items.push({
          id: check.id,
          label: `${guideline.code}: ${check.label}`,
          passed,
          note: check.note,
          group: 'guideline',
          critical: check.critical,
        });
      }
    }
  }

  const passedCount = items.filter((i) => i.passed).length;
  const readinessPct = items.length > 0 ? Math.round((passedCount / items.length) * 100) : 0;
  const missingCriticalCount = items.filter((i) => i.critical && !i.passed).length;

  return {
    items,
    passedCount,
    readinessPct,
    targetScorePct,
    meetsTargetThreshold: readinessPct >= targetScorePct && missingCriticalCount === 0,
    missingCriticalCount,
  };
}
