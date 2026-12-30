import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleMarkdownSections,
  computeLineDiff,
  exportReferencesToBibtex,
  exportReferencesToRis,
  extractDoi,
  formatReferenceFromMetadata,
  parseMarkdownSections,
} from './citationTools';

test('extractDoi extracts valid DOI strings cleanly', () => {
  assert.equal(
    extractDoi('Smith, J. (2023). Test. https://doi.org/10.1038/s41586-023-06000-1.'),
    '10.1038/s41586-023-06000-1',
  );
  assert.equal(extractDoi('No identifier here'), undefined);
});

test('exportReferencesToBibtex and RIS produce valid scholarly formats', () => {
  const sample = 'Smith, J. (2023). Neural Research. Nature, 610(2), 12-20. https://doi.org/10.1038/test1';
  const bib = exportReferencesToBibtex(sample, 'apa');
  assert.match(bib, /@article\{/);
  assert.match(bib, /year = \{2023\}/);
  assert.match(bib, /doi = \{10\.1038\/test1\}/);

  const ris = exportReferencesToRis(sample, 'apa');
  assert.match(ris, /^TY  - JOUR/m);
  assert.match(ris, /^PY  - 2023/m);
  assert.match(ris, /^ER  - /m);
});

test('formatReferenceFromMetadata supports APA, IEEE, and Vancouver', () => {
  const meta = {
    authors: ['Smith, J.', 'Doe, A.'],
    year: 2024,
    title: 'Deep Learning in Science',
    journal: 'Nature',
    volume: '625',
    issue: '3',
    pages: '101-110',
    doi: '10.1038/demo',
  };
  assert.match(formatReferenceFromMetadata(meta, 'apa'), /\(2024\)/);
  assert.match(formatReferenceFromMetadata(meta, 'ieee', 1), /^\[1\]/);
  assert.match(formatReferenceFromMetadata(meta, 'vancouver', 2), /^2\./);
});

test('parseMarkdownSections and assembleMarkdownSections round-trip headings', () => {
  const md = '## چکیده\n\nمتن چکیده.\n\n## مقدمه\n\nمتن مقدمه.';
  const sections = parseMarkdownSections(md);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].heading, 'چکیده');
  assert.equal(assembleMarkdownSections(sections), md);
});

test('computeLineDiff marks added and removed lines', () => {
  const diff = computeLineDiff('line1\nold\nline3', 'line1\nnew\nline3');
  assert.ok(diff.some((d) => d.type === 'removed' && d.text === 'old'));
  assert.ok(diff.some((d) => d.type === 'added' && d.text === 'new'));
  assert.ok(diff.some((d) => d.type === 'same' && d.text === 'line1'));
});
