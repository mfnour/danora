export type CitationStyle = 'apa' | 'ieee' | 'vancouver' | 'chicago' | 'harvard';

export const CITATION_STYLE_LABELS: Record<CitationStyle, string> = {
  apa: 'APA 7th',
  ieee: 'IEEE',
  vancouver: 'Vancouver',
  chicago: 'Chicago',
  harvard: 'Harvard',
};

export type CitationStatus = 'valid' | 'warning' | 'error';

export interface CitationIssue {
  severity: 'error' | 'warning';
  message: string;
  hint?: string;
}

export interface EvaluatedCitation {
  id: string;
  index: number;
  ieeeNumber?: number;
  raw: string;
  status: CitationStatus;
  issues: CitationIssue[];
  sortKey: string;
}

export interface CitationEvaluationReport {
  style: CitationStyle;
  sourceMode: 'section' | 'full';
  totalCount: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  entries: EvaluatedCitation[];
  orderingIssues: string[];
  inTextCount: number;
  uncitedReferences: number[];
  missingReferences: string[];
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function extractReferencesSection(text: string): {
  body: string;
  referencesBlock: string;
  sourceMode: 'section' | 'full';
} {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { body: '', referencesBlock: '', sourceMode: 'full' };
  }

  const headingRegex =
    /(?:^|\n)\s*(?:#{1,4}\s*|\*{2}\s*)?(?:منابع(?:\s*و\s*مآخذ|\s*پژوهش)?|مراجع|کتابنامه|references|bibliography|works\s+cited)\s*(?:\*{2})?\s*:?\s*(?:\n|$)/i;
  const match = headingRegex.exec(normalized);

  if (match && match.index !== undefined) {
    const body = normalized.slice(0, match.index).trim();
    const after = normalized.slice(match.index + match[0].length).trim();
    return { body, referencesBlock: after, sourceMode: 'section' };
  }

  return { body: '', referencesBlock: normalized, sourceMode: 'full' };
}

export function splitReferences(block: string, style: CitationStyle = 'apa'): string[] {
  const trimmed = block.trim();
  if (!trimmed) return [];

  const lines = trimmed.split('\n').map((l) => l.trim());
  const nonEmptyLines = lines.filter((l) => l && !/^[-*_]{3,}$/.test(l));

  const bracketLineCount = nonEmptyLines.filter((l) => /^\[\d+\]/.test(l)).length;
  if (
    style === 'ieee' &&
    bracketLineCount >= 1 &&
    bracketLineCount >= Math.ceil(nonEmptyLines.length / 2)
  ) {
    const entries: string[] = [];
    for (const line of nonEmptyLines) {
      if (/^\[\d+\]/.test(line) || entries.length === 0) {
        entries.push(line);
      } else {
        entries[entries.length - 1] += ` ${line}`;
      }
    }
    return entries;
  }

  const numberedLineCount = nonEmptyLines.filter((l) => /^\d+[.)]\s+/.test(l)).length;
  if (
    style === 'vancouver' &&
    numberedLineCount >= 1 &&
    numberedLineCount >= Math.ceil(nonEmptyLines.length / 2)
  ) {
    const entries: string[] = [];
    for (const line of nonEmptyLines) {
      if (/^\d+[.)]\s+/.test(line) || entries.length === 0) {
        entries.push(line);
      } else {
        entries[entries.length - 1] += ` ${line}`;
      }
    }
    return entries;
  }

  const paragraphs = trimmed
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\n+/g, ' ').trim())
    .filter((p) => p && !/^[-*_]{3,}$/.test(p));

  if (paragraphs.length === 1 && nonEmptyLines.length > 1) {
    return nonEmptyLines.map((l) => l.replace(/^[-*•]\s+/, '').trim());
  }

  return paragraphs.map((p) => p.replace(/^[-*•]\s+/, '').trim());
}

