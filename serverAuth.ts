import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUserSubscriptionSummary } from './src/types.ts';

export type AccountType = 'student' | 'researcher';

export interface AcademicProfile {
  nationalIdMasked?: string;
  phone?: string;
  academicLevel: string;
  university: string;
  major: string;
  specialization: string;
  educationStatus: string;
  entryYear?: string;
  academicCode?: string;
}

export interface PublicUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: 'admin' | 'user';
  accountType?: AccountType;
  profile?: AcademicProfile;
  acceptedLegalAt?: string;
  acceptedLegalVersion?: string;
  disabled: boolean;
  createdAt: string;
  isEnvAdmin?: boolean;
  subscriptionSummary?: AuthUserSubscriptionSummary;
}

type SubscriptionSummaryResolver = (user: {
  id: string;
  role: 'admin' | 'user';
  accountType?: AccountType;
}) => AuthUserSubscriptionSummary;

let subscriptionSummaryResolver: SubscriptionSummaryResolver | null = null;

export function registerSubscriptionSummaryResolver(fn: SubscriptionSummaryResolver): void {
  subscriptionSummaryResolver = fn;
}

interface StoredUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: 'admin' | 'user';
  accountType?: AccountType;
  profile?: AcademicProfile;
  nationalIdHash?: string;
  acceptedLegalAt?: string;
  acceptedLegalVersion?: string;
  disabled?: boolean;
  createdAt: string;
  salt: string;
  passwordHash: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  exp: number;
}

const SESSION_COOKIE_NAME = 'chat_article_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 25;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]{2,64}$/;
const ENV_ADMIN_ID = 'env-admin';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = process.env.ADMIN_PASSWORD?.trim() || '';
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
  return { username, password };
}

function getEnvAdminUser(username: string): PublicUser {
  return {
    id: ENV_ADMIN_ID,
    name: 'مدیر سیستم',
    username,
    email: username.includes('@') ? username : '',
    role: 'admin',
    disabled: false,
    createdAt: new Date(0).toISOString(),
    isEnvAdmin: true,
    subscriptionSummary: subscriptionSummaryResolver
      ? subscriptionSummaryResolver({ id: ENV_ADMIN_ID, role: 'admin' })
      : undefined,
  };
}

function assertConfinedFile(filePath: string): void {
  const base = path.resolve(process.cwd());
  if (!DATA_DIR.startsWith(base + path.sep) || !filePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path configuration.');
  }
}

function readJsonArray<T>(filePath: string): T[] {
  assertConfinedFile(filePath);
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  assertConfinedFile(filePath);
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const tmpFile = path.resolve(
    DATA_DIR,
    `${path.basename(filePath)}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  assertConfinedFile(tmpFile);
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function readUsers(): StoredUser[] {
  return readJsonArray<StoredUser>(USERS_FILE);
}

function writeUsers(users: StoredUser[]): void {
  writeJsonAtomic(USERS_FILE, users);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function readActiveSessions(): StoredSession[] {
  const now = Date.now();
  return readJsonArray<StoredSession>(SESSIONS_FILE).filter(
    (s) =>
      typeof s?.tokenHash === 'string' &&
      typeof s?.userId === 'string' &&
      typeof s?.exp === 'number' &&
      s.exp > now,
  );
}

function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const sessions = readActiveSessions();
  sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    exp: Date.now() + TOKEN_TTL_MS,
  });
  // Keep file bounded
  writeJsonAtomic(SESSIONS_FILE, sessions.slice(-2000));
  return rawToken;
}

function revokeSessionByToken(rawToken: string): void {
  const targetHash = hashToken(rawToken);
  const sessions = readActiveSessions().filter((s) => s.tokenHash !== targetHash);
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

function revokeAllUserSessions(userId: string): void {
  const sessions = readActiveSessions().filter((s) => s.userId !== userId);
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

export function revokeOtherUserSessions(userId: string, keepRawToken?: string): number {
  const keepHash = keepRawToken ? hashToken(keepRawToken) : null;
  const sessions = readActiveSessions();
  let removed = 0;
  const remaining = sessions.filter((s) => {
    if (s.userId !== userId) return true;
    if (keepHash && s.tokenHash === keepHash) return true;
    removed += 1;
    return false;
  });
  if (removed > 0) {
    writeJsonAtomic(SESSIONS_FILE, remaining);
  }
  return removed;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure =
    process.env.NODE_ENV === 'production' &&
    (req.secure || req.headers['x-forwarded-proto'] === 'https');
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`,
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      const val = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function extractRequestToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && typeof header === 'string') {
    const [scheme, token] = header.trim().split(/\s+/);
    if (scheme && scheme.toLowerCase() === 'bearer' && token) return token;
  }
  return parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
}

