import { loadEvaluationSettings, sanitizeEvaluationSettings } from './evaluationConfig';
import type { StoredAppState } from '../types';
import {
  DEFAULT_ARTICLE_TYPES,
  DEFAULT_CHATS,
  DEFAULT_FORMATS,
  DEFAULT_JOURNALS,
  DEFAULT_LEVELS,
  DEFAULT_LIBRARIES,
  DEFAULT_SKILLS,
  DEFAULT_USAGE_LOGS,
  DEFAULT_USAGE_SETTINGS,
  normalizeModelId,
} from '../data/defaults';

export function getInitialAppState(): StoredAppState {
  return {
    evaluationSettings: loadEvaluationSettings(),
    chats: DEFAULT_CHATS,
    activeChatId: null,
    libraries: DEFAULT_LIBRARIES,
    journals: DEFAULT_JOURNALS,
    formats: DEFAULT_FORMATS,
    levels: DEFAULT_LEVELS,
    articleTypes: DEFAULT_ARTICLE_TYPES,
    skills: DEFAULT_SKILLS,
    usageLogs: DEFAULT_USAGE_LOGS,
    usageSettings: DEFAULT_USAGE_SETTINGS,
    theme: 'light',
  };
}

export function normalizeWorkspace(parsed: Partial<StoredAppState> | null): StoredAppState {
  const fallback = getInitialAppState();
  if (!parsed) return fallback;
  return {
    evaluationSettings: parsed.evaluationSettings ? sanitizeEvaluationSettings(parsed.evaluationSettings) : fallback.evaluationSettings,
    chats: Array.isArray(parsed.chats)
      ? parsed.chats.map((c) => ({
          ...c,
          modelId: normalizeModelId(c.modelId),
          messages: Array.isArray(c.messages)
            ? c.messages.map((m) =>
                m.modelId ? { ...m, modelId: normalizeModelId(m.modelId) } : m,
              )
            : [],
        }))
      : [],
    activeChatId: parsed.activeChatId ?? null,
    libraries: Array.isArray(parsed.libraries) ? parsed.libraries : fallback.libraries,
    journals: Array.isArray(parsed.journals) ? parsed.journals : fallback.journals,
    formats: Array.isArray(parsed.formats) ? parsed.formats : fallback.formats,
    levels: Array.isArray(parsed.levels) ? parsed.levels : fallback.levels,
    articleTypes: Array.isArray(parsed.articleTypes)
      ? parsed.articleTypes
      : fallback.articleTypes,
    skills: Array.isArray(parsed.skills) ? parsed.skills : fallback.skills,
    usageLogs: Array.isArray(parsed.usageLogs)
      ? parsed.usageLogs.map((l) => ({ ...l, modelId: normalizeModelId(l.modelId) }))
      : [],
    usageSettings:
      parsed.usageSettings &&
      typeof parsed.usageSettings.dailyTokenLimit === 'number' &&
      typeof parsed.usageSettings.dailyMessageLimit === 'number'
        ? parsed.usageSettings
        : fallback.usageSettings,
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
  };
}

export function workspaceSnapshot(state: StoredAppState): StoredAppState {
  const lightChats = state.chats.map((chat) => ({
    ...chat,
    messages: chat.messages.map((m) => ({
      ...m,
      attachments: m.attachments?.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        kind: a.kind,
        extractedText: a.extractedText ? a.extractedText.slice(0, 20000) : undefined,
      })),
    })),
  }));

  return {
    ...state,
    chats: lightChats,
    usageLogs: state.usageLogs.slice(-300),
  };
}

// Only unacknowledged edits belong in the recovery cache.
const draftKey = (userId: string) => `danora-workspace-draft:${userId}`;

export function readWorkspaceDraft(userId: string) {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(userId)) || 'null');
    if (!draft || !Array.isArray(draft.state?.chats) ||
        !(draft.baseUpdatedAt === null || typeof draft.baseUpdatedAt === 'string')) return null;
    return { state: normalizeWorkspace(draft.state), baseUpdatedAt: draft.baseUpdatedAt as string | null };
  } catch {
    return null;
  }
}

export function saveWorkspaceDraft(userId: string, state: StoredAppState, baseUpdatedAt: string | null) {
  try {
    const value = JSON.stringify({ state, baseUpdatedAt });
    localStorage.setItem(draftKey(userId), value);
    return value;
  } catch {
    return null;
  }
}

export function clearWorkspaceDraft(userId: string, expected?: string | null) {
  try {
    const key = draftKey(userId);
    if (expected === undefined || localStorage.getItem(key) === expected) localStorage.removeItem(key);
  } catch {
    // Browser storage can be unavailable.
  }
}
