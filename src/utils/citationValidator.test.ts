import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCitations,
  extractReferencesSection,
  validateCitationEntry,
} from './citationValidator';

const SAMPLE_APA_MANUSCRIPT = `## مقدمه
پژوهش‌های اخیر نشان داده‌اند که یادگیری عمیق دقت غربالگری بالینی را افزایش می‌دهد (Smith, 2024). در مطالعات داخلی نیز بر اهمیت ارزیابی تعمیم‌پذیری تاکید شده است (رضایی، ۱۴۰۳).

## منابع
Smith, J. A., & Lee, K. (2024). Deep learning for clinical screening: A multicenter evaluation. Nature Medicine, 30(4), 112–120. https://doi.org/10.1038/s41591-024-0001

Brown, M. (2022). Retrieved from https://example.com/report

[3] K. Tanaka, "Model generalization," IEEE Trans., 2021.

رضایی، علی، و محمدی، سارا (۱۴۰۳). ارزیابی الگوریتم‌های پردازش متن علمی فارسی. نشریه علمی پژوهشی هوش مصنوعی، ۱۲(۲)، ۴۵–۶۲.`;

const SAMPLE_IEEE_MANUSCRIPT = `## Introduction
Recent transformer architectures achieve strong benchmark results [1], [2]. Prior clinical surveys highlighted data drift challenges [4].

## References
[1] J. A. Smith and K. Lee, "Adaptive vision transformers for retinal screening," IEEE Trans. Med. Imag., vol. 43, no. 2, pp. 310–322, Feb. 2024.

[2] M. Brown (2023). Evaluation of medical NLP pipelines. Journal of AI.

[3] A. Rezaei, "Persian academic text normalization," in Proc. IEEE Int. Conf. NLP, pp. 88–94, 2023.`;

const SAMPLE_VANCOUVER_MANUSCRIPT = `## Background
Clinical trials confirm diagnostic robustness (1).

## References
1. Smith JA, Lee K. Adaptive vision screening in primary care. Lancet. 2024;403(10425):112-20. doi:10.1016/S0140-6736(24)0001-X.
2. Brown M. Evaluation report without volume details 2023`;

const SAMPLE_CHICAGO_MANUSCRIPT = `## Introduction
Digital governance reshapes organizational resilience (Karimi 2024).

## Bibliography
Karimi, Sara. "Digital Resilience in Healthcare Systems." Journal of Management Review 41, no. 2 (2024): 18–39. https://doi.org/10.1000/jmr.2024.41

[2] Unformatted bracket item 2022`;

const SAMPLE_HARVARD_MANUSCRIPT = `## Introduction
Evidence-based policy requires reproducible benchmarks (Patel, 2023).

## References
Patel, R. (2023). Reproducible benchmarks in public health. Global Health Journal, 15(3), 44–59. https://doi.org/10.1000/ghj.2023

Davis, L. Missing parentheses 2021. Academic Press.`;

test('extractReferencesSection splits Persian and English reference headings cleanly', () => {
  const fa = extractReferencesSection('## مقدمه\nمتن مقاله.\n\n## منابع\nرضایی، علی (۱۴۰۳). عنوان.');
  assert.equal(fa.sourceMode, 'section');
  assert.match(fa.body, /مقدمه/);
  assert.match(fa.referencesBlock, /رضایی/);

  const rawOnly = extractReferencesSection('[1] J. Smith, "Title," IEEE, vol. 1, 2024.');
  assert.equal(rawOnly.sourceMode, 'full');
  assert.equal(rawOnly.body, '');
});

test('validateCitationEntry accepts well-formed APA 7th English and Persian citations', () => {
  const en = validateCitationEntry(
    'Smith, J. A., & Lee, K. (2024). Clinical AI screening. Nature Medicine, 30(4), 112–120. https://doi.org/10.1038/test',
    1,
    'apa',
  );
  assert.equal(en.status, 'valid');
  assert.equal(en.issues.length, 0);

  const fa = validateCitationEntry(
    'رضایی، علی (۱۴۰۳). ارزیابی متن علمی فارسی. نشریه هوش مصنوعی، ۱۲(۲)، ۴۵–۶۲. https://doi.org/10.2200/fa',
    2,
    'apa',
  );
  assert.equal(fa.status, 'valid');
});

test('validateCitationEntry flags IEEE brackets inside APA mode and missing year', () => {
  const wrongBracket = validateCitationEntry(
    '[1] Smith, J. (2024). Title. Journal.',
    1,
    'apa',
  );
  assert.equal(wrongBracket.status, 'error');
  assert.ok(wrongBracket.issues.some((i) => /IEEE/.test(i.message)));

  const noYear = validateCitationEntry('Smith, J. Missing year title.', 2, 'apa');
  assert.equal(noYear.status, 'error');
});

test('validateCitationEntry validates IEEE format accurately', () => {
  const good = validateCitationEntry(
    '[1] J. A. Smith and K. Lee, "Adaptive vision transformers," IEEE Trans. Med. Imag., vol. 43, no. 2, pp. 310–322, 2024.',
    1,
    'ieee',
  );
  assert.equal(good.status, 'valid');

  const apaInIeee = validateCitationEntry(
    '[2] M. Brown (2023). Evaluation of medical NLP pipelines. Journal of AI.',
    2,
    'ieee',
  );
  assert.equal(apaInIeee.status, 'error');
  assert.ok(apaInIeee.issues.some((i) => /APA/.test(i.message)));
});

test('evaluateCitations detects ordering issues and in-text cross-reference mismatches', () => {
  const apaReport = evaluateCitations(SAMPLE_APA_MANUSCRIPT, 'apa');
  assert.equal(apaReport.totalCount, 4);
  assert.equal(apaReport.sourceMode, 'section');
  assert.ok(apaReport.errorCount >= 1);
  assert.ok(apaReport.orderingIssues.length >= 1);
  assert.ok(apaReport.uncitedReferences.includes(2));

  const ieeeReport = evaluateCitations(SAMPLE_IEEE_MANUSCRIPT, 'ieee');
  assert.equal(ieeeReport.totalCount, 3);
  assert.equal(ieeeReport.validCount, 2);
  assert.equal(ieeeReport.errorCount, 1);
  assert.deepEqual(ieeeReport.missingReferences, ['[4]']);
  assert.deepEqual(ieeeReport.uncitedReferences, [3]);

  const proseOnly = evaluateCitations('# عنوان\n## چکیده\nمتن بدون بخش منابع.', 'apa', {
    requireSectionHeading: true,
  });
  assert.equal(proseOnly.totalCount, 0);
});

test('evaluateCitations validates Vancouver, Chicago, and Harvard samples', () => {
  const vancouver = evaluateCitations(SAMPLE_VANCOUVER_MANUSCRIPT, 'vancouver');
  assert.equal(vancouver.totalCount, 2);
  assert.equal(vancouver.validCount, 1);
  assert.ok(vancouver.uncitedReferences.includes(2));

  const chicago = evaluateCitations(SAMPLE_CHICAGO_MANUSCRIPT, 'chicago');
  assert.equal(chicago.totalCount, 2);
  assert.equal(chicago.validCount, 1);
  assert.equal(chicago.errorCount, 1);

  const harvard = evaluateCitations(SAMPLE_HARVARD_MANUSCRIPT, 'harvard');
  assert.equal(harvard.totalCount, 2);
  assert.equal(harvard.validCount, 1);
  assert.equal(harvard.warningCount, 1);
});