function toPublicUser(user: StoredUser): PublicUser {
  const role = user.role === 'admin' ? 'admin' : 'user';
  const accountType =
    user.accountType === 'researcher' || user.accountType === 'student'
      ? user.accountType
      : role === 'admin'
        ? undefined
        : 'student';
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role,
    accountType,
    profile: user.profile,
    acceptedLegalAt: user.acceptedLegalAt,
    acceptedLegalVersion: user.acceptedLegalVersion,
    disabled: Boolean(user.disabled),
    createdAt: user.createdAt,
    subscriptionSummary: subscriptionSummaryResolver
      ? subscriptionSummaryResolver({ id: user.id, role, accountType })
      : undefined,
  };
}

export function listAllPublicUsers(): PublicUser[] {
  const list: PublicUser[] = [];
  const envAdmin = getEnvAdminCredentials();
  if (envAdmin) {
    list.push(getEnvAdminUser(envAdmin.username));
  }
  for (const u of readUsers()) {
    list.push(toPublicUser(u));
  }
  return list;
}

export function getUserOperationalStatsMap(
  userIds: string[],
): Record<string, { workspaceChatsCount: number; workspaceLibrariesCount: number; activeSessionsCount: number }> {
  const sessions = readActiveSessions();
  const sessionCounts = new Map<string, number>();
  for (const s of sessions) {
    sessionCounts.set(s.userId, (sessionCounts.get(s.userId) || 0) + 1);
  }

  const out: Record<
    string,
    { workspaceChatsCount: number; workspaceLibrariesCount: number; activeSessionsCount: number }
  > = {};

  for (const userId of userIds) {
    let workspaceChatsCount = 0;
    let workspaceLibrariesCount = 0;
    try {
      const wsHash = crypto.createHash('sha256').update(userId, 'utf8').digest('hex').slice(0, 32);
      const wsPath = path.resolve(DATA_DIR, 'workspaces', `${wsHash}.json`);
      assertConfinedFile(wsPath);
      if (fs.existsSync(wsPath)) {
        const parsed = JSON.parse(fs.readFileSync(wsPath, 'utf8')) as {
          chats?: unknown[];
          libraries?: unknown[];
        };
        workspaceChatsCount = Array.isArray(parsed.chats) ? parsed.chats.length : 0;
        workspaceLibrariesCount = Array.isArray(parsed.libraries) ? parsed.libraries.length : 0;
      }
    } catch {
      workspaceChatsCount = 0;
      workspaceLibrariesCount = 0;
    }

    out[userId] = {
      workspaceChatsCount,
      workspaceLibrariesCount,
      activeSessionsCount: sessionCounts.get(userId) || 0,
    };
  }
  return out;
}

