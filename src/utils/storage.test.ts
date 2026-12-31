import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearWorkspaceDraft, getInitialAppState, normalizeWorkspace, readWorkspaceDraft,
  saveWorkspaceDraft, workspaceSnapshot,
} from './storage';

test('workspace recovery is scoped to the user and a late acknowledgement preserves newer edits', () => {
  const items = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  } });
  try {
    const initial = getInitialAppState();
    const first = saveWorkspaceDraft('student', initial, null);
    assert.equal(readWorkspaceDraft('researcher'), null);
    const next = saveWorkspaceDraft('student', { ...initial, theme: 'dark' }, 'revision');
    clearWorkspaceDraft('student', first);
    const recovered = readWorkspaceDraft('student');
    assert.equal(recovered?.baseUpdatedAt, 'revision');
    assert.equal(recovered?.state.theme, 'dark');
    clearWorkspaceDraft('student', next);
    assert.equal(readWorkspaceDraft('student'), null);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('workspace round trip retains article edits and evaluation preferences', () => {
  const state = getInitialAppState();
  state.evaluationSettings.criteria.checkStatistics = false;
  const date = new Date().toISOString();
  const draft = { title: 'Revised title', content: 'Revised manuscript' };
  state.chats = [{ id: 'chat', title: 'Chat', createdAt: date, updatedAt: date,
    modelId: 'claude-sonnet-5-5', messages: [{ id: 'reply', role: 'assistant',
      content: 'Original reply', createdAt: date, articleDraft: draft }] }];
  const restored = normalizeWorkspace(JSON.parse(JSON.stringify(workspaceSnapshot(state))));
  assert.deepEqual(restored.chats[0].messages[0].articleDraft, draft);
  assert.equal(restored.chats[0].messages[0].content, 'Original reply');
  assert.equal(restored.evaluationSettings.criteria.checkStatistics, false);
});
