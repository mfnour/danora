import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatSession, Library } from '../types';
import {
  LIBRARY_ACCENTS,
  LIBRARY_KINDS,
  LIBRARY_TEMPLATES,
  computeLibraryStats,
  filterAndSortLibraries,
} from './libraryPresets';

const sampleLibs: Library[] = [
  {
    id: 'l1',
    name: 'پروپوزال انرژی',
    description: 'طرح پژوهشی خورشیدی',
    kind: 'grant',
    colorAccent: 'amber',
    tags: ['گرنت', 'انرژی'],
    categories: [{ id: 'c1', name: 'بودجه' }],
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'l2',
    name: 'مقاله هوش مصنوعی',
    description: 'مقاله ISI پزشکی',
    kind: 'paper',
    colorAccent: 'violet',
    pinned: true,
    tags: ['ISI'],
    categories: [
      { id: 'c2', name: 'مقدمه' },
      { id: 'c3', name: 'یافته‌ها' },
    ],
    createdAt: '2026-12-02T00:00:00.000Z',
  },
];

const sampleChats = [
  { id: 'ch1', libraryId: 'l1' },
  { id: 'ch2', libraryId: 'l1' },
  { id: 'ch3', libraryId: 'l2' },
] as ChatSession[];

test('library catalogs have unique ids', () => {
  assert.equal(new Set(LIBRARY_KINDS.map((k) => k.id)).size, LIBRARY_KINDS.length);
  assert.equal(new Set(LIBRARY_ACCENTS.map((a) => a.id)).size, LIBRARY_ACCENTS.length);
  assert.equal(new Set(LIBRARY_TEMPLATES.map((t) => t.id)).size, LIBRARY_TEMPLATES.length);
});

test('filterAndSortLibraries pins first and filters by query/kind', () => {
  const byChats = filterAndSortLibraries(sampleLibs, sampleChats, {
    query: '',
    kindFilter: 'all',
    pinnedOnly: false,
    sortBy: 'chats',
  });
  assert.equal(byChats[0].id, 'l2'); // pinned floats first

  const onlyGrant = filterAndSortLibraries(sampleLibs, sampleChats, {
    query: 'انرژی',
    kindFilter: 'grant',
    pinnedOnly: false,
    sortBy: 'recent',
  });
  assert.equal(onlyGrant.length, 1);
  assert.equal(onlyGrant[0].id, 'l1');

  const onlyPinned = filterAndSortLibraries(sampleLibs, sampleChats, {
    query: '',
    kindFilter: 'all',
    pinnedOnly: true,
    sortBy: 'title',
  });
  assert.equal(onlyPinned.length, 1);
  assert.equal(onlyPinned[0].id, 'l2');
});

test('computeLibraryStats summarizes counts accurately', () => {
  const stats = computeLibraryStats(sampleLibs, sampleChats);
  assert.equal(stats.totalLibraries, 2);
  assert.equal(stats.totalCategories, 3);
  assert.equal(stats.pinnedCount, 1);
  assert.equal(stats.totalChats, 3);
});