export function updateUserAdminFlags(
  userId: string,
  patch: {
    role?: 'admin' | 'user';
    disabled?: boolean;
    accountType?: AccountType;
    name?: string;
    profile?: Partial<AcademicProfile>;
  },
): { ok: true; user: PublicUser } | { ok: false; status: number; error: string } {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: 'حساب مدیر اصلی سرور از این بخش قابل تغییر نیست.' };
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return { ok: false, status: 404, error: 'کاربر مورد نظر یافت نشد.' };
  }
  const current = users[idx];
  const nextProfile: AcademicProfile | undefined = patch.profile
    ? {
        nationalIdMasked: current.profile?.nationalIdMasked,
        phone: typeof patch.profile.phone === 'string' ? patch.profile.phone.slice(0, 20) : current.profile?.phone,
        academicLevel:
          typeof patch.profile.academicLevel === 'string'
            ? patch.profile.academicLevel.trim().slice(0, 80)
            : current.profile?.academicLevel || '',
        university:
          typeof patch.profile.university === 'string'
            ? patch.profile.university.trim().slice(0, 120)
            : current.profile?.university || '',
        major:
          typeof patch.profile.major === 'string'
            ? patch.profile.major.trim().slice(0, 100)
            : current.profile?.major || '',
        specialization:
          typeof patch.profile.specialization === 'string'
            ? patch.profile.specialization.trim().slice(0, 120)
            : current.profile?.specialization || '',
        educationStatus:
          typeof patch.profile.educationStatus === 'string'
            ? patch.profile.educationStatus.trim().slice(0, 80)
            : current.profile?.educationStatus || '',
        entryYear:
          typeof patch.profile.entryYear === 'string'
            ? patch.profile.entryYear.trim().slice(0, 10)
            : current.profile?.entryYear,
        academicCode:
          typeof patch.profile.academicCode === 'string'
            ? patch.profile.academicCode.trim().slice(0, 40)
            : current.profile?.academicCode,
      }
    : current.profile;

  const next: StoredUser = {
    ...current,
    ...(patch.role === 'admin' || patch.role === 'user' ? { role: patch.role } : {}),
    ...(typeof patch.disabled === 'boolean' ? { disabled: patch.disabled } : {}),
    ...(patch.accountType === 'student' || patch.accountType === 'researcher'
      ? { accountType: patch.accountType }
      : {}),
    ...(typeof patch.name === 'string' && patch.name.trim().length >= 2 && patch.name.trim().length <= 80
      ? { name: patch.name.trim() }
      : {}),
    ...(nextProfile ? { profile: nextProfile } : {}),
  };
  users[idx] = next;
  writeUsers(users);
  if (next.disabled) {
    revokeAllUserSessions(userId);
  }
  return { ok: true, user: toPublicUser(next) };
}

export function revokeUserSessionsByAdmin(userId: string): { ok: true } | { ok: false; status: number; error: string } {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: 'نشست مدیر اصلی سرور از این بخش لغو نمی‌شود.' };
  }
  const exists = readUsers().some((u) => u.id === userId);
  if (!exists) {
    return { ok: false, status: 404, error: 'کاربر مورد نظر یافت نشد.' };
  }
  revokeAllUserSessions(userId);
  return { ok: true };
}

export function deleteUserAccountByAdmin(
  userId: string,
  requesterId: string,
): { ok: true } | { ok: false; status: number; error: string } {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: 'حساب مدیر اصلی سرور قابل حذف نیست.' };
  }
  if (userId === requesterId) {
    return { ok: false, status: 400, error: 'نمی‌توانید حساب مدیر فعلی خود را حذف کنید.' };
  }
  const users = readUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, status: 404, error: 'کاربر مورد نظر یافت نشد.' };
  }
  if (target.role === 'admin') {
    const otherAdmins = users.filter((u) => u.id !== userId && u.role === 'admin');
    if (otherAdmins.length === 0 && !getEnvAdminCredentials()) {
      return { ok: false, status: 400, error: 'امکان حذف تنها مدیر سیستم وجود ندارد.' };
    }
  }
  writeUsers(users.filter((u) => u.id !== userId));
  revokeAllUserSessions(userId);
  const wsHash = crypto.createHash('sha256').update(userId, 'utf8').digest('hex').slice(0, 32);
  const wsPath = path.resolve(DATA_DIR, 'workspaces', `${wsHash}.json`);
  try {
    assertConfinedFile(wsPath);
    if (fs.existsSync(wsPath)) fs.unlinkSync(wsPath);
  } catch {
    // Ignore missing workspace file
  }
  return { ok: true };
}