export function extractInTextCitations(
  body: string,
  style: CitationStyle,
): { ieeeNumbers: Set<number>; apaTokens: Array<{ raw: string; surname: string; year: string }> } {
  const normBody = normalizeDigits(body);
  const ieeeNumbers = new Set<number>();
  const apaTokens: Array<{ raw: string; surname: string; year: string }> = [];

  if (!normBody) return { ieeeNumbers, apaTokens };

  if (style === 'ieee' || style === 'vancouver') {
    const pattern = style === 'ieee' ? /\[(\d+(?:\s*[-–,]\s*\d+)*)\]/g : /[\[(](\d+(?:\s*[-–,]\s*\d+)*)[\])]/g;
    const bracketMatches = normBody.matchAll(pattern);
    for (const m of bracketMatches) {
      const inner = m[1];
      for (const part of inner.split(',')) {
        const range = part.trim().split(/[-–]/).map((n) => Number(n.trim()));
        if (
          range.length === 2 &&
          !Number.isNaN(range[0]) &&
          !Number.isNaN(range[1]) &&
          range[1] >= range[0] &&
          range[1] - range[0] <= 50
        ) {
          for (let n = range[0]; n <= range[1]; n++) ieeeNumbers.add(n);
        } else if (range.length === 1 && !Number.isNaN(range[0]) && range[0] > 0 && range[0] < 500) {
          ieeeNumbers.add(range[0]);
        }
      }
    }
  } else {
    const parenMatches = normBody.matchAll(
      /\(([^()]{2,80}?)[,،\s]\s*((?:19|20|13|14)\d{2}[a-z]?|n\.d\.|بی‌تا)\s*(?:[,،:]\s*(?:p{1,2}\.|ص\.?)?\s*\d+)?\)/gi,
    );
    for (const m of parenMatches) {
      const authorPart = m[1].trim();
      const year = m[2].trim();
      const surname = authorPart
        .split(/&|and|و|et al\.|و همکاران|[,،]/i)[0]
        .trim()
        .toLowerCase();
      if (surname && surname.length >= 2) {
        apaTokens.push({ raw: m[0], surname, year });
      }
    }
  }

  return { ieeeNumbers, apaTokens };
}

function getSortKey(raw: string): string {
  return raw
    .replace(/^\[\d+\]\s*/, '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/^["'«»\s]+/, '')
    .trim()
    .toLowerCase();
}

