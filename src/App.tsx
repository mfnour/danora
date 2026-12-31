import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertTriangle, Bell, Info, Menu, PanelRightOpen, Plus, Wrench, X } from 'lucide-react';
import type {
  AcademicLevelProfile,
  ActiveUserAlert,
  AppView,
  ArticleFormatProfile,
  ArticleSnapshot,
  ArticleTypeProfile,
  AuthUser,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  JournalProfile,
  Library,
  ModelTierId,
  PublicPlatformConfig,
  ServerUsageSummary,
  SkillFile,
  StoredAppState,
  UsageLogEntry,
  UsageSettings,
} from './types';
import { DEFAULT_LEVEL_ID, DEFAULT_MODEL_ID, getModelConfig, normalizeModelId } from './data/defaults';
import {
  composeSystemInstruction,
  countWords,
  createId,
  estimateTokens,
} from './utils/articleLogic';
import { selectModelForPrompt } from './utils/modelRouter';
import {
  getBestAllowedModelId,
  resolveEffectiveUserSubscription,
} from './utils/subscriptionAccess';
import { getInitialAppState, normalizeWorkspace, readWorkspaceDraft, saveWorkspaceDraft, clearWorkspaceDraft, workspaceSnapshot } from './utils/storage';
import { authHeaders, clearAuthToken, setAuthToken } from './utils/authSession';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { ArtifactDrawer } from './components/ArtifactDrawer';
import { LibrariesView } from './components/LibrariesView';
import { JournalsView } from './components/JournalsView';
import { SkillsView } from './components/SkillsView';
import { UsageView } from './components/UsageView';
import { AnalysisToolsView } from './components/AnalysisToolsView';
import { AdminPortal } from './components/AdminPortal';
import { BrandAvatar } from './components/BrandAvatar';
import { LoginView } from './components/LoginView';
import { AcademicDashboard } from './components/AcademicDashboard';
import { SubscriptionsView } from './components/SubscriptionsView';
import { ResearchEnginesView } from './components/ResearchEnginesView';
import { ModelsListView } from './components/ModelsListView';
import { LegalPageView, type LegalDocId } from './components/LegalPageView';
import {
  getDocumentTitle,
  getViewPath,
  normalizePathname,
  resolveAdminRoute,
  resolveLegalRoute,
  resolveViewRoute,
} from './utils/appRoutes';