export async function createUserByAdmin(input: {
  name: string;
  identifier: string;
  password: string;
  role?: 'admin' | 'user';
  accountType?: AccountType;
  profile?: Partial<AcademicProfile>;
}): Promise<{ ok: true; user: PublicUser } | { ok: false; status: number; error: string }> {
  const cleanName = String(input.name || '').trim();
  const cleanId = String(input.identifier || '').trim().toLowerCase();
  const rawPassword = String(input.password || '');

  if (cleanName.length < 2 || cleanName.length > 80) {
    return { ok: false, status: 400, error: 'نام کاربر باید بین ۲ تا ۸۰ نویسه باشد.' };
  }
  if (!isValidIdentifier(cleanId)) {
    return { ok: false, status: 400, error: 'نام کاربری یا ایمیل معتبر نیست.' };
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    return { ok: false, status: 400, error: 'رمز عبور باید بین ۸ تا ۱۲۸ نویسه باشد.' };
  }

  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(cleanId, envAdmin.username)) {
    return { ok: false, status: 409, error: 'این شناسه متعلق به مدیر سرور است.' };
  }

  const users = readUsers();
  if (users.some((u) => matchesUserIdentifier(u, cleanId))) {
    return { ok: false, status: 409, error: 'کاربری با این نام کاربری یا ایمیل وجود دارد.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = await hashPassword(rawPassword, salt);
  const isEmail = EMAIL_RE.test(cleanId);
  const nowIso = new Date().toISOString();
  const newUser: StoredUser = {
    id: `usr_${crypto.randomBytes(10).toString('hex')}`,
    name: cleanName,
    username: isEmail ? undefined : cleanId,
    email: isEmail ? cleanId : '',
    role: input.role === 'admin' ? 'admin' : 'user',
    accountType: input.accountType === 'researcher' ? 'researcher' : 'student',
    profile: {
      academicLevel: String(input.profile?.academicLevel || '').trim().slice(0, 80) || 'کارشناسی ارشد',
      university: String(input.profile?.university || '').trim().slice(0, 120) || 'ثبت توسط مدیر',
      major: String(input.profile?.major || '').trim().slice(0, 100) || 'عمومی',
      specialization: String(input.profile?.specialization || '').trim().slice(0, 120) || 'پژوهش عمومی',
      educationStatus: String(input.profile?.educationStatus || '').trim().slice(0, 80) || 'در حال تحصیل',
      entryYear: String(input.profile?.entryYear || '').trim().slice(0, 10) || undefined,
      academicCode: String(input.profile?.academicCode || '').trim().slice(0, 40) || undefined,
      phone: String(input.profile?.phone || '').trim().slice(0, 20) || undefined,
    },
    acceptedLegalAt: nowIso,
    acceptedLegalVersion: LEGAL_VERSION,
    disabled: false,
    createdAt: nowIso,
    salt,
    passwordHash,
  };
  writeUsers([...users, newUser]);
  return { ok: true, user: toPublicUser(newUser) };
}

function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derived) => {
      if (err) reject(err);
      else resolve(derived.toString('hex'));
    });
  });
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function isValidIdentifier(value: string): boolean {
  return (EMAIL_RE.test(value) && value.length <= 254) || USERNAME_RE.test(value);
}

function matchesUserIdentifier(user: StoredUser, normalizedId: string): boolean {
  return (
    (typeof user.email === 'string' &&
      user.email !== '' &&
      user.email.toLowerCase() === normalizedId) ||
    (typeof user.username === 'string' &&
      user.username !== '' &&
      user.username.toLowerCase() === normalizedId)
  );
}

const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const captchaStore = new Map<string, { answerHash: string; exp: number }>();

function cleanupExpiredCaptchas(): void {
  const now = Date.now();
  for (const [key, val] of captchaStore.entries()) {
    if (val.exp <= now) captchaStore.delete(key);
  }
  if (captchaStore.size > 1500) {
    const oldest = Array.from(captchaStore.keys()).slice(0, 500);
    for (const k of oldest) captchaStore.delete(k);
  }
}

