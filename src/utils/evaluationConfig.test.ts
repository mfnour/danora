import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REPORTING_GUIDELINES,
  RESEARCH_SCOPES,
  STRICTNESS_LEVELS,
  applyScopeAndStrictnessPreset,
  buildDefaultEvaluationSettings,
  countActiveCriteria,
  estimateStrictnessScoreDelta,
  sanitizeEvaluationSettings,
  summarizeEvaluationPromptContext,
} from './evaluationConfig';

test('evaluation catalogs define rich variety with unique ids', () => {
  assert.ok(RESEARCH_SCOPES.length >= 14);
  assert.equal(new Set(RESEARCH_SCOPES.map((s) => s.id)).size, RESEARCH_SCOPES.length);
  assert.equal(STRICTNESS_LEVELS.length, 5);
  assert.equal(REPORTING_GUIDELINES.length, 9);
});

test('rigor index rises strictly with strictness level', () => {
  const levels = ['exploratory', 'standard', 'strict', 'q1_scopus', 'elite'] as const;
  const scores = levels.map((lvl) =>
    estimateStrictnessScoreDelta(buildDefaultEvaluationSettings('isi_paper', lvl)),
  );
  for (let i = 1; i < scores.length; i += 1) {
    assert.ok(scores[i] > scores[i - 1], `Expected level ${levels[i]} (${scores[i]}) > ${levels[i - 1]} (${scores[i - 1]})`);
  }
});

test('applyScopeAndStrictnessPreset updates defaults while preserving user language and notes', () => {
  const initial = buildDefaultEvaluationSettings('isi_paper', 'standard');
  initial.language = 'en';
  initial.customNotes = 'تمرکز روی اعتبار بیرونی';
  initial.discipline = 'medical';

  const updated = applyScopeAndStrictnessPreset(initial, 'systematic_review', 'q1_scopus');
  assert.equal(updated.researchScope, 'systematic_review');
  assert.equal(updated.strictnessLevel, 'q1_scopus');
  assert.equal(updated.reportingGuideline, 'prisma');
  assert.equal(updated.language, 'en');
  assert.equal(updated.discipline, 'medical');
  assert.equal(updated.customNotes, 'تمرکز روی اعتبار بیرونی');
  assert.equal(updated.thresholds.readinessPassScore, 88);
  assert.equal(updated.hasCustomThresholds, false);
});

test('sanitizeEvaluationSettings clamps invalid values safely', () => {
  const sanitized = sanitizeEvaluationSettings({
    researchScope: 'unknown_scope',
    strictnessLevel: 'elite',
    thresholds: {
      minWordCount: 5000,
      maxWordCount: 200,
      maxWordsPerSentence: 999,
      minKeywords: 6,
      maxKeywords: 2,
      readinessPassScore: 5,
    },
    customNotes: 'a'.repeat(1000),
  });
  assert.equal(sanitized.researchScope, 'isi_paper');
  assert.equal(sanitized.strictnessLevel, 'elite');
  assert.ok(sanitized.thresholds.maxWordCount > sanitized.thresholds.minWordCount);
  assert.equal(sanitized.thresholds.maxWordsPerSentence, 80);
  assert.equal(sanitized.thresholds.maxKeywords, 6);
  assert.equal(sanitized.thresholds.readinessPassScore, 30);
  assert.equal(sanitized.customNotes.length, 600);
});

test('summarizeEvaluationPromptContext and countActiveCriteria reflect active settings', () => {
  const settings = buildDefaultEvaluationSettings('clinical_trial', 'elite');
  assert.ok(countActiveCriteria(settings.criteria) >= 8);
  const summary = summarizeEvaluationPromptContext(settings);
  assert.ok(summary.includes('CONSORT'));
  assert.ok(summary.includes('نخبه'));
  assert.ok(summary.includes('۹۵') || summary.includes('95'));
});
