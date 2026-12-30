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

const LEGACY_KEYS = ['chat-article-state-v1', 'chat-article-state-v2'];
const STORAGE_KEY = 'chat-article-state-v3';

export function getInitialAppState(): StoredAppState {
  return {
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

export function loadAppState(): StoredAppState {
  const fallback = getInitialAppState();
  try {
    for (const legacy of LEGACY_KEYS) {
      localStorage.removeItem(legacy);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredAppState>;
    return {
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
  } catch {
    return fallback;
  }
}

export function saveAppState(state: StoredAppState): void {
  try {
    const lightChats = state.chats.slice(0, 60).map((chat) => ({
      ...chat,
      messages: chat.messages.slice(-80).map((m) => ({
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

    const payload: StoredAppState = {
      ...state,
      chats: lightChats,
      usageLogs: state.usageLogs.slice(-300),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota reached silently—keep running cleanly in memory
  }
}
