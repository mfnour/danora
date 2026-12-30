import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRAND_LOCKUP,
  BRAND_NAME,
  BRAND_NAME_FA,
  BRAND_TAGLINE,
  PLATFORM_NAME,
  PLATFORM_NAME_FA,
  VIEW_PATHS,
  getDocumentTitle,
  getViewPath,
  normalizePathname,
  resolveAdminRoute,
  resolveAppRoute,
  resolveLegalRoute,
  resolveViewRoute,
} from './appRoutes';

test('brand identity constants match DANORA specification', () => {
  assert.equal(BRAND_NAME, 'DANORA');
  assert.equal(BRAND_NAME_FA, 'دانورا');
  assert.equal(BRAND_LOCKUP, 'دانورا | DANORA');
  assert.equal(PLATFORM_NAME, 'DANORA Research Studio');
  assert.equal(PLATFORM_NAME_FA, 'استودیو هوشمند پژوهش دانورا');
  assert.equal(BRAND_TAGLINE, 'جایی که دانش شکل می‌گیرد.');
});

test('normalizePathname strips query, hash, trailing slashes, and lowercases paths', () => {
  assert.equal(normalizePathname('/Library/'), '/library');
  assert.equal(normalizePathname('/EVALUATION/?tab=1#top'), '/evaluation');
  assert.equal(normalizePathname('///Models//'), '/models');
  assert.equal(normalizePathname('/'), '/');
});

test('every AppView maps to a unique dedicated URL path', () => {
  const paths = Object.values(VIEW_PATHS);
  assert.equal(new Set(paths).size, paths.length);
  for (const [view, path] of Object.entries(VIEW_PATHS)) {
    assert.ok(path.startsWith('/'), `Path for ${view} must start with /`);
    assert.equal(resolveViewRoute(path), view);
    assert.equal(getViewPath(view as keyof typeof VIEW_PATHS), path);
  }
});

test('resolveAppRoute resolves case-insensitive aliases, admin, and legal routes', () => {
  assert.deepEqual(resolveAppRoute('/Library'), { kind: 'view', view: 'libraries' });
  assert.deepEqual(resolveAppRoute('/libraries/'), { kind: 'view', view: 'libraries' });
  assert.deepEqual(resolveAppRoute('/tools'), { kind: 'view', view: 'citations' });
  assert.deepEqual(resolveAppRoute('/citations'), { kind: 'view', view: 'citations' });
  assert.deepEqual(resolveAppRoute('/models-list'), { kind: 'view', view: 'models-list' });
  assert.deepEqual(resolveAppRoute('/engines'), { kind: 'view', view: 'research-engines' });
  assert.deepEqual(resolveAppRoute('/plans'), { kind: 'view', view: 'subscriptions' });
  assert.deepEqual(resolveAppRoute('/admin'), { kind: 'admin' });
  assert.deepEqual(resolveAppRoute('/ADMIN/users'), { kind: 'admin' });
  assert.deepEqual(resolveAppRoute('/privacy'), { kind: 'legal', docId: 'privacy' });
  assert.deepEqual(resolveAppRoute('/Rules/'), { kind: 'legal', docId: 'rules' });
  assert.deepEqual(resolveAppRoute('/terms'), { kind: 'legal', docId: 'terms' });
  assert.deepEqual(resolveAppRoute('/'), { kind: 'root' });
  assert.deepEqual(resolveAppRoute('/unknown'), { kind: 'root' });
  assert.equal(resolveLegalRoute('/Library'), null);
  assert.equal(resolveAdminRoute('/library'), false);
});

test('getDocumentTitle returns appropriate DANORA title per state', () => {
  assert.equal(getDocumentTitle({ authenticated: false }), 'دانورا | DANORA — استودیو هوشمند پژوهش دانورا');
  assert.equal(getDocumentTitle({ authenticated: true, view: 'libraries' }), 'کتابخانه‌ها | دانورا | DANORA');
  assert.equal(getDocumentTitle({ adminRoute: true }), 'کنسول مدیریت | دانورا | DANORA');
  assert.equal(getDocumentTitle({ legalDoc: 'privacy' }), 'حریم خصوصی | دانورا | DANORA');
});