export function validateCitationEntry(
  raw: string,
  index: number,
  style: CitationStyle,
): EvaluatedCitation {
  const cleaned = raw.trim();
  const norm = normalizeDigits(cleaned);
  const issues: CitationIssue[] = [];
  let ieeeNumber: number | undefined;

  if (style === 'apa' || style === 'harvard') {
    const styleLabel = style === 'apa' ? 'APA 7th' : 'Harvard';
    if (/^\[\d+\]/.test(cleaned)) {
      issues.push({
        severity: 'error',
        message: 'شماره‌گذاری کروشه‌ای [n] مخصوص قالب IEEE است.',
        hint: 'شماره ابتدایی را حذف کرده و منابع را به ترتیب حروف الفبا مرتب کنید.',
      });
    }

    const hasYear = /\((?:19|20|13|14)\d{2}[a-z]?\)|\((?:n\.d\.|in press|بی‌تا)\)/i.test(norm);
    if (!hasYear) {
      const bareYear = /\b(?:19|20|13|14)\d{2}\b/.test(norm);
      if (style === 'harvard' && bareYear) {
        issues.push({
          severity: 'warning',
          message: 'در اکثر نسخه‌های Harvard سال داخل پرانتز درج می‌شود.',
          hint: 'مثال: Smith, J. (2024). Title.',
        });
      } else {
        issues.push({
          severity: 'error',
          message: bareYear
            ? 'سال انتشار در پرانتز قرار نگرفته است.'
            : 'سال انتشار (یا n.d. / بی‌تا) یافت نشد.',
          hint: `در ${styleLabel} سال باید بلافاصله پس از نام نویسنده داخل پرانتز بیاید: (2024).`,
        });
      }
    }

    const beforeYear = cleaned.split(/\(/)[0] || '';
    const hasEnglishAuthor = /^[A-Z][a-zA-Z'’-]+,\s*[A-Z]\./.test(beforeYear.trim());
    const hasPersianAuthor = /^[\u0600-\u06FF\s‌]+[,،]\s*[\u0600-\u06FF]/.test(beforeYear.trim());
    const hasOrgAuthor = beforeYear.trim().length >= 3 && !/^\d+$/.test(beforeYear.trim());

    if (!hasOrgAuthor) {
      issues.push({
        severity: 'error',
        message: 'نام نویسنده یا سازمان منتشرکننده در ابتدای ارجاع مشخص نیست.',
      });
    } else if (!hasEnglishAuthor && !hasPersianAuthor && /[A-Za-z]/.test(beforeYear)) {
      issues.push({
        severity: 'warning',
        message: `قالب نام نویسنده انگلیسی با الگوی ${styleLabel} مطابقت کامل ندارد.`,
        hint: 'قالب استاندارد: Surname, F. M. (Year).',
      });
    } else if (!hasPersianAuthor && !hasEnglishAuthor && /[\u0600-\u06FF]/.test(beforeYear)) {
      issues.push({
        severity: 'warning',
        message: `در منابع فارسی ${styleLabel} معمولاً نام خانوادگی قبل از نام می‌آید.`,
        hint: 'مثال: رضایی، علی (۱۴۰۳).',
      });
    }

    if (!/[.؟!]$|https?:\/\/\S+$/i.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'ارجاع با نقطه (یا لینک کامل DOI/URL) پایان نیافته است.',
      });
    }

    const looksElectronic = /journal|vol|pp\.|doi|http|نشریه|دوره|مجله/i.test(norm);
    const hasDoiOrUrl = /https?:\/\/|doi\.org|doi\s*:/i.test(norm);
    if (looksElectronic && !hasDoiOrUrl) {
      issues.push({
        severity: 'warning',
        message: 'شناسه DOI یا نشانی وب منبع درج نشده است.',
        hint: 'افزودن پیوند کامل https://doi.org/... توصیه می‌شود.',
      });
    }

    if (style === 'apa' && /retrieved from|بازیابی شده از/i.test(cleaned) && /https?:\/\//i.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'عبارت «Retrieved from» در APA 7th حذف شده است.',
        hint: 'نشانی اینترنتی را مستقیماً بدون این عبارت قرار دهید.',
      });
    }
  } else if (style === 'ieee') {
    const numMatch = cleaned.match(/^\[(\d+)\]\s*/);
    if (numMatch) {
      ieeeNumber = Number(numMatch[1]);
    } else {
      issues.push({
        severity: 'error',
        message: 'شماره مرجع با قالب کروشه‌ای [n] در ابتدای خط درج نشده است.',
        hint: `این مرجع را با [${index}] آغاز کنید.`,
      });
    }

    const contentAfterNum = cleaned.replace(/^\[\d+\]\s*/, '');
    if (/^[^"«]{2,80}\((?:19|20|13|14)\d{2}\)\./.test(normalizeDigits(contentAfterNum))) {
      issues.push({
        severity: 'error',
        message: 'قرار دادن سال در پرانتز بلافاصله پس از نویسنده مربوط به قالب APA است.',
        hint: 'در IEEE سال انتشار در انتهای ارجاع (پیش از نقطه پایانی یا شماره صفحات) قرار می‌گیرد.',
      });
    }

    if (!/[“"«][^"”»]{4,}[”"»]/.test(contentAfterNum)) {
      issues.push({
        severity: 'warning',
        message: 'عنوان مقاله داخل گیومه («...» یا "...") قرار نگرفته است.',
        hint: 'در IEEE عنوان مقالات ژورنال و کنفرانس داخل گیومه دوتایی نوشته می‌شود.',
      });
    }

    if (!/\b(?:19|20|13|14)\d{2}\b/.test(norm)) {
      issues.push({
        severity: 'error',
        message: 'سال انتشار در ارجاع یافت نشد.',
      });
    }

    if (!/[.]$/.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'ارجاع IEEE باید با نقطه پایان یابد.',
      });
    }

    if (!/\b(?:vol\.|no\.|pp\.|p\.|doi:|proc\.)|دوره|شماره|ص\.|صفحات|کنفرانس/i.test(norm)) {
      issues.push({
        severity: 'warning',
        message: 'جزئیات انتشار (vol. / no. / pp. / doi) یا محل چاپ درج نشده است.',
        hint: 'مثال: vol. 12, no. 3, pp. 45–56, 2024.',
      });
    }
  } else if (style === 'vancouver') {
    const numMatch = cleaned.match(/^(\d+)[.)]\s*/);
    if (numMatch) {
      ieeeNumber = Number(numMatch[1]);
    } else {
      issues.push({
        severity: 'error',
        message: 'در قالب Vancouver هر منبع باید با عدد ساده (مثال: 1. ) آغاز شود.',
        hint: `ابتدای این ردیف را با «${index}. » اصلاح کنید.`,
      });
    }

    if (!/\b(?:19|20|13|14)\d{2}\s*[;:,.]/.test(norm) && !/\b(?:19|20|13|14)\d{2}\b/.test(norm)) {
      issues.push({
        severity: 'error',
        message: 'سال انتشار مطابق استاندارد Vancouver یافت نشد.',
        hint: 'مثال: Lancet. 2024;403(10425):112-20.',
      });
    }

    if (!/\d+\s*\(\d+\)\s*[:ص]\s*\d+|\b(?:doi|pmid):/i.test(norm)) {
      issues.push({
        severity: 'warning',
        message: 'ساختار دوره(شماره):صفحات مانند 2024;12(3):45-52 شناسایی نشد.',
      });
    }

    if (!/[.]$|https?:\/\/\S+$/i.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'ارجاع Vancouver بهتر است با نقطه (یا لینک DOI) پایان یابد.',
      });
    }
  } else {
    // Chicago (Notes & Bibliography / Author-Date hybrid check)
    if (/^\[\d+\]/.test(cleaned)) {
      issues.push({
        severity: 'error',
        message: 'شماره‌گذاری کروشه‌ای [n] در قالب Chicago مجاز نیست.',
      });
    }

    if (!/\b(?:19|20|13|14)\d{2}\b/.test(norm)) {
      issues.push({
        severity: 'error',
        message: 'سال انتشار در ارجاع Chicago یافت نشد.',
      });
    }

    if (!/[“"«][^"”»]{3,}[”"»]/.test(cleaned) && !/\*[^*]{3,}\*/.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'عنوان مقاله یا کتاب در Chicago باید با گیومه یا ایتالیک مشخص شود.',
      });
    }

    if (!/[.]$|https?:\/\/\S+$/i.test(cleaned)) {
      issues.push({
        severity: 'warning',
        message: 'ارجاع Chicago باید با نقطه پایان یابد.',
      });
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');
  const status: CitationStatus = hasError ? 'error' : hasWarning ? 'warning' : 'valid';

  return {
    id: `cit-${index}`,
    index,
    ieeeNumber,
    raw: cleaned,
    status,
    issues,
    sortKey: getSortKey(cleaned),
  };
}