function buildCaptchaSvg(code: string): string {
  const width = 186;
  const height = 52;
  const noiseLines = Array.from({ length: 5 }, (_, i) => {
    const x1 = crypto.randomInt(0, width);
    const y1 = crypto.randomInt(0, height);
    const x2 = crypto.randomInt(0, width);
    const y2 = crypto.randomInt(0, height);
    const opacity = i % 2 === 0 ? '0.28' : '0.18';
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7C3AED" stroke-width="1.3" stroke-opacity="${opacity}" />`;
  }).join('');
  const dots = Array.from({ length: 18 }, () => {
    const cx = crypto.randomInt(4, width - 4);
    const cy = crypto.randomInt(4, height - 4);
    return `<circle cx="${cx}" cy="${cy}" r="1.1" fill="#6D28D9" fill-opacity="0.22" />`;
  }).join('');
  const letters = code
    .split('')
    .map((ch, idx) => {
      const x = 18 + idx * 27 + crypto.randomInt(-3, 4);
      const y = 34 + crypto.randomInt(-4, 5);
      const rot = crypto.randomInt(-18, 19);
      const colors = ['#4C1D95', '#5B21B6', '#312E81', '#6D28D9', '#1E1B4B'];
      const fill = colors[crypto.randomInt(0, colors.length)];
      return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" fill="${fill}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="23" font-weight="700" letter-spacing="1">${ch}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="کد امنیتی کپچا"><rect width="${width}" height="${height}" rx="10" fill="#F4F0FC"/>${dots}${noiseLines}${letters}</svg>`;
}

export function handleGetCaptcha(_req: Request, res: Response): void {
  cleanupExpiredCaptchas();
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CAPTCHA_ALPHABET[crypto.randomInt(0, CAPTCHA_ALPHABET.length)];
  }
  const captchaId = `cap_${crypto.randomBytes(12).toString('hex')}`;
  captchaStore.set(captchaId, {
    answerHash: hashToken(code.toLowerCase()),
    exp: Date.now() + CAPTCHA_TTL_MS,
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    captchaId,
    svg: buildCaptchaSvg(code),
    expiresInMs: CAPTCHA_TTL_MS,
  });
}

function consumeAndVerifyCaptcha(captchaId: string, answer: string): boolean {
  cleanupExpiredCaptchas();
  if (!captchaId || !answer) return false;
  const entry = captchaStore.get(captchaId);
  captchaStore.delete(captchaId); // Single-use strictly
  if (!entry || entry.exp <= Date.now()) return false;
  const submittedHash = hashToken(answer.trim().toLowerCase());
  return safeEqualHex(submittedHash, entry.answerHash);
}

function toEnglishDigitsServer(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function isValidIranianNationalIdServer(code: string): boolean {
  const clean = toEnglishDigitsServer(code).replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(clean)) return false;
  if (/^(\d)\1{9}$/.test(clean)) return false;
  const check = Number(clean[9]);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(clean[i]) * (10 - i);
  const rem = sum % 11;
  return (rem < 2 && check === rem) || (rem >= 2 && check === 11 - rem);
}

function maskNationalId(raw: string): string {
  const clean = toEnglishDigitsServer(raw).trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

const LEGAL_VERSION = '1.0';
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) {
    res.status(429).json({
      error: 'تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً چند دقیقه دیگر دوباره امتحان کنید.',
    });
    return false;
  }
  entry.count += 1;
  return true;
}

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
  authRawToken?: string;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = extractRequestToken(req);
  if (!token) {
    res.status(401).json({ error: 'برای دسترسی به این بخش ابتدا وارد حساب کاربری شوید.' });
    return;
  }
  const targetHash = hashToken(token);
  const session = readActiveSessions().find((s) => s.tokenHash === targetHash);
  if (!session) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'نشست شما منقضی شده است. لطفاً دوباره وارد شوید.' });
    return;
  }

  if (session.userId === ENV_ADMIN_ID) {
    const envAdmin = getEnvAdminCredentials();
    if (!envAdmin) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'نشست مدیر دیگر معتبر نیست. لطفاً دوباره وارد شوید.' });
      return;
    }
    req.authUser = getEnvAdminUser(envAdmin.username);
    req.authRawToken = token;
    next();
    return;
  }

  const user = readUsers().find((u) => u.id === session.userId);
  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'حساب کاربری معتبر یافت نشد. لطفاً دوباره وارد شوید.' });
    return;
  }
  if (user.disabled) {
    clearSessionCookie(res);
    res.status(403).json({ error: 'حساب کاربری شما توسط مدیر غیرفعال شده است.' });
    return;
  }
  req.authUser = toPublicUser(user);
  req.authRawToken = token;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'دسترسی به این بخش فقط برای مدیر مجاز است.' });
    return;
  }
  next();
}

export function handleAuthStatus(req: Request, res: Response): void {
  const users = readUsers();
  const envAdmin = getEnvAdminCredentials();
  const hasClaimedAdmin = users.some((u) => u.role === 'admin');
  const token = extractRequestToken(req);
  let authenticated = false;
  if (token) {
    const targetHash = hashToken(token);
    const session = readActiveSessions().find((s) => s.tokenHash === targetHash);
    if (session) {
      if (session.userId === ENV_ADMIN_ID) {
        authenticated = Boolean(envAdmin);
      } else {
        const u = users.find((user) => user.id === session.userId);
        authenticated = Boolean(u && !u.disabled);
      }
    }
  }
  res.json({
    hasUsers: users.length > 0 || Boolean(envAdmin),
    hasAdmin: Boolean(envAdmin) || hasClaimedAdmin,
    adminSetupRequired: !envAdmin && !hasClaimedAdmin,
    authenticated,
  });
}

export async function handleAdminSetup(req: Request, res: Response): Promise<void> {
  if (!checkRateLimit(req, res)) return;

  if (getEnvAdminCredentials()) {
    res.status(409).json({
      error: 'حساب مدیر از طریق متغیرهای امنیتی سرور تنظیم شده است. لطفاً از بخش ورود استفاده کنید.',
    });
    return;
  }

  const users = readUsers();
  if (users.some((u) => u.role === 'admin')) {
    res.status(409).json({ error: 'حساب مدیر قبلاً ایجاد شده است. لطفاً وارد شوید.' });
    return;
  }

  const rawId =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier.trim().toLowerCase()
      : typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase()
        : '';
  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidIdentifier(rawId)) {
    res.status(400).json({
      error: 'نام کاربری مدیر باید حداقل ۲ نویسه (حروف انگلیسی، عدد یا ایمیل معتبر) باشد.',
    });
    return;
  }
  if (rawPassword.length < 4 || rawPassword.length > 128) {
    res.status(400).json({ error: 'رمز عبور مدیر باید بین ۴ تا ۱۲۸ نویسه باشد.' });
    return;
  }
  if (users.some((u) => matchesUserIdentifier(u, rawId))) {
    res.status(409).json({ error: 'این نام کاربری یا ایمیل قبلاً ثبت شده است.' });
    return;
  }

  try {
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPassword(rawPassword, salt);
    const isEmail = EMAIL_RE.test(rawId);
    const newAdmin: StoredUser = {
      id: `usr_${crypto.randomBytes(10).toString('hex')}`,
      name: rawName.length >= 2 && rawName.length <= 80 ? rawName : 'مدیر سیستم',
      username: isEmail ? undefined : rawId,
      email: isEmail ? rawId : '',
      role: 'admin',
      disabled: false,
      createdAt: new Date().toISOString(),
      salt,
      passwordHash,
    };
    writeUsers([...users, newAdmin]);
    const token = createSession(newAdmin.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: toPublicUser(newAdmin) });
  } catch {
    res.status(500).json({ error: 'خطا در ایجاد حساب مدیر.' });
  }
}

export async function handleRegister(req: Request, res: Response): Promise<void> {
  if (!checkRateLimit(req, res)) return;

  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const rawId =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier.trim().toLowerCase()
      : typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const accountType: AccountType = req.body?.accountType === 'researcher' ? 'researcher' : 'student';
  const rawProfile = req.body?.profile && typeof req.body.profile === 'object' ? req.body.profile : {};

  const nationalId = toEnglishDigitsServer(String(rawProfile.nationalId || '')).trim();
  const phone = toEnglishDigitsServer(String(rawProfile.phone || '')).replace(/[\s-]/g, '');
  const academicLevel = String(rawProfile.academicLevel || '').trim().slice(0, 80);
  const university = String(rawProfile.university || '').trim().slice(0, 120);
  const major = String(rawProfile.major || '').trim().slice(0, 100);
  const specialization = String(rawProfile.specialization || '').trim().slice(0, 120);
  const educationStatus = String(rawProfile.educationStatus || '').trim().slice(0, 80);
  const entryYear = toEnglishDigitsServer(String(rawProfile.entryYear || '')).trim().slice(0, 10);
  const academicCode = String(rawProfile.academicCode || '').trim().slice(0, 40);

  const notRobot = req.body?.notRobot === true;
  const acceptedLegal = req.body?.acceptedLegal === true;
  const captchaId = typeof req.body?.captchaId === 'string' ? req.body.captchaId.trim() : '';
  const captchaAnswer = typeof req.body?.captchaAnswer === 'string' ? req.body.captchaAnswer.trim() : '';

  if (rawName.length < 2 || rawName.length > 80) {
    res.status(400).json({ error: 'نام باید بین ۲ تا ۸۰ نویسه باشد.' });
    return;
  }
  if (!nationalId) {
    res.status(400).json({ error: 'وارد کردن کد ملی یا شناسه هویتی الزامی است.' });
    return;
  }
  if (/^\d{10}$/.test(nationalId)) {
    if (!isValidIranianNationalIdServer(nationalId)) {
      res.status(400).json({ error: 'کد ملی واردشده نامعتبر است.' });
      return;
    }
  } else if (!/^[A-Za-z0-9-]{6,20}$/.test(nationalId)) {
    res.status(400).json({ error: 'کد ملی یا شناسه هویتی معتبر نیست.' });
    return;
  }
  if (!/^(?:\+?\d{10,15}|09\d{9})$/.test(phone)) {
    res.status(400).json({ error: 'شماره تماس همراه معتبر وارد کنید.' });
    return;
  }
  if (!academicLevel || !university || !major || !specialization || !educationStatus) {
    res.status(400).json({ error: 'تکمیل کامل اطلاعات علمی، دانشگاه، رشته، گرایش و وضعیت تحصیلی الزامی است.' });
    return;
  }
  if (!/^(?:13[5-9]\d|14[0-1]\d|19[7-9]\d|20[0-3]\d)$/.test(entryYear)) {
    res.status(400).json({ error: 'سال ورود یا فارغ‌التحصیلی معتبر نیست.' });
    return;
  }
  if (!isValidIdentifier(rawId)) {
    res.status(400).json({ error: 'نام کاربری یا ایمیل واردشده معتبر نیست.' });
    return;
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({ error: 'رمز عبور باید بین ۸ تا ۱۲۸ نویسه باشد.' });
    return;
  }
  if (!notRobot) {
    res.status(400).json({ error: 'تأیید گزینه «من ربات نیستم» الزامی است.' });
    return;
  }
  if (!consumeAndVerifyCaptcha(captchaId, captchaAnswer)) {
    res.status(400).json({ error: 'کد امنیتی (کپچا) نادرست یا منقضی شده است. لطفاً دوباره امتحان کنید.' });
    return;
  }
  if (!acceptedLegal) {
    res.status(400).json({ error: 'پذیرش حریم خصوصی، قوانین و ضوابط و شرایط استفاده الزامی است.' });
    return;
  }

  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(rawId, envAdmin.username)) {
    res.status(409).json({ error: 'این نام کاربری متعلق به حساب مدیر است.' });
    return;
  }

  const users = readUsers();
  if (users.some((u) => matchesUserIdentifier(u, rawId))) {
    res.status(409).json({ error: 'حسابی با این نام کاربری یا ایمیل قبلاً ثبت شده است.' });
    return;
  }

  try {
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPassword(rawPassword, salt);
    const isEmail = EMAIL_RE.test(rawId);
    const nowIso = new Date().toISOString();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(10).toString('hex')}`,
      name: rawName,
      username: isEmail ? undefined : rawId,
      email: isEmail ? rawId : '',
      role: 'user',
      accountType,
      profile: {
        nationalIdMasked: maskNationalId(nationalId),
        phone,
        academicLevel,
        university,
        major,
        specialization,
        educationStatus,
        entryYear,
        academicCode: academicCode || undefined,
      },
      nationalIdHash: hashToken(nationalId.toLowerCase()),
      acceptedLegalAt: nowIso,
      acceptedLegalVersion: LEGAL_VERSION,
      disabled: false,
      createdAt: nowIso,
      salt,
      passwordHash,
    };
    writeUsers([...users, newUser]);
    const token = createSession(newUser.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: toPublicUser(newUser) });
  } catch {
    res.status(500).json({ error: 'خطا در ایجاد حساب کاربری.' });
  }
}

