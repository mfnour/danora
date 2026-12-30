import type { AppView } from '../types';
import type { LegalDocId } from '../components/LegalPageView';

export const BRAND_NAME = 'DANORA';
export const BRAND_NAME_FA = 'دانورا';
export const BRAND_LOCKUP = 'دانورا | DANORA';
export const PLATFORM_NAME = 'DANORA Research Studio';
export const PLATFORM_NAME_FA = 'استودیو هوشمند پژوهش دانورا';
export const BRAND_TAGLINE = 'جایی که دانش شکل می‌گیرد.';

export const VIEW_PATHS: Record<AppView, string> = {
  dashboard: '/dashboard',
  chat: '/chat',
  libraries: '/library',
  journals: '/journals',
  skills: '/skills',
  citations: '/evaluation',
  usage: '/usage',
  subscriptions: '/subscriptions',
  'research-engines': '/research-engines',
  'models-list': '/models',
};

export const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'داشبورد',
  chat: 'استودیو نگارش',
  libraries: 'کتابخانه‌ها',
  journals: 'مجلات و قالب‌ها',
  skills: 'مهارت‌ها',
  citations: 'ابزارهای ارزیابی',
  usage: 'مصرف روزانه',
  subscriptions: 'اشتراک‌ها و پلن‌ها',
  'research-engines': 'دستیار پژوهش',
  'models-list': 'فهرست مدل‌ها',
};

const VIEW_ALIASES: Record<string, AppView> = {
  '/dashboard': 'dashboard',
  '/home': 'dashboard',
  '/account': 'dashboard',
  '/chat': 'chat',
  '/studio': 'chat',
  '/workspace': 'chat',
  '/library': 'libraries',
  '/libraries': 'libraries',
  '/journals': 'journals',
  '/templates': 'journals',
  '/skills': 'skills',
  '/prompts': 'skills',
  '/evaluation': 'citations',
  '/tools': 'citations',
  '/citations': 'citations',
  '/usage': 'usage',
  '/quota': 'usage',
  '/subscriptions': 'subscriptions',
  '/plans': 'subscriptions',
  '/pricing': 'subscriptions',
  '/research-engines': 'research-engines',
  '/engines': 'research-engines',
  '/models': 'models-list',
  '/models-list': 'models-list',
};

export const LEGAL_DOC_TITLES: Record<LegalDocId, string> = {
  privacy: 'حریم خصوصی',
  rules: 'قوانین و ضوابط',
  terms: 'شرایط استفاده',
};

export type ResolvedRoute =
  | { kind: 'legal'; docId: LegalDocId }
  | { kind: 'admin' }
  | { kind: 'view'; view: AppView }
  | { kind: 'root' };

export function normalizePathname(pathname: string): string {
  const trimmed = (pathname || '/').trim();
  const withoutQuery = trimmed.split('?')[0].split('#')[0] || '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1).toLowerCase();
  }
  return (collapsed || '/').toLowerCase();
}

export function getViewPath(view: AppView): string {
  return VIEW_PATHS[view];
}

export function resolveLegalRoute(pathname: string): LegalDocId | null {
  const clean = normalizePathname(pathname);
  if (clean === '/privacy') return 'privacy';
  if (clean === '/rules') return 'rules';
  if (clean === '/terms') return 'terms';
  return null;
}

export function resolveAdminRoute(pathname: string): boolean {
  const clean = normalizePathname(pathname);
  return clean === '/admin' || clean.startsWith('/admin/');
}

export function resolveViewRoute(pathname: string): AppView | null {
  const clean = normalizePathname(pathname);
  return VIEW_ALIASES[clean] ?? null;
}

export function resolveAppRoute(pathname: string): ResolvedRoute {
  const legal = resolveLegalRoute(pathname);
  if (legal) return { kind: 'legal', docId: legal };
  if (resolveAdminRoute(pathname)) return { kind: 'admin' };
  const view = resolveViewRoute(pathname);
  if (view) return { kind: 'view', view };
  return { kind: 'root' };
}

export function getDocumentTitle(options: {
  legalDoc?: LegalDocId | null;
  adminRoute?: boolean;
  authenticated?: boolean;
  view?: AppView;
}): string {
  if (options.legalDoc) {
    return `${LEGAL_DOC_TITLES[options.legalDoc]} | ${BRAND_LOCKUP}`;
  }
  if (options.adminRoute) {
    return `کنسول مدیریت | ${BRAND_LOCKUP}`;
  }
  if (!options.authenticated) {
    return `${BRAND_LOCKUP} — ${PLATFORM_NAME_FA}`;
  }
  const viewTitle = options.view ? VIEW_TITLES[options.view] : 'استودیو نگارش';
  return `${viewTitle} | ${BRAND_LOCKUP}`;
}
