import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAbstractAndKeywords,
  analyzeClaimsAndPlaceholders,
  analyzePersianOrthography,
  analyzeReadabilityAndTone,
  analyzeWordStatsAndRepetition,
  autoFixPersianOrthography,
  evaluateSubmissionChecklist,
} from './articleAnalyzers';
import { DEFAULT_JOURNALS } from '../data/defaults';
import { buildDefaultEvaluationSettings } from './evaluationConfig';

test('analyzeReadabilityAndTone detects informal terms and reading time', () => {
  const sample = 'این روش خیلی عالی و انقلابی است. نتایج آزمایش واقعی است و دقت را افزایش می‌دهد.';
  const res = analyzeReadabilityAndTone(sample);
  assert.equal(res.sentenceCount, 2);
  assert.ok(res.informalHits.some((h) => h.term === 'خیلی'));
  assert.ok(res.academicScore < 100);
  assert.equal(res.readingTimeMinutes, 1);
});

test('analyzeReadabilityAndTone tightens score under stricter thresholds', () => {
  const sample = 'این روش خیلی عالی است و یک جمله نسبتاً بلند دارد که برای سنجش آستانه حداکثر طول جمله در سطوح مختلف سخت‌گیری پژوهشی طراحی شده است تا تفاوت دقیق امتیاز مشخص شود و همچنین تمام معیارهای کیفیت ساختاری و انسجام متن در ارزیابی نهایی لحاظ گردد و از خطاهای احتمالی نگارشی در مرحله داوری جلوگیری شود.';
  const lenient = analyzeReadabilityAndTone(sample, {
    maxWordsPerSentence: 44,
    informalPenaltyPerHit: 3,
    lengthPenaltyScale: 0.5,
  });
  const elite = analyzeReadabilityAndTone(sample, {
    maxWordsPerSentence: 23,
    informalPenaltyPerHit: 15,
    lengthPenaltyScale: 1.75,
    minHedgingCount: 2,
    maxInformalHits: 0,
  });
  assert.ok(elite.academicScore < lenient.academicScore);
  assert.equal(elite.informalExceeded, true);
  assert.equal(elite.hedgingDeficit, true);
});

test('analyzeAbstractAndKeywords validates structured sections, limit, and citations', () => {
  const sample = `# عنوان\n\n## چکیده\n**زمینه:** هدف مطالعه بررسی الگوریتم است. **روش‌ها:** روی داده آزموده شد. **یافته‌ها:** دقت افزایش یافت (Smith, 2024). **نتیجه‌گیری:** مناسب است.\n\n**کلیدواژه‌ها:** هوش مصنوعی، پزشکی، یادگیری عمیق، رتینوپاتی`;
  const abs = analyzeAbstractAndKeywords(sample, 200);
  assert.equal(abs.found, true);
  assert.equal(abs.hasBackground, true);
  assert.equal(abs.hasMethods, true);
  assert.equal(abs.hasFindings, true);
  assert.equal(abs.hasConclusion, true);
  assert.equal(abs.hasForbiddenCitations, true);
  assert.equal(abs.keywordCount, 4);
  assert.equal(abs.structuredScorePct, 100);
});

test('analyzeWordStatsAndRepetition counts headings, tables, and repeated terms', () => {
  const sample = `# عنوان\n\n## بخش اول\nالگوریتم ترنسفورمر الگوریتم قدرتمندی برای تشخیص تصویر است. این الگوریتم در تشخیص پزشکی کارآمد است.\n\n| A | B |\n| --- | --- |\n| 1 | 2 |`;
  const stats = analyzeWordStatsAndRepetition(sample);
  assert.equal(stats.headingCount, 2);
  assert.equal(stats.tableCount, 1);
  assert.ok(stats.topRepeatedWords.some((w) => w.word === 'الگوریتم' && w.count === 3));
});

test('analyzeClaimsAndPlaceholders finds superlatives, stats, and unfilled markers', () => {
  const sample = 'مدل همیشه دقت AUC = 0.94 با p < 0.01 دارد اما نمونه [تعداد] بیمار هنوز وارد نشده است.';
  const res = analyzeClaimsAndPlaceholders(sample, { maxAbsoluteClaims: 0 });
  assert.ok(res.absoluteClaims.some((c) => c.term === 'همیشه'));
  assert.ok(res.statisticalMentions.some((s) => s.pattern === 'p-value'));
  assert.deepEqual(res.placeholders, ['[تعداد]']);
  assert.equal(res.exceedsClaimThreshold, true);
  assert.equal(res.claimRiskLevel, 'high');
});

test('analyzePersianOrthography detects, respects digitStyle, and autoFixPersianOrthography repairs issues', () => {
  const raw = 'اين روش مي تواند داده ها را بررسي كند ، بسيار خوب است .';
  const before = analyzePersianOrthography(raw);
  assert.ok(before.arabicYehCount > 0);
  assert.ok(before.arabicKafCount > 0);
  assert.ok(before.missingZwnjMiCount >= 1);
  assert.ok(before.missingZwnjPluralCount >= 1);
  assert.ok(before.spacingIssueCount >= 1);

  const fixed = autoFixPersianOrthography(raw);
  assert.equal(fixed.includes('ي'), false);
  assert.equal(fixed.includes('ك'), false);
  assert.ok(fixed.includes('می\u200cتواند'));
  assert.ok(fixed.includes('داده\u200cها'));
  assert.ok(fixed.includes('کند،'));

  const mixed = 'در سال ۱۴۰۴ حدود 25 مطالعه بررسی شد.';
  assert.equal(analyzePersianOrthography(mixed, { digitStyle: 'persian' }).mixedDigitsWarning, true);
  assert.equal(analyzePersianOrthography(mixed, { digitStyle: 'flexible' }).mixedDigitsWarning, false);
});

test('evaluateSubmissionChecklist calculates readiness percentage against journal', () => {
  const draft = `# عنوان کامل مقاله علمی\n\n## چکیده\nهدف بررسی مدل جدید است.\n\n**کلیدواژه‌ها:** الف، ب، پ\n\n## محدودیت‌ها\nحجم نمونه محدود بود.\n\n## بیانیه اخلاق و دسترسی به داده‌ها\nکد منتشر شده است.\n\n## منابع\nSmith, J. (2024). Title.`;
  const check = evaluateSubmissionChecklist(draft, DEFAULT_JOURNALS[0]);
  assert.ok(check.passedCount >= 7);
  assert.ok(check.readinessPct >= 75);
});

test('evaluateSubmissionChecklist adds PRISMA and systematic review criteria when configured', () => {
  const settings = buildDefaultEvaluationSettings('systematic_review', 'q1_scopus');
  const draft = `# مرور نظام‌مند\n\n## چکیده\n**زمینه:** بررسی مدل‌ها. **روش‌ها:** جستجو در Scopus و PubMed با معیار ورود مشخص و نمودار جریان PRISMA. **یافته‌ها:** ارزیابی کیفیت با JBI انجام شد. **نتیجه‌گیری:** موثر است.\n\n## منابع\nRef`;
  const check = evaluateSubmissionChecklist(draft, undefined, settings);
  assert.ok(check.items.some((i) => i.group === 'scope' && i.id === 'scope-search-strategy' && i.passed));
  assert.ok(check.items.some((i) => i.group === 'guideline' && i.id === 'guide-prisma-flow' && i.passed));
  assert.equal(check.targetScorePct, 88);
});