export default function App() {
  const [state, setState] = useState<StoredAppState>(getInitialAppState);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [sessionChecking, setSessionChecking] = useState(true);
  const [hasUsers, setHasUsers] = useState<boolean | null>(null);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [adminRoute, setAdminRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? resolveAdminRoute(window.location.pathname) : false,
  );
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    typeof window !== 'undefined' ? resolveLegalRoute(window.location.pathname) : null,
  );
  const [platformConfig, setPlatformConfig] = useState<PublicPlatformConfig | null>(null);
  const [activeAlerts, setActiveAlerts] = useState<ActiveUserAlert[]>([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [view, setView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? (resolveViewRoute(window.location.pathname) ?? 'chat') : 'chat',
  );
  const intendedViewRef = useRef<AppView | null>(
    typeof window !== 'undefined' ? resolveViewRoute(window.location.pathname) : null,
  );
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsedDesktop, setSidebarCollapsedDesktop] = useState(false);
  const [activeLibraryFilter, setActiveLibraryFilter] = useState<string | null>(null);

  const navigateToView = (nextView: AppView, options?: { replace?: boolean }) => {
    setAdminRoute(false);
    setLegalDoc(null);
    setView(nextView);
    if (nextView !== 'chat') setArtifact((a) => ({ ...a, open: false }));
    const nextPath = getViewPath(nextView);
    if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== nextPath) {
      if (options?.replace) {
        window.history.replaceState({ view: nextView }, '', nextPath);
      } else {
        window.history.pushState({ view: nextView }, '', nextPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    const onPopState = () => {
      const nextLegal = resolveLegalRoute(window.location.pathname);
      const nextAdmin = resolveAdminRoute(window.location.pathname);
      setLegalDoc(nextLegal);
      setAdminRoute(nextAdmin);
      if (!nextLegal && !nextAdmin) {
        const nextView = resolveViewRoute(window.location.pathname);
        if (nextView) {
          setView(nextView);
          if (nextView !== 'chat') setArtifact((a) => ({ ...a, open: false }));
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = getDocumentTitle({
      legalDoc,
      adminRoute,
      authenticated: Boolean(authUser),
      view,
    });
  }, [legalDoc, adminRoute, authUser, view]);

  const openLegalDoc = (docId: LegalDocId) => {
    setLegalDoc(docId);
    const nextPath = `/${docId}`;
    if (normalizePathname(window.location.pathname) !== nextPath) {
      window.history.pushState({ legalDoc: docId }, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeLegalDoc = () => {
    setLegalDoc(null);
    if (resolveLegalRoute(window.location.pathname)) {
      const target = authUser ? getViewPath(view) : '/';
      window.history.pushState({}, '', target);
    }
  };

  const navigateToMainApp = () => {
    const target = authUser ? view : 'dashboard';
    navigateToView(target);
  };

  const [draftConfig, setDraftConfig] = useState<{
    libraryId?: string;
    categoryId?: string;
    journalId?: string;
    formatId?: string;
    levelId?: string;
    articleTypeId?: string;
    modelId: ModelTierId;
    autoModel?: boolean;
  }>({
    journalId: undefined,
    formatId: undefined,
    levelId: DEFAULT_LEVEL_ID,
    articleTypeId: undefined,
    modelId: DEFAULT_MODEL_ID,
    autoModel: true,
  });
  const [serverUsage, setServerUsage] = useState<ServerUsageSummary | null>(null);
  const [usageRefreshing, setUsageRefreshing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'local' | 'error' | 'conflict' | 'loadError'>('saving');

  const [artifact, setArtifact] = useState<{ open: boolean; messageId?: string; chatId?: string }>({ open: false });

  const [printPayload, setPrintPayload] = useState<{
    title: string;
    content: string;
    journalName?: string;
  } | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const workspaceRevision = useRef<string | null>(null);
  const savedState = useRef<StoredAppState | null>(null);
  const accountGeneration = useRef(0);
  const usageRequest = useRef(0);
  const configRequest = useRef(0);
  const writeQueue = useRef(Promise.resolve());
  const loadGeneration = useRef(0);
  const syncedUserIdRef = useRef<string | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  // Persist app state cleanly to local cache + debounced per-user server workspace sync
  useEffect(() => {
    if (!authUser || syncedUserIdRef.current !== authUser.id) return;
    if (savedState.current === state) return;
    const generation = loadGeneration.current;
    const payload = workspaceSnapshot(state);
    let cached = saveWorkspaceDraft(authUser.id, payload, workspaceRevision.current);
    setSaveStatus('saving');
    let current = true;
    const headers = authHeaders({ 'Content-Type': 'application/json' });
    const timer = window.setTimeout(() => {
      writeQueue.current = writeQueue.current.then(async () => {
        if (!current || generation !== loadGeneration.current) return;
        cached = saveWorkspaceDraft(authUser.id, payload, workspaceRevision.current);
        try {
          const res = await fetch('/api/workspace', {
            method: 'PUT', headers, credentials: 'same-origin',
            body: JSON.stringify({ state: payload, baseUpdatedAt: workspaceRevision.current }),
          });
          if (res.status === 409) {
            if (current) setSaveStatus('conflict');
            return;
          }
          if (!res.ok) throw new Error('Workspace save failed');
          const { updatedAt } = await res.json();
          clearWorkspaceDraft(authUser.id, cached);
          if (generation !== loadGeneration.current) return;
          workspaceRevision.current = updatedAt;
          savedState.current = state;
          if (current) setSaveStatus('saved');
        } catch {
          if (current) setSaveStatus(cached ? 'local' : 'error');
        }
      });
    }, 650);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [state, authUser?.id, saveAttempt]);

  const loadWorkspaceForUser = async (userId: string, token?: string) => {
    const generation = ++loadGeneration.current;
    setSaveStatus('saving');
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : authHeaders();
      const res = await fetch('/api/workspace', {
        headers,
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('Workspace load failed');
      const data = (await res.json()) as { updatedAt: string | null; state?: Partial<StoredAppState> | null };
      if (generation !== loadGeneration.current) return;
      syncedUserIdRef.current = userId;
      const remote = normalizeWorkspace(data.state ?? null);
      const draft = readWorkspaceDraft(userId);
      workspaceRevision.current = draft ? draft.baseUpdatedAt : data.updatedAt;
      savedState.current = remote;
      setState(draft ? draft.state : remote);
      setSaveStatus(draft ? 'saving' : 'saved');
    } catch {
      if (generation === loadGeneration.current) setSaveStatus('loadError');
    }
  };

  const refreshPlatformConfig = async () => {
    const request = ++configRequest.current;
    try {
      const res = await fetch('/api/platform/config', { cache: 'no-store' });
      if (res.ok) {
        const cfg = (await res.json()) as PublicPlatformConfig;
        if (request === configRequest.current) setPlatformConfig(cfg);
      }
    } catch {
      // Keep last known platform config
    }
  };

  const refreshServerUsage = async () => {
    const generation = accountGeneration.current;
    const request = ++usageRequest.current;
    const isCurrent = () => generation === accountGeneration.current && request === usageRequest.current;
    const options: RequestInit = { headers: authHeaders(), credentials: 'same-origin', cache: 'no-store' };
    setUsageRefreshing(true);
    try {
      await Promise.allSettled([
        fetch('/api/usage', options).then(async res => {
          if (!res.ok) return;
          const data = await res.json() as ServerUsageSummary;
          if (!isCurrent()) return;
          setServerUsage(data);
          if (data.subscriptionSummary) setAuthUser(user => user && ({ ...user, subscriptionSummary: data.subscriptionSummary }));
        }),
        fetch('/api/alerts/active', options).then(async res => {
          if (!res.ok) return;
          const data = await res.json() as { alerts?: ActiveUserAlert[] };
          if (isCurrent() && Array.isArray(data.alerts)) setActiveAlerts(data.alerts);
        }),
      ]);
    } finally {
      if (isCurrent()) setUsageRefreshing(false);
    }
  };

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void refreshPlatformConfig();
      if (authUser) void refreshServerUsage();
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [authUser?.id]);

  // Check auth status, public platform controls, and restore persistent cookie/token session
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      void refreshPlatformConfig();
      try {
        const statusRes = await fetch('/api/auth/status', {
          headers: authHeaders(),
          credentials: 'same-origin',
        });
        const statusData = statusRes.ok
          ? ((await statusRes.json()) as {
              hasUsers?: boolean;
              adminSetupRequired?: boolean;
              authenticated?: boolean;
            })
          : { hasUsers: true, adminSetupRequired: false, authenticated: false };
        if (active) {
          setHasUsers(Boolean(statusData.hasUsers));
          setAdminSetupRequired(Boolean(statusData.adminSetupRequired));
        }

        if (statusData.authenticated && active) {
          const meRes = await fetch('/api/auth/me', {
            headers: authHeaders(),
            credentials: 'same-origin',
          });
          if (meRes.ok && active) {
            const meData = (await meRes.json()) as { user?: AuthUser };
            if (meData.user) {
              setAuthUser(meData.user);
              const routeView = resolveViewRoute(window.location.pathname);
              if (!resolveAdminRoute(window.location.pathname) && !resolveLegalRoute(window.location.pathname)) {
                if (routeView) {
                  setView(routeView);
                } else {
                  const defaultView: AppView = meData.user.accountType ? 'dashboard' : 'chat';
                  setView(defaultView);
                  window.history.replaceState({ view: defaultView }, '', getViewPath(defaultView));
                }
              }
              await loadWorkspaceForUser(meData.user.id);
              void refreshServerUsage();
            }
          }
        }
      } catch {
        if (active) {
          setHasUsers(true);
          setAdminSetupRequired(false);
        }
      } finally {
        if (active) setSessionChecking(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = (token: string, user: AuthUser) => {
    accountGeneration.current++;
    setActiveAlerts([]);
    setDismissedAlertIds([]);
    setServerUsage(null);
    setAuthToken(token);
    syncedUserIdRef.current = null;
    setAuthUser(user);
    setHasUsers(true);
    if (!resolveAdminRoute(window.location.pathname)) {
      const targetView = intendedViewRef.current || (user.accountType ? 'dashboard' : 'chat');
      intendedViewRef.current = null;
      navigateToView(targetView, { replace: true });
    }
    if (user.role === 'admin') setAdminSetupRequired(false);
    void loadWorkspaceForUser(user.id, token);
    void refreshServerUsage();
  };

  const handleLogout = async () => {
    accountGeneration.current++;
    loadGeneration.current++;
    abortRef.current?.abort();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
    } catch {
      // Clear local session regardless of network response
    }
    clearAuthToken();
    syncedUserIdRef.current = null;
    setAuthUser(null);
    setServerUsage(null);
    setView('chat');
    intendedViewRef.current = null;
    if (!resolveAdminRoute(window.location.pathname) && !resolveLegalRoute(window.location.pathname)) {
      window.history.replaceState({}, '', '/');
    }
    setState(getInitialAppState());
    setArtifact({ open: false });
  };

  const userSubscriptionSummary = useMemo(
    () => (authUser ? resolveEffectiveUserSubscription(authUser) : undefined),
    [authUser],
  );
  const maxAllowedPowerRank: 1 | 2 | 3 | 4 | 5 =
    authUser?.role === 'admin'
      ? 5
      : userSubscriptionSummary?.allowedPowerRank || 3;
  const disabledModels = useMemo(
    () => platformConfig?.disabledModels || [],
    [platformConfig],
  );
  const effectiveDraftConfig = useMemo(
    () => ({
      ...draftConfig,
      modelId: getBestAllowedModelId(
        draftConfig.modelId,
        maxAllowedPowerRank,
        disabledModels,
        authUser?.role,
      ),
    }),
    [draftConfig, maxAllowedPowerRank, disabledModels, authUser?.role],
  );

  const activeChat = useMemo(
    () => state.chats.find((c) => c.id === state.activeChatId) || null,
    [state.chats, state.activeChatId],
  );

  const currentJournalId = activeChat ? activeChat.journalId : effectiveDraftConfig.journalId;
  const currentArticleTypeId = activeChat
    ? activeChat.articleTypeId
    : effectiveDraftConfig.articleTypeId;
  const activeJournal = state.journals.find((j) => j.id === currentJournalId);
  const activeArticleType = state.articleTypes.find((t) => t.id === currentArticleTypeId);

  const handleNewChat = (libraryId?: string, categoryId?: string) => {
    const lib = state.libraries.find((l) => l.id === libraryId);
    setDraftConfig((prev) => ({
      ...prev,
      libraryId: libraryId || undefined,
      categoryId: categoryId || undefined,
      journalId: lib?.defaultJournalId || prev.journalId,
      formatId: lib?.defaultFormatId || prev.formatId,
      levelId: lib?.defaultLevelId || prev.levelId,
    }));
    setState((prev) => ({ ...prev, activeChatId: null }));
    setArtifact({ open: false });
    navigateToView('chat');
  };

  const handleUpdateConfig = (patch: Partial<typeof draftConfig>) => {
    if (activeChat) {
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) =>
          c.id === activeChat.id
            ? { ...c, ...patch, updatedAt: new Date().toISOString() }
            : c,
        ),
      }));
    } else {
      setDraftConfig((prev) => ({ ...prev, ...patch }));
    }
  };

  const streamAssistantResponse = async (
    targetChat: ChatSession,
    historyMessages: ChatMessage[],
  ) => {
    const modelCfg = getModelConfig(targetChat.modelId);
    const journal = state.journals.find((j) => j.id === targetChat.journalId);
    const format = state.formats.find((f) => f.id === targetChat.formatId);
    const level = state.levels.find((l) => l.id === targetChat.levelId);
    const articleType = state.articleTypes.find((t) => t.id === targetChat.articleTypeId);
    const lib = state.libraries.find((l) => l.id === targetChat.libraryId);
    const cat = lib?.categories.find((c) => c.id === targetChat.categoryId);

    const systemInstruction = composeSystemInstruction({
      journal,
      format,
      level,
      articleType,
      skills: state.skills,
      libraryName: lib?.name,
      categoryName: cat?.name,
      userAccountType: authUser?.accountType,
      userProfile: authUser?.profile,
    });

    const assistantMsgId = createId('msg');
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      modelId: targetChat.modelId,
    };

    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === targetChat.id
          ? {
              ...c,
              messages: [...historyMessages, placeholder],
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));

    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';
    let inputTokens = estimateTokens(
      systemInstruction + historyMessages.map((m) => m.content).join('\n'),
    );
    let outputTokens = 0;
    let accounting: UsageLogEntry['accounting'];
    let customerCostToman: number | undefined;
    let customerTaxToman: number | undefined;

    try {
      const response = await fetch('/api/article/chat', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        signal: controller.signal,
        body: JSON.stringify({
          modelId: targetChat.modelId,
          quotaMultiplier: modelCfg.quotaMultiplier,
          chatId: targetChat.id,
          chatTitle: targetChat.title,
          systemInstruction,
          messages: historyMessages.map((m) => ({
            role: m.role,
            content: m.content,
            attachments: m.attachments?.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              kind: a.kind,
              data: a.data,
              extractedText: a.extractedText,
            })),
          })),
        }),
      });

      if (response.status === 401) {
        accountGeneration.current++;
        loadGeneration.current++;
        syncedUserIdRef.current = null;
        clearAuthToken();
        setAuthUser(null);
        throw new Error('نشست شما منقضی شده است. لطفاً دوباره وارد شوید.');
      }

      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `خطا در ارتباط با سرور (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('جریان پاسخ در دسترس نیست.');
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          let evt: {
            type?: string;
            text?: string;
            error?: string;
            usage?: { inputTokens?: number; outputTokens?: number; accounting?: UsageLogEntry['accounting']; chargedToman?: number; taxToman?: number };
          };
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (evt.type === 'delta' && evt.text) {
            accumulated += evt.text;
            setState((prev) => ({
              ...prev,
              chats: prev.chats.map((c) =>
                c.id === targetChat.id
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, content: accumulated } : m,
                      ),
                    }
                  : c,
              ),
            }));
          } else if (evt.type === 'done' && evt.usage) {
            inputTokens = evt.usage.inputTokens ?? inputTokens;
            outputTokens = evt.usage.outputTokens ?? estimateTokens(accumulated);
            accounting = evt.usage.accounting;
            customerCostToman = evt.usage.chargedToman;
            customerTaxToman = evt.usage.taxToman;
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'خطای نامشخص در تولید پاسخ.');
          }
        }
      }

      if (!outputTokens && accumulated && !accounting) {
        outputTokens = estimateTokens(accumulated);
      }

      const logEntry: UsageLogEntry = {
        id: createId('ul'),
        timestamp: new Date().toISOString(),
        chatId: targetChat.id,
        chatTitle: targetChat.title,
        modelId: targetChat.modelId,
        inputTokens,
        outputTokens,
        quotaUnits: (inputTokens + outputTokens) * modelCfg.quotaMultiplier,
        accounting, customerCostToman, customerTaxToman,
      };
      setState((prev) => ({
        ...prev,
        usageLogs: [...prev.usageLogs, logEntry],
      }));
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      const message = err instanceof Error ? err.message : 'خطا در دریافت پاسخ.';
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) =>
          c.id === targetChat.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: message, error: true }
                    : m,
                ),
              }
            : c,
        ),
      }));
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      void refreshServerUsage();
    }
  };

  const handleSendMessage = (text: string, attachments: ChatAttachment[]) => {
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    if (activeChat) {
      const rawModelId = activeChat.autoModel
        ? selectModelForPrompt(text, attachments, maxAllowedPowerRank).modelId
        : activeChat.modelId;
      const resolvedModelId = getBestAllowedModelId(
        rawModelId,
        maxAllowedPowerRank,
        disabledModels,
        authUser?.role,
      );
      const nextMessages = [...activeChat.messages, userMsg];
      const updatedChat: ChatSession = {
        ...activeChat,
        modelId: resolvedModelId,
        messages: nextMessages,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === activeChat.id ? updatedChat : c)),
      }));
      void streamAssistantResponse(updatedChat, nextMessages);
    } else {
      const rawModelId = effectiveDraftConfig.autoModel
        ? selectModelForPrompt(text, attachments, maxAllowedPowerRank).modelId
        : effectiveDraftConfig.modelId;
      const resolvedModelId = getBestAllowedModelId(
        rawModelId,
        maxAllowedPowerRank,
        disabledModels,
        authUser?.role,
      );
      const derivedTitle = text
        .replace(/\n+/g, ' ')
        .trim()
        .slice(0, 52) || 'گفت‌وگوی مقاله جدید';
      const newChat: ChatSession = {
        id: createId('chat'),
        title: derivedTitle,
        ...effectiveDraftConfig,
        modelId: resolvedModelId,
        autoModel: Boolean(effectiveDraftConfig.autoModel),
        messages: [userMsg],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        chats: [newChat, ...prev.chats],
        activeChatId: newChat.id,
      }));
      void streamAssistantResponse(newChat, [userMsg]);
    }
  };

  const handleRegenerateLast = () => {
    if (!activeChat || isStreaming) return;
    const msgs = [...activeChat.messages];
    if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
      msgs.pop();
    }
    if (msgs.length === 0) return;
    void streamAssistantResponse(activeChat, msgs);
  };

  const handleEditUserMessage = (messageId: string, newContent: string) => {
    if (!activeChat || isStreaming) return;
    const idx = activeChat.messages.findIndex((m) => m.id === messageId && m.role === 'user');
    if (idx === -1) return;
    const truncated = activeChat.messages.slice(0, idx + 1).map((m, i) =>
      i === idx ? { ...m, content: newContent } : m,
    );
    const updatedChat: ChatSession = {
      ...activeChat,
      messages: truncated,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => (c.id === activeChat.id ? updatedChat : c)),
    }));
    void streamAssistantResponse(updatedChat, truncated);
  };

  const handleBranchChat = (upToMessageId: string) => {
    if (!activeChat || isStreaming) return;
    const idx = activeChat.messages.findIndex((m) => m.id === upToMessageId);
    if (idx === -1) return;
    const sliced = activeChat.messages.slice(0, idx + 1);
    const now = new Date().toISOString();
    const branched: ChatSession = {
      ...activeChat,
      id: createId('chat'),
      title: `${activeChat.title.slice(0, 40)} (انشعاب)`,
      messages: sliced.map((m) => ({ ...m, id: createId('msg') })),
      snapshots: [],
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      chats: [branched, ...prev.chats],
      activeChatId: branched.id,
    }));
  };

  const artifactMessage = activeChat?.id === artifact.chatId
    ? activeChat?.messages.find(message => message.id === artifact.messageId)
    : undefined;
  const articleDraft = artifactMessage?.articleDraft ?? { title: activeChat?.title ?? '', content: artifactMessage?.content ?? '' };
  const updateArticleDraft = (patch: Partial<typeof articleDraft>) => {
    if (!artifactMessage) return;
    setState(prev => ({
      ...prev,
      chats: prev.chats.map(chat => chat.id !== artifact.chatId ? chat : {
        ...chat,
        messages: chat.messages.map(message => message.id !== artifact.messageId ? message : {
          ...message,
          articleDraft: { ...(message.articleDraft ?? { title: chat.title, content: message.content }), ...patch },
        }),
      }),
    }));
  };

  const updateEvalSettings = (evaluationSettings: StoredAppState['evaluationSettings']) => {
    setState(prev => ({ ...prev, evaluationSettings }));
  };

  const handleSaveSnapshot = (label: string, content: string) => {
    if (!activeChat) return;
    const snapshot: ArticleSnapshot = {
      id: createId('snap'),
      label,
      content,
      wordCount: countWords(content),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === activeChat.id
          ? { ...c, snapshots: [snapshot, ...(c.snapshots || [])].slice(0, 25) }
          : c,
      ),
    }));
  };

  const handleRestoreSnapshot = (snapshot: ArticleSnapshot) => {
    updateArticleDraft({ content: snapshot.content });
  };

  const handleDeleteSnapshot = (snapshotId: string) => {
    if (!activeChat) return;
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === activeChat.id
          ? { ...c, snapshots: (c.snapshots || []).filter((s) => s.id !== snapshotId) }
          : c,
      ),
    }));
  };

  const handlePrintPdf = (title: string, content: string) => {
    setPrintPayload({
      title,
      content,
      journalName: activeJournal?.name,
    });
    setTimeout(() => {
      window.print();
    }, 120);
  };

  // CRUD handlers
  const handleSaveJournal = (journal: JournalProfile) => {
    setState((prev) => {
      const exists = prev.journals.some((j) => j.id === journal.id);
      return {
        ...prev,
        journals: exists
          ? prev.journals.map((j) => (j.id === journal.id ? journal : j))
          : [journal, ...prev.journals],
      };
    });
  };

  const handleSaveFormat = (format: ArticleFormatProfile) => {
    setState((prev) => ({ ...prev, formats: [format, ...prev.formats] }));
  };

  const handleSaveLevel = (level: AcademicLevelProfile) => {
    setState((prev) => ({ ...prev, levels: [level, ...prev.levels] }));
  };

  const handleSaveArticleType = (type: ArticleTypeProfile) => {
    setState((prev) => ({ ...prev, articleTypes: [type, ...prev.articleTypes] }));
  };

  const handleSaveSkill = (skill: SkillFile) => {
    setState((prev) => {
      const exists = prev.skills.some((s) => s.id === skill.id);
      return {
        ...prev,
        skills: exists
          ? prev.skills.map((s) => (s.id === skill.id ? skill : s))
          : [skill, ...prev.skills],
      };
    });
  };

  const handleToggleSkill = (skillId: string) => {
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId ? { ...s, enabled: !s.enabled } : s,
      ),
    }));
  };

  const handleAddLibrary = (lib: Library) => {
    setState((prev) => ({ ...prev, libraries: [lib, ...prev.libraries] }));
  };

  const handleAddCategory = (libraryId: string, catName: string) => {
    setState((prev) => ({
      ...prev,
      libraries: prev.libraries.map((lib) =>
        lib.id === libraryId
          ? {
              ...lib,
              categories: [...lib.categories, { id: createId('cat'), name: catName }],
            }
          : lib,
      ),
    }));
  };

  const handleDeleteCategory = (libraryId: string, categoryId: string) => {
    setState((prev) => ({
      ...prev,
      libraries: prev.libraries.map((lib) =>
        lib.id === libraryId
          ? {
              ...lib,
              categories: lib.categories.filter((c) => c.id !== categoryId),
            }
          : lib,
      ),
    }));
  };

  if (legalDoc) {
    return (
      <LegalPageView
        docId={legalDoc}
        onNavigateDoc={openLegalDoc}
        onBack={closeLegalDoc}
      />
    );
  }

  if (sessionChecking) {
    return (
      <div
        dir="rtl"
        className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-[#FAF9FD] text-[#5B5470] dark:bg-[#111018] dark:text-[#ABA4BE]"
      >
        <BrandAvatar size="md" />
        <p className="text-[13px] font-medium">در حال بازیابی نشست کاربری...</p>
      </div>
    );
  }

  if (adminRoute) {
    return (
      <AdminPortal
        currentUser={authUser}
        adminSetupRequired={adminSetupRequired}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({
            ...prev,
            theme: prev.theme === 'light' ? 'dark' : 'light',
          }))
        }
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
        onNavigateMainApp={navigateToMainApp}
        onPlatformUpdated={() => void refreshPlatformConfig()}
      />
    );
  }

  if (authUser && syncedUserIdRef.current !== authUser.id) {
    return <div dir="rtl" className="grid min-h-screen place-content-center gap-3 text-center">
      {saveStatus === 'loadError' ? <>
        <p>فضای کاری از سرور دریافت نشد.</p>
        <button onClick={() => void loadWorkspaceForUser(authUser.id)}>تلاش دوباره</button>
      </> : <p>در حال دریافت فضای کاری…</p>}
    </div>;
  }

  if (!authUser) {
    return (
      <LoginView
        hasUsers={hasUsers}
        adminSetupRequired={adminSetupRequired}
        allowRegistration={platformConfig?.allowRegistration ?? true}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({
            ...prev,
            theme: prev.theme === 'light' ? 'dark' : 'light',
          }))
        }
        onAuthenticated={handleAuthenticated}
        onOpenLegalDoc={openLegalDoc}
      />
    );
  }

  if (platformConfig?.maintenanceMode && authUser.role !== 'admin') {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen w-full items-center justify-center bg-[#FAF9FD] px-4 text-[#171522] dark:bg-[#111018] dark:text-[#F1EFF8]"
      >
        <div className="w-full max-w-[460px] rounded-2xl border border-[#E5E0F0] bg-white p-6 text-center shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
            <Wrench className="h-6 w-6" />
          </div>
          <h1 className="text-[18px] font-bold">پلتفرم موقتاً در حال به‌روزرسانی است</h1>
          <p className="mt-2 text-[13.5px] leading-7 text-[#5E5773] dark:text-[#ABA4BE]">
            {platformConfig.maintenanceMessage}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void refreshPlatformConfig()}
              className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
            >
              بررسی مجدد وضعیت
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="h-9.5 rounded-xl border border-[#DDD7EB] px-4 text-[12.5px] font-medium dark:border-[#322C47]"
            >
              خروج از حساب
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visibleAlerts = activeAlerts.filter((a) => !dismissedAlertIds.includes(a.id));

  return (
    <>
      {/* Main interactive app (hidden while printing PDF) */}
      <div className="no-print flex h-screen w-full overflow-hidden bg-[#FAF9FD] text-[#171522] dark:bg-[#111018] dark:text-[#F1EFF8]">
        {/* Right RTL Sidebar */}
        {!sidebarCollapsedDesktop && (
          <Sidebar
            open={sidebarOpenMobile}
            onCloseMobile={() => setSidebarOpenMobile(false)}
            onCollapseDesktop={() => setSidebarCollapsedDesktop(true)}
            view={view}
            onSelectView={(v) => navigateToView(v)}
            chats={state.chats}
            activeChatId={state.activeChatId}
            libraries={state.libraries}
            activeLibraryFilter={activeLibraryFilter}
            onSelectLibraryFilter={setActiveLibraryFilter}
            onNewChat={handleNewChat}
            onSelectChat={(id) => {
              setState((prev) => ({ ...prev, activeChatId: id }));
              setArtifact((a) => ({ ...a, open: false }));
            }}
            onRenameChat={(id, newTitle) =>
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) =>
                  c.id === id ? { ...c, title: newTitle } : c,
                ),
              }))
            }
            onDeleteChat={(id) =>
              setState((prev) => ({
                ...prev,
                chats: prev.chats.filter((c) => c.id !== id),
                activeChatId: prev.activeChatId === id ? null : prev.activeChatId,
              }))
            }
            usageLogs={state.usageLogs}
            usageSettings={state.usageSettings}
            serverUsage={serverUsage}
            theme={state.theme}
            onToggleTheme={() =>
              setState((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
            user={authUser}
            onLogout={() => void handleLogout()}
            onOpenLegalDoc={openLegalDoc}
          />
        )}

        {/* Mobile-only sidebar drawer if desktop collapsed */}
        {sidebarCollapsedDesktop && sidebarOpenMobile && (
          <Sidebar
            open={sidebarOpenMobile}
            onCloseMobile={() => setSidebarOpenMobile(false)}
            onCollapseDesktop={() => setSidebarCollapsedDesktop(false)}
            view={view}
            onSelectView={(v) => navigateToView(v)}
            chats={state.chats}
            activeChatId={state.activeChatId}
            libraries={state.libraries}
            activeLibraryFilter={activeLibraryFilter}
            onSelectLibraryFilter={setActiveLibraryFilter}
            onNewChat={handleNewChat}
            onSelectChat={(id) => setState((prev) => ({ ...prev, activeChatId: id }))}
            onRenameChat={(id, newTitle) =>
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) =>
                  c.id === id ? { ...c, title: newTitle } : c,
                ),
              }))
            }
            onDeleteChat={(id) =>
              setState((prev) => ({
                ...prev,
                chats: prev.chats.filter((c) => c.id !== id),
                activeChatId: prev.activeChatId === id ? null : prev.activeChatId,
              }))
            }
            usageLogs={state.usageLogs}
            usageSettings={state.usageSettings}
            serverUsage={serverUsage}
            theme={state.theme}
            onToggleTheme={() =>
              setState((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
            user={authUser}
            onLogout={() => void handleLogout()}
            onOpenLegalDoc={openLegalDoc}
          />
        )}

        {/* Main Content Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Minimal single-line top bar */}
          <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#ECE7F4] bg-[#FAF9FD]/90 px-3 sm:px-5 dark:border-[#231F32] dark:bg-[#111018]/90">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(true)}
                aria-label="باز کردن منو"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#554E6A] hover:bg-[#EFEBF8] lg:hidden dark:text-[#ACA5C0] dark:hover:bg-[#221E32]"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              {sidebarCollapsedDesktop && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsedDesktop(false)}
                  aria-label="نمایش نوار کناری"
                  className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#554E6A] hover:bg-[#EFEBF8] lg:flex dark:text-[#ACA5C0] dark:hover:bg-[#221E32]"
                >
                  <PanelRightOpen className="h-4 w-4" />
                </button>
              )}
              <div className="flex min-w-0 items-center gap-2">
                {sidebarCollapsedDesktop && <BrandAvatar size="xs" />}
                <span className="truncate text-[14px] font-semibold text-[#1E192D] dark:text-[#F0EDF8]">
                  {view === 'dashboard'
                    ? authUser.accountType === 'researcher'
                      ? 'میز کار پژوهشگر و استاد'
                      : 'میز کار دانشجو'
                    : view === 'subscriptions'
                      ? 'اشتراک‌ها و تعرفه‌ها'
                      : view === 'research-engines'
                        ? 'دستیار پژوهش و موتورهای تخصصی'
                        : view === 'models-list'
                          ? 'فهرست و پایداری مدل‌های هوش مصنوعی'
                          : view === 'chat'
                            ? activeChat?.title || 'گفت‌وگوی جدید'
                            : view === 'libraries'
                              ? 'کتابخانه‌ها'
                              : view === 'journals'
                                ? 'مجلات و قالب‌ها'
                                : view === 'skills'
                                  ? 'مهارت‌ها (.md)'
                                  : view === 'citations'
                                    ? 'ابزارهای تحلیل و ارزیابی'
                                    : 'مصرف روزانه'}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3 text-[12px]">
              {view === 'chat' && activeChat && (
                <button
                  type="button"
                  onClick={() => handleNewChat()}
                  className="hidden h-7 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-[#5B21B6] hover:bg-[#F2ECFD] sm:inline-flex whitespace-nowrap dark:text-[#C4B5FD] dark:hover:bg-[#251D3D]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>جدید</span>
                </button>
              )}
              <span className="text-[11.5px] font-medium text-[#7B7491] whitespace-nowrap dark:text-[#9890AE]">
                {saveStatus === 'conflict' ? 'نسخهٔ سرور تغییر کرده است.' : saveStatus === 'saved' ? 'با سرور همگام شد' : saveStatus === 'local' ? 'فقط روی دستگاه ذخیره شد' : saveStatus === 'error' ? 'ذخیره ناموفق بود' : 'در حال ذخیره…'}
                {saveStatus === 'conflict' && (
                  <button className="ms-2 underline" onClick={() => {
                    if (!window.confirm('تغییرات محلی کنار گذاشته و نسخهٔ سرور دریافت شود؟')) return;
                    clearWorkspaceDraft(authUser.id);
                    syncedUserIdRef.current = null;
                    void loadWorkspaceForUser(authUser.id);
                  }}>دریافت نسخهٔ سرور</button>
                )}
                {(saveStatus === 'local' || saveStatus === 'error') && (
                  <button className="ms-2 underline" onClick={() => setSaveAttempt(n => n + 1)}>تلاش دوباره</button>
                )}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-[12px] font-semibold text-[#6D28D9] transition-colors hover:text-[#4C1D95] whitespace-nowrap dark:text-[#C4B5FD] dark:hover:text-white"
              >
                خروج از حساب
              </button>
            </div>
          </header>

          {/* Active targeted alerts & quota warnings pushed from Admin Portal */}
          {visibleAlerts.length > 0 && (
            <div className="space-y-1.5 border-b border-[#ECE7F4] bg-[#FAF8FE] px-4 py-2 dark:border-[#231F32] dark:bg-[#151220]">
              {visibleAlerts.map((alertItem) => {
                const isCrit = alertItem.severity === 'critical';
                const isWarn = alertItem.severity === 'warning';
                return (
                  <div
                    key={alertItem.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px] ${
                      isCrit
                        ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/35 dark:text-rose-200'
                        : isWarn
                          ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200'
                          : 'border-[#DDD3F8] bg-[#F3EFFD] text-[#3B157A] dark:border-[#3A2E5E] dark:bg-[#221A3B] dark:text-[#EDE9FE]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                      {isCrit || isWarn ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : alertItem.severity === 'promo' ? (
                        <Bell className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-bold">{alertItem.title}: </span>
                        <span>{alertItem.message}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {alertItem.actionLabel && alertItem.actionUrl && (
                        <a
                          href={alertItem.actionUrl}
                          onClick={(e) => {
                            const url = alertItem.actionUrl!;
                            if (url === '/privacy' || url === '/rules' || url === '/terms') {
                              e.preventDefault();
                              openLegalDoc(url.slice(1) as LegalDocId);
                              return;
                            }
                            const internalView = resolveViewRoute(url);
                            if (internalView) {
                              e.preventDefault();
                              navigateToView(internalView);
                            }
                          }}
                          target={alertItem.actionUrl.startsWith('http') ? '_blank' : undefined}
                          rel={alertItem.actionUrl.startsWith('http') ? 'noreferrer' : undefined}
                          className="rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-semibold underline-offset-2 hover:underline dark:bg-black/25"
                        >
                          {alertItem.actionLabel}
                        </a>
                      )}
                      {alertItem.dismissible && (
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedAlertIds((prev) => [...prev, alertItem.id])
                          }
                          aria-label="بستن هشدار"
                          className="rounded p-0.5 opacity-75 hover:opacity-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Active workspace view */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <main className="min-w-0 flex-1 overflow-y-auto">
              {view === 'dashboard' && (
                <AcademicDashboard
                  user={authUser}
                  chats={state.chats}
                  libraries={state.libraries}
                  skillCount={state.skills.length}
                  activeSkillCount={state.skills.filter((s) => s.enabled).length}
                  snapshotCount={state.chats.reduce(
                    (acc, c) => acc + (c.snapshots?.length || 0),
                    0,
                  )}
                  onStartPrompt={(prompt) => {
                    const rawModelId = effectiveDraftConfig.autoModel
                      ? selectModelForPrompt(prompt, [], maxAllowedPowerRank).modelId
                      : effectiveDraftConfig.modelId;
                    const resolvedModelId = getBestAllowedModelId(
                      rawModelId,
                      maxAllowedPowerRank,
                      disabledModels,
                      authUser?.role,
                    );
                    const userMsg: ChatMessage = {
                      id: createId('msg'),
                      role: 'user',
                      content: prompt,
                      createdAt: new Date().toISOString(),
                    };
                    const now = new Date().toISOString();
                    const newChat: ChatSession = {
                      id: createId('chat'),
                      title: prompt.replace(/\n+/g, ' ').trim().slice(0, 52) || 'گفت‌وگوی جدید',
                      ...effectiveDraftConfig,
                      modelId: resolvedModelId,
                      autoModel: Boolean(effectiveDraftConfig.autoModel),
                      messages: [userMsg],
                      createdAt: now,
                      updatedAt: now,
                    };
                    setState((prev) => ({
                      ...prev,
                      chats: [newChat, ...prev.chats],
                      activeChatId: newChat.id,
                    }));
                    setArtifact({ open: false });
                    navigateToView('chat');
                    void streamAssistantResponse(newChat, [userMsg]);
                  }}
                  onSelectChat={(chatId) => {
                    setState((prev) => ({ ...prev, activeChatId: chatId }));
                    navigateToView('chat');
                  }}
                  onNavigateView={(target) => navigateToView(target)}
                  onUserUpdated={(updated) => setAuthUser(updated)}
                  onOpenLegalDoc={openLegalDoc}
                />
              )}

              {view === 'subscriptions' && (
                <SubscriptionsView
                  user={authUser}
                  platformConfig={platformConfig}
                  onUserUpdated={(updated) => {
                    setAuthUser(updated);
                    void refreshServerUsage();
                  }}
                  onNavigateView={(target) => navigateToView(target)}
                  onOpenLegalDoc={openLegalDoc}
                />
              )}

              {view === 'research-engines' && (
                <ResearchEnginesView
                  user={authUser}
                  onStartEngineChat={(engineTitle, prompt) => {
                    handleSendMessage(`[دستیار پژوهش: ${engineTitle}]\n\n${prompt}`, []);
                  }}
                  onNavigateView={(target) => navigateToView(target)}
                />
              )}

              {view === 'models-list' && (
                <ModelsListView
                  user={authUser}
                  onSelectModelForChat={(modelName) => {
                    setDraftConfig((prev) => ({
                      ...prev,
                      modelId: normalizeModelId(modelName),
                      autoModel: false,
                    }));
                    setState((prev) => ({ ...prev, activeChatId: null }));
                    navigateToView('chat');
                  }}
                  onNavigateView={(target) => navigateToView(target)}
                />
              )}

              {view === 'chat' && (
                <ChatView
                  chat={activeChat}
                  draftConfig={effectiveDraftConfig}
                  onUpdateConfig={handleUpdateConfig}
                  libraries={state.libraries}
                  journals={state.journals}
                  formats={state.formats}
                  levels={state.levels}
                  articleTypes={state.articleTypes}
                  skills={state.skills}
                  onToggleSkill={handleToggleSkill}
                  isStreaming={isStreaming}
                  onSendMessage={handleSendMessage}
                  onStopStreaming={() => abortRef.current?.abort()}
                  onRegenerateLast={handleRegenerateLast}
                  onEditUserMessage={handleEditUserMessage}
                  onBranchChat={handleBranchChat}
                  onOpenArtifact={(messageId) =>
                    setArtifact({ open: true, messageId, chatId: activeChat?.id })
                  }
                  onPrintPdf={handlePrintPdf}
                  onNavigateView={(target) => navigateToView(target)}
                  disabledModels={disabledModels}
                  subscriptionSummary={userSubscriptionSummary}
                  userRole={authUser.role}
                  onOpenSubscriptions={() => navigateToView('subscriptions')}
                />
              )}

              {view === 'libraries' && (
                <LibrariesView
                  libraries={state.libraries}
                  chats={state.chats}
                  journals={state.journals}
                  formats={state.formats}
                  levels={state.levels}
                  onAddLibrary={handleAddLibrary}
                  onUpdateLibrary={(updated) =>
                    setState((prev) => ({
                      ...prev,
                      libraries: prev.libraries.map((l) => (l.id === updated.id ? updated : l)),
                    }))
                  }
                  onDeleteLibrary={(id) =>
                    setState((prev) => ({
                      ...prev,
                      libraries: prev.libraries.filter((l) => l.id !== id),
                      chats: prev.chats.map((c) =>
                        c.libraryId === id
                          ? { ...c, libraryId: undefined, categoryId: undefined }
                          : c,
                      ),
                    }))
                  }
                  onAddCategory={handleAddCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onStartChatInLibrary={(libId, catId) => handleNewChat(libId, catId)}
                  onOpenChat={(chatId) => {
                    setState((prev) => ({ ...prev, activeChatId: chatId }));
                    navigateToView('chat');
                  }}
                />
              )}

              {view === 'journals' && (
                <JournalsView
                  journals={state.journals}
                  formats={state.formats}
                  levels={state.levels}
                  articleTypes={state.articleTypes}
                  onSaveJournal={handleSaveJournal}
                  onDeleteJournal={(id) =>
                    setState((prev) => ({
                      ...prev,
                      journals: prev.journals.filter((j) => j.id !== id),
                    }))
                  }
                  onSaveFormat={handleSaveFormat}
                  onDeleteFormat={(id) =>
                    setState((prev) => ({
                      ...prev,
                      formats: prev.formats.filter((f) => f.id !== id),
                    }))
                  }
                  onSaveLevel={handleSaveLevel}
                  onDeleteLevel={(id) =>
                    setState((prev) => ({
                      ...prev,
                      levels: prev.levels.filter((l) => l.id !== id),
                    }))
                  }
                  onSaveArticleType={handleSaveArticleType}
                  onDeleteArticleType={(id) =>
                    setState((prev) => ({
                      ...prev,
                      articleTypes: prev.articleTypes.filter((t) => t.id !== id),
                    }))
                  }
                  onUseJournalInChat={(journalId) => {
                    setDraftConfig((prev) => ({ ...prev, journalId }));
                    setState((prev) => ({ ...prev, activeChatId: null }));
                    navigateToView('chat');
                  }}
                  onUseModelInChat={(modelId) => {
                    setDraftConfig((prev) => ({ ...prev, modelId, autoModel: false }));
                    setState((prev) => ({ ...prev, activeChatId: null }));
                    navigateToView('chat');
                  }}
                  onUseAutoModelInChat={() => {
                    setDraftConfig((prev) => ({ ...prev, autoModel: true }));
                    setState((prev) => ({ ...prev, activeChatId: null }));
                    navigateToView('chat');
                  }}
                  maxAllowedPowerRank={maxAllowedPowerRank}
                  onUpgradePlan={() => navigateToView('subscriptions')}
                />
              )}

              {view === 'skills' && (
                <SkillsView
                  skills={state.skills}
                  onSaveSkill={handleSaveSkill}
                  onToggleSkill={handleToggleSkill}
                  onDeleteSkill={(id) =>
                    setState((prev) => ({
                      ...prev,
                      skills: prev.skills.filter((s) => s.id !== id),
                    }))
                  }
                />
              )}

              {view === 'citations' && (
                <AnalysisToolsView
                  evalSettings={state.evaluationSettings}
                  updateEvalSettings={updateEvalSettings}
                  mode="full"
                  activeJournal={activeJournal}
                  journals={state.journals}
                  onUsageChanged={() => void refreshServerUsage()}
                  onPullFromActiveDraft={() => {
                    if (articleDraft.content.trim()) return articleDraft.content;
                    const lastAssistant = [...(activeChat?.messages || [])]
                      .reverse()
                      .find((m) => m.role === 'assistant' && !m.error);
                    return lastAssistant?.content || '';
                  }}
                />
              )}

              {view === 'usage' && (
                <UsageView
                  usageLogs={state.usageLogs}
                  usageSettings={state.usageSettings}
                  serverUsage={serverUsage}
                  isRefreshing={usageRefreshing}
                  onRefresh={() => void refreshServerUsage()}
                  onUpdateSettings={(usageSettings: UsageSettings) =>
                    setState((prev) => ({ ...prev, usageSettings }))
                  }
                  onClearLogs={() => setState((prev) => ({ ...prev, usageLogs: [] }))}
                />
              )}
            </main>

            {view === 'chat' && (
              <ArtifactDrawer
                evalSettings={state.evaluationSettings}
                updateEvalSettings={updateEvalSettings}
                open={artifact.open && Boolean(artifactMessage)}
                title={articleDraft.title}
                content={articleDraft.content}
                onChangeTitle={(title) => updateArticleDraft({ title })}
                onChangeContent={(content) => updateArticleDraft({ content })}
                onClose={() => setArtifact((a) => ({ ...a, open: false }))}
                onPrintPdf={handlePrintPdf}
                journal={activeJournal}
                journals={state.journals}
                articleType={activeArticleType}
                snapshots={activeChat?.snapshots || []}
                onSaveSnapshot={handleSaveSnapshot}
                onRestoreSnapshot={handleRestoreSnapshot}
                onDeleteSnapshot={handleDeleteSnapshot}
                onUsageChanged={() => void refreshServerUsage()}
              />
            )}
          </div>
        </div>
      </div>

      {/* Dedicated clean RTL print portal for PDF export */}
      <div className="print-only px-2 py-4" dir="rtl">
        {printPayload && (
          <article className="article-prose mx-auto max-w-[720px]">
            {printPayload.journalName && (
              <p className="mb-3 text-[12px] font-medium text-[#5B21B6]">
                {printPayload.journalName} · {printPayload.title}
              </p>
            )}
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {printPayload.content}
            </ReactMarkdown>
          </article>
        )}
      </div>
    </>
  );
}
