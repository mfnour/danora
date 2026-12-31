import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import type { AuthenticatedRequest } from './serverAuth.ts';

const WORKSPACE_DIR = path.resolve(process.cwd(), '.data', 'workspaces');
const MAX_WORKSPACE_BYTES = 12 * 1024 * 1024;

function getWorkspacePath(userId: string): string {
  const safeHash = crypto.createHash('sha256').update(userId, 'utf8').digest('hex').slice(0, 32);
  const target = path.resolve(WORKSPACE_DIR, `${safeHash}.json`);
  const base = path.resolve(process.cwd(), '.data');
  if (!WORKSPACE_DIR.startsWith(base + path.sep) || !target.startsWith(WORKSPACE_DIR + path.sep)) {
    throw new Error('Invalid workspace path.');
  }
  return target;
}

interface WorkspaceRecord {
  state: Record<string, unknown> | null;
  updatedAt: string | null;
}

export function readWorkspace(userId: string): WorkspaceRecord {
  const filePath = getWorkspacePath(userId);
  if (!fs.existsSync(filePath)) return { state: null, updatedAt: null };
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid workspace record');
  }
  // Older installations can contain an unwrapped workspace.
  if (!('state' in parsed) && Array.isArray(parsed.chats)) return { state: parsed, updatedAt: null };
  if (!parsed.state || typeof parsed.state !== 'object' || Array.isArray(parsed.state)) {
    throw new Error('Invalid workspace state');
  }
  return { state: parsed.state, updatedAt: parsed.updatedAt ?? null };
}

export function handleGetWorkspace(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser?.id;
  if (!userId) {
    res.status(401).json({ error: 'لطفاً وارد حساب کاربری شوید.' });
    return;
  }
  try {
    res.json(readWorkspace(userId));
  } catch {
    res.status(500).json({ error: 'خطا در بازیابی فضای کاری از سرور.' });
  }
}

export function handlePutWorkspace(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser?.id;
  if (!userId) {
    res.status(401).json({ error: 'لطفاً وارد حساب کاربری شوید.' });
    return;
  }
  const incoming = req.body?.state;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    res.status(400).json({ error: 'ساختار فضای کاری نامعتبر است.' });
    return;
  }

  try {
    const previous = readWorkspace(userId);
    if ('baseUpdatedAt' in req.body && req.body.baseUpdatedAt !== previous.updatedAt) {
      res.status(409).json({ error: 'فضای کاری در نشست دیگری تغییر کرده است.' });
      return;
    }
    const previousTime = Date.parse(previous.updatedAt ?? '') || 0;
    const updatedAt = new Date(Math.max(Date.now(), previousTime + 1)).toISOString();
    const serialized = JSON.stringify({
      state: incoming,
      updatedAt,
    });
    if (Buffer.byteLength(serialized, 'utf8') > MAX_WORKSPACE_BYTES) {
      res.status(413).json({ error: 'حجم داده‌های فضای کاری بیشتر از حد مجاز است.' });
      return;
    }
    const filePath = getWorkspacePath(userId);
    fs.mkdirSync(WORKSPACE_DIR, { recursive: true, mode: 0o700 });
    const tmpFile = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    if (!tmpFile.startsWith(WORKSPACE_DIR + path.sep)) {
      throw new Error('Invalid temporary workspace path.');
    }
    fs.writeFileSync(tmpFile, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, filePath);
    res.json({ ok: true, updatedAt });
  } catch {
    res.status(500).json({ error: 'خطا در ذخیره فضای کاری روی سرور.' });
  }
}