export function handleUpdateProfile(req: AuthenticatedRequest, res: Response): void {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
    return;
  }
  if (user.id === ENV_ADMIN_ID) {
    res.status(400).json({ error: 'پروفایل مدیر اصلی سرور از این بخش قابل ویرایش نیست.' });
    return;
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  if (idx === -1) {
    res.status(404).json({ error: 'کاربر یافت نشد.' });
    return;
  }
  const body = req.body || {};
  const current = users[idx];
  const nextProfile: AcademicProfile = {
    nationalIdMasked: current.profile?.nationalIdMasked,
    phone: typeof body.phone === 'string' ? toEnglishDigitsServer(body.phone).replace(/[\s-]/g, '').slice(0, 20) : current.profile?.phone,
    academicLevel: typeof body.academicLevel === 'string' && body.academicLevel.trim() ? body.academicLevel.trim().slice(0, 80) : (current.profile?.academicLevel || ''),
    university: typeof body.university === 'string' && body.university.trim() ? body.university.trim().slice(0, 120) : (current.profile?.university || ''),
    major: typeof body.major === 'string' && body.major.trim() ? body.major.trim().slice(0, 100) : (current.profile?.major || ''),
    specialization: typeof body.specialization === 'string' && body.specialization.trim() ? body.specialization.trim().slice(0, 120) : (current.profile?.specialization || ''),
    educationStatus: typeof body.educationStatus === 'string' && body.educationStatus.trim() ? body.educationStatus.trim().slice(0, 80) : (current.profile?.educationStatus || ''),
    entryYear: typeof body.entryYear === 'string' ? toEnglishDigitsServer(body.entryYear).trim().slice(0, 10) : current.profile?.entryYear,
    academicCode: typeof body.academicCode === 'string' ? body.academicCode.trim().slice(0, 40) : current.profile?.academicCode,
  };
  const nextAccountType: AccountType =
    body.accountType === 'researcher' || body.accountType === 'student'
      ? body.accountType
      : (current.accountType || 'student');
  const nextName =
    typeof body.name === 'string' && body.name.trim().length >= 2 && body.name.trim().length <= 80
      ? body.name.trim()
      : current.name;

  users[idx] = {
    ...current,
    name: nextName,
    accountType: nextAccountType,
    profile: nextProfile,
  };
  writeUsers(users);
  res.json({ user: toPublicUser(users[idx]) });
}