export function evaluateCitations(
  inputText: string,
  style: CitationStyle,
  options?: { requireSectionHeading?: boolean },
): CitationEvaluationReport {
  const { body, referencesBlock, sourceMode } = extractReferencesSection(inputText);
  if (options?.requireSectionHeading && sourceMode !== 'section') {
    return {
      style,
      sourceMode,
      totalCount: 0,
      validCount: 0,
      warningCount: 0,
      errorCount: 0,
      entries: [],
      orderingIssues: [],
      inTextCount: 0,
      uncitedReferences: [],
      missingReferences: [],
    };
  }

  const rawEntries = splitReferences(referencesBlock, style);
  const entries = rawEntries.map((raw, idx) => validateCitationEntry(raw, idx + 1, style));

  const orderingIssues: string[] = [];
  if ((style === 'ieee' || style === 'vancouver') && entries.length > 0) {
    entries.forEach((entry, idx) => {
      if (entry.ieeeNumber !== undefined && entry.ieeeNumber !== idx + 1) {
        orderingIssues.push(
          `ترتیب شماره‌گذاری ${CITATION_STYLE_LABELS[style]} در ردیف ${idx + 1} ناهمخوان است (${entry.ieeeNumber} به‌جای ${idx + 1}).`,
        );
      }
    });
  } else if (entries.length > 1) {
    for (let i = 1; i < entries.length; i++) {
      const prev = entries[i - 1].sortKey;
      const curr = entries[i].sortKey;
      const sameScript =
        (/[a-z]/i.test(prev[0] || '') && /[a-z]/i.test(curr[0] || '')) ||
        (/[\u0600-\u06FF]/.test(prev[0] || '') && /[\u0600-\u06FF]/.test(curr[0] || ''));
      if (sameScript && curr.localeCompare(prev, 'fa') < 0 && curr.localeCompare(prev, 'en') < 0) {
        orderingIssues.push(
          `منبع ردیف ${i + 1} از نظر ترتیب الفبایی ${CITATION_STYLE_LABELS[style]} پیش از ردیف ${i} قرار می‌گیرد.`,
        );
      }
    }
  }

  const uncitedReferences: number[] = [];
  const missingReferences: string[] = [];
  let inTextCount = 0;

  if (sourceMode === 'section' && body) {
    const inText = extractInTextCitations(body, style);
    if (style === 'ieee' || style === 'vancouver') {
      inTextCount = inText.ieeeNumbers.size;
      const refNumSet = new Set(entries.map((e) => e.ieeeNumber ?? e.index));
      for (const n of inText.ieeeNumbers) {
        if (!refNumSet.has(n)) missingReferences.push(style === 'ieee' ? `[${n}]` : `(${n})`);
      }
      for (const e of entries) {
        const refNum = e.ieeeNumber ?? e.index;
        if (!inText.ieeeNumbers.has(refNum)) uncitedReferences.push(e.index);
      }
    } else {
      inTextCount = inText.apaTokens.length;
      const normEntries = entries.map((e) => normalizeDigits(e.raw).toLowerCase());
      for (const tok of inText.apaTokens) {
        const found = normEntries.some(
          (raw) => raw.includes(tok.surname) && raw.includes(tok.year.toLowerCase()),
        );
        if (!found) missingReferences.push(tok.raw);
      }
      entries.forEach((e, idx) => {
        const normRaw = normEntries[idx];
        const cited = inText.apaTokens.some(
          (tok) => normRaw.includes(tok.surname) && normRaw.includes(tok.year.toLowerCase()),
        );
        if (!cited) uncitedReferences.push(e.index);
      });
    }
  }

  return {
    style,
    sourceMode,
    totalCount: entries.length,
    validCount: entries.filter((e) => e.status === 'valid').length,
    warningCount: entries.filter((e) => e.status === 'warning').length,
    errorCount: entries.filter((e) => e.status === 'error').length,
    entries,
    orderingIssues,
    inTextCount,
    uncitedReferences,
    missingReferences,
  };
}

