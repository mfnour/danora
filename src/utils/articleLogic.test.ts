import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMarkdownTableFromRows,
  checkJournalCompliance,
  composeSystemInstruction,
  computeUsageStats,
  countWordsAndChars,
  groupChatsByDate,
  sanitizeFilename,
} from './articleLogic';
import type {
  AcademicLevelProfile,
  ArticleFormatProfile,
  ArticleTypeProfile,
  ChatSession,
  JournalProfile,
  SkillFile,
  UsageLogEntry,
} from '../types';

const TEST_JOURNAL: JournalProfile = {
  id: 'j1',
  name: 'Nature',
  publisher: 'Springer Nature',
  discipline: 'علوم پایه',
  citationStyle: 'Nature Numbered',
  wordLimit: 3000,
  abstractWordLimit: 200,
  sections: ['چکیده', 'مقدمه', 'نتایج', 'منابع'],
  constraints: 'چکیده تک‌پاراگرافی.',
  template: '',
};

const TEST_FORMAT: ArticleFormatProfile = {
  id: 'f1',
  name: 'IMRaD استاندارد',
  structure: 'مقدمه ← روش‌ها ← نتایج ← بحث',
  description: 'قالب آزمایشگاهی',
};

const TEST_LEVEL: AcademicLevelProfile = {
  id: 'l1',
  name: 'Q1 / ISI',
  toneGuideline: 'علمی و دقیق',
  rigorNote: 'اعتبارسنجی بالا',
};

const TEST_TYPE: ArticleTypeProfile = {
  id: 't1',
  name: 'مقاله پژوهشی اصیل',
  purpose: 'ارائه یافته‌های جدید',
  recommendedSections: ['چکیده', 'مقدمه', 'نتایج'],
};

const TEST_SKILLS: SkillFile[] = [
  {
    id: 's1',
    name: 'ویراستار علمی دقیق',
    filename: 'editor.md',
    summary: '',
    content: 'لحن متن را علمی نگه دار.',
    enabled: true,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 's2',
    name: 'بازنویسی در تراز Q1',
    filename: 'q1.md',
    summary: '',
    content: 'پیوند منطقی بین بخش‌ها را تقویت کن.',
    enabled: true,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 's3',
    name: 'داوری و کنترل ساختار مجله',
    filename: 'review.md',
    summary: '',
    content: 'ساختار را بررسی کن.',
    enabled: false,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
];

test('composeSystemInstruction includes journal constraints and only enabled skills', () => {
  const instruction = composeSystemInstruction({
    journal: TEST_JOURNAL,
    format: TEST_FORMAT,
    level: TEST_LEVEL,
    articleType: TEST_TYPE,
    skills: TEST_SKILLS,
    libraryName: 'پژوهش پزشکی',
    categoryName: 'پیش‌نویس',
  });

  assert.match(instruction, /Nature/);
  assert.match(instruction, /IMRaD/);
  assert.match(instruction, /Q1/);
  assert.match(instruction, /ویراستار علمی دقیق/);
  assert.match(instruction, /بازنویسی در تراز Q1/);
  assert.doesNotMatch(instruction, /داوری و کنترل ساختار مجله/);
});

test('countWordsAndChars handles Persian and English prose without markdown syntax noise', () => {
  const sample = '# عنوان مقاله\n\nاین یک **پاراگراف آزمایشی** با 5 واژه است.';
  const { wordCount, charCount } = countWordsAndChars(sample);
  assert.equal(wordCount, 10);
  assert.ok(charCount > 25);
});

test('checkJournalCompliance detects covered and missing sections and word limits', () => {
  const journal = {
    ...TEST_JOURNAL,
    wordLimit: 10,
    sections: ['چکیده', 'مقدمه', 'نتایج', 'منابع'],
  };
  const draft = '## چکیده\nخلاصه کوتاه پژوهش.\n## مقدمه\nبیان مسئله اصلی مقاله در چند جمله طولانی تر از حد.';
  const result = checkJournalCompliance(draft, journal);

  assert.equal(result.isOverWordLimit, true);
  assert.deepEqual(result.coveredSections, ['چکیده', 'مقدمه']);
  assert.deepEqual(result.missingSections, ['نتایج', 'منابع']);
});

test('computeUsageStats aggregates today, per-model, and 7-day buckets deterministically', () => {
  const ref = new Date('2026-12-20T15:00:00.000Z');
  const logs: UsageLogEntry[] = [
    {
      id: '1',
      timestamp: '2026-12-20T10:00:00.000Z',
      chatId: 'c1',
      chatTitle: 'تست ۱',
      modelId: 'claude-sonnet-5-5',
      inputTokens: 500,
      outputTokens: 300,
      quotaUnits: 2000,
    },
    {
      id: '2',
      timestamp: '2026-12-19T10:00:00.000Z',
      chatId: 'c2',
      chatTitle: 'تست ۲',
      modelId: 'gpt-6-3-astra',
      inputTokens: 1000,
      outputTokens: 500,
      quotaUnits: 6000,
    },
  ];
  const stats = computeUsageStats(logs, ref);
  assert.equal(stats.todayTokens, 800);
  assert.equal(stats.todayMessages, 1);
  assert.equal(stats.totalTokens, 2300);
  assert.equal(stats.byModel['claude-sonnet-5-5'].tokens, 800);
  assert.equal(stats.byModel['gpt-6-3-astra'].tokens, 1500);
  assert.equal(stats.last7Days.length, 7);
  assert.equal(stats.last7Days[6].tokens, 800);
  assert.equal(stats.last7Days[5].tokens, 1500);
});

test('groupChatsByDate sorts chats into Persian date groups', () => {
  const ref = new Date('2026-12-20T18:00:00.000Z');
  const mk = (id: string, iso: string): ChatSession => ({
    id,
    title: id,
    modelId: 'claude-sonnet-5-5',
    messages: [],
    createdAt: iso,
    updatedAt: iso,
  });
  const groups = groupChatsByDate(
    [
      mk('today', '2026-12-20T12:00:00.000Z'),
      mk('yesterday', '2026-12-19T12:00:00.000Z'),
      mk('week', '2026-12-16T12:00:00.000Z'),
      mk('old', '2026-12-01T12:00:00.000Z'),
    ],
    ref,
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ['امروز', 'دیروز', 'هفته گذشته', 'قدیمی‌تر'],
  );
});

test('buildMarkdownTableFromRows escapes pipes and handles uneven rows', () => {
  const md = buildMarkdownTableFromRows([
    ['نام', 'امتیاز'],
    ['مدل A | جدید', '92'],
    ['مدل B'],
  ]);
  assert.match(md, /\| نام \| امتیاز \|/);
  assert.match(md, /مدل A \\\| جدید/);
  assert.match(md, /\| مدل B \|  \|/);
});

test('sanitizeFilename strips traversal and illegal characters', () => {
  assert.equal(sanitizeFilename('../../secret:file?.docx'), 'secretfile.docx');
  assert.equal(sanitizeFilename('مقاله هوش مصنوعی'), 'مقاله-هوش-مصنوعی');
  assert.equal(sanitizeFilename('   '), 'article');
});