export async function handleLogin(req: Request, res: Response): Promise<void> {
  if (!checkRateLimit(req, res)) return;

  const rawId =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier.trim().toLowerCase()
      : typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidIdentifier(rawId) || !rawPassword || rawPassword.length > 128) {
    res.status(400).json({ error: 'لطفاً نام کاربری یا ایمیل و رمز عبور خود را وارد کنید.' });
    return;
  }

  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(rawId, envAdmin.username)) {
    if (!safeEqualString(rawPassword, envAdmin.password)) {
      res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
      return;
    }
    const token = createSession(ENV_ADMIN_ID);
    setSessionCookie(req, res, token);
    res.json({ token, user: getEnvAdminUser(envAdmin.username) });
    return;
  }

  const users = readUsers();
  const matched = users.find((u) => matchesUserIdentifier(u, rawId));
  if (!matched) {
    await hashPassword(rawPassword, '00000000000000000000000000000000');
    res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
    return;
  }

  if (matched.disabled) {
    res.status(403).json({ error: 'حساب کاربری شما توسط مدیر غیرفعال شده است.' });
    return;
  }

  try {
    const computed = await hashPassword(rawPassword, matched.salt);
    if (!safeEqualHex(computed, matched.passwordHash)) {
      res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
      return;
    }
    const token = createSession(matched.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: toPublicUser(matched) });
  } catch {
    res.status(500).json({ error: 'خطا در بررسی اطلاعات ورود.' });
  }
}

export function handleGetMe(req: AuthenticatedRequest, res: Response): void {
  res.json({ user: req.authUser });
}

export function handleLogout(req: AuthenticatedRequest, res: Response): void {
  if (req.authRawToken) {
    revokeSessionByToken(req.authRawToken);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
}
