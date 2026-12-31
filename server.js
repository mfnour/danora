// server.ts
import "dotenv/config";
import express from "express";
import path6 from "path";
import fs6 from "fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import mammoth from "mammoth";
import * as XLSX from "xlsx";

// serverWorkspace.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
var WORKSPACE_DIR = path.resolve(process.cwd(), ".data", "workspaces");
var MAX_WORKSPACE_BYTES = 12 * 1024 * 1024;
function getWorkspacePath(userId) {
  const safeHash = crypto.createHash("sha256").update(userId, "utf8").digest("hex").slice(0, 32);
  const target = path.resolve(WORKSPACE_DIR, `${safeHash}.json`);
  const base = path.resolve(process.cwd(), ".data");
  if (!WORKSPACE_DIR.startsWith(base + path.sep) || !target.startsWith(WORKSPACE_DIR + path.sep)) {
    throw new Error("Invalid workspace path.");
  }
  return target;
}
function readWorkspace(userId) {
  const filePath = getWorkspacePath(userId);
  if (!fs.existsSync(filePath)) return { state: null, updatedAt: null };
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid workspace record");
  }
  if (!("state" in parsed) && Array.isArray(parsed.chats)) return { state: parsed, updatedAt: null };
  if (!parsed.state || typeof parsed.state !== "object" || Array.isArray(parsed.state)) {
    throw new Error("Invalid workspace state");
  }
  return { state: parsed.state, updatedAt: parsed.updatedAt ?? null };
}
function handleGetWorkspace(req, res) {
  const userId = req.authUser?.id;
  if (!userId) {
    res.status(401).json({ error: "\u0644\u0637\u0641\u0627\u064B \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0648\u06CC\u062F." });
    return;
  }
  try {
    res.json(readWorkspace(userId));
  } catch {
    res.status(500).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0628\u0627\u0632\u06CC\u0627\u0628\u06CC \u0641\u0636\u0627\u06CC \u06A9\u0627\u0631\u06CC \u0627\u0632 \u0633\u0631\u0648\u0631." });
  }
}
function handlePutWorkspace(req, res) {
  const userId = req.authUser?.id;
  if (!userId) {
    res.status(401).json({ error: "\u0644\u0637\u0641\u0627\u064B \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0648\u06CC\u062F." });
    return;
  }
  const incoming = req.body?.state;
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    res.status(400).json({ error: "\u0633\u0627\u062E\u062A\u0627\u0631 \u0641\u0636\u0627\u06CC \u06A9\u0627\u0631\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." });
    return;
  }
  try {
    const previous = readWorkspace(userId);
    if ("baseUpdatedAt" in req.body && req.body.baseUpdatedAt !== previous.updatedAt) {
      res.status(409).json({ error: "\u0641\u0636\u0627\u06CC \u06A9\u0627\u0631\u06CC \u062F\u0631 \u0646\u0634\u0633\u062A \u062F\u06CC\u06AF\u0631\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u06A9\u0631\u062F\u0647 \u0627\u0633\u062A." });
      return;
    }
    const previousTime = Date.parse(previous.updatedAt ?? "") || 0;
    const updatedAt = new Date(Math.max(Date.now(), previousTime + 1)).toISOString();
    const serialized = JSON.stringify({
      state: incoming,
      updatedAt
    });
    if (Buffer.byteLength(serialized, "utf8") > MAX_WORKSPACE_BYTES) {
      res.status(413).json({ error: "\u062D\u062C\u0645 \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0641\u0636\u0627\u06CC \u06A9\u0627\u0631\u06CC \u0628\u06CC\u0634\u062A\u0631 \u0627\u0632 \u062D\u062F \u0645\u062C\u0627\u0632 \u0627\u0633\u062A." });
      return;
    }
    const filePath = getWorkspacePath(userId);
    fs.mkdirSync(WORKSPACE_DIR, { recursive: true, mode: 448 });
    const tmpFile = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    if (!tmpFile.startsWith(WORKSPACE_DIR + path.sep)) {
      throw new Error("Invalid temporary workspace path.");
    }
    fs.writeFileSync(tmpFile, serialized, { encoding: "utf8", mode: 384 });
    fs.renameSync(tmpFile, filePath);
    res.json({ ok: true, updatedAt });
  } catch {
    res.status(500).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0630\u062E\u06CC\u0631\u0647 \u0641\u0636\u0627\u06CC \u06A9\u0627\u0631\u06CC \u0631\u0648\u06CC \u0633\u0631\u0648\u0631." });
  }
}

// serverAuth.ts
import crypto2 from "crypto";
import fs2 from "fs";
import path2 from "path";
var subscriptionSummaryResolver = null;
function registerSubscriptionSummaryResolver(fn) {
  subscriptionSummaryResolver = fn;
}
var SESSION_COOKIE_NAME = "chat_article_session";
var TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var RATE_WINDOW_MS = 10 * 60 * 1e3;
var RATE_MAX_ATTEMPTS = 25;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var USERNAME_RE = /^[a-zA-Z0-9._-]{2,64}$/;
var ENV_ADMIN_ID = "env-admin";
var DATA_DIR = path2.resolve(process.cwd(), ".data");
var USERS_FILE = path2.resolve(DATA_DIR, "users.json");
var SESSIONS_FILE = path2.resolve(DATA_DIR, "sessions.json");
function getEnvAdminCredentials() {
  const password = process.env.ADMIN_PASSWORD?.trim() || "";
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME?.trim() || "admin").toLowerCase();
  return { username, password };
}
function getEnvAdminUser(username) {
  return {
    id: ENV_ADMIN_ID,
    name: "\u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645",
    username,
    email: username.includes("@") ? username : "",
    role: "admin",
    disabled: false,
    createdAt: (/* @__PURE__ */ new Date(0)).toISOString(),
    isEnvAdmin: true,
    subscriptionSummary: subscriptionSummaryResolver ? subscriptionSummaryResolver({ id: ENV_ADMIN_ID, role: "admin" }) : void 0
  };
}
function assertConfinedFile(filePath) {
  const base = path2.resolve(process.cwd());
  if (!DATA_DIR.startsWith(base + path2.sep) || !filePath.startsWith(DATA_DIR + path2.sep)) {
    throw new Error("Invalid store path configuration.");
  }
}
function readJsonArray(filePath) {
  assertConfinedFile(filePath);
  try {
    if (!fs2.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs2.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeJsonAtomic(filePath, data) {
  assertConfinedFile(filePath);
  fs2.mkdirSync(DATA_DIR, { recursive: true, mode: 448 });
  const tmpFile = path2.resolve(
    DATA_DIR,
    `${path2.basename(filePath)}.${crypto2.randomBytes(6).toString("hex")}.tmp`
  );
  assertConfinedFile(tmpFile);
  fs2.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 384 });
  fs2.renameSync(tmpFile, filePath);
}
function readUsers() {
  return readJsonArray(USERS_FILE);
}
function writeUsers(users) {
  writeJsonAtomic(USERS_FILE, users);
}
function hashToken(token) {
  return crypto2.createHash("sha256").update(token, "utf8").digest("hex");
}
function readActiveSessions() {
  const now = Date.now();
  return readJsonArray(SESSIONS_FILE).filter(
    (s) => typeof s?.tokenHash === "string" && typeof s?.userId === "string" && typeof s?.exp === "number" && s.exp > now
  );
}
function createSession(userId) {
  const rawToken = crypto2.randomBytes(32).toString("hex");
  const sessions = readActiveSessions();
  sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    exp: Date.now() + TOKEN_TTL_MS
  });
  writeJsonAtomic(SESSIONS_FILE, sessions.slice(-2e3));
  return rawToken;
}
function revokeSessionByToken(rawToken) {
  const targetHash = hashToken(rawToken);
  const sessions = readActiveSessions().filter((s) => s.tokenHash !== targetHash);
  writeJsonAtomic(SESSIONS_FILE, sessions);
}
function revokeAllUserSessions(userId) {
  const sessions = readActiveSessions().filter((s) => s.userId !== userId);
  writeJsonAtomic(SESSIONS_FILE, sessions);
}
function revokeOtherUserSessions(userId, keepRawToken) {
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
function setSessionCookie(req, res, token) {
  const isSecure = process.env.NODE_ENV === "production" && (req.secure || req.headers["x-forwarded-proto"] === "https");
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1e3)}`
  ];
  if (isSecure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}
function parseCookieValue(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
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
function extractRequestToken(req) {
  const header = req.headers.authorization;
  if (header && typeof header === "string") {
    const [scheme, token] = header.trim().split(/\s+/);
    if (scheme && scheme.toLowerCase() === "bearer" && token) return token;
  }
  return parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
}
function toPublicUser(user) {
  const role = user.role === "admin" ? "admin" : "user";
  const accountType = user.accountType === "researcher" || user.accountType === "student" ? user.accountType : role === "admin" ? void 0 : "student";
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
    subscriptionSummary: subscriptionSummaryResolver ? subscriptionSummaryResolver({ id: user.id, role, accountType }) : void 0
  };
}
function listAllPublicUsers() {
  const list = [];
  const envAdmin = getEnvAdminCredentials();
  if (envAdmin) {
    list.push(getEnvAdminUser(envAdmin.username));
  }
  for (const u of readUsers()) {
    list.push(toPublicUser(u));
  }
  return list;
}
function getUserOperationalStatsMap(userIds) {
  const sessions = readActiveSessions();
  const sessionCounts = /* @__PURE__ */ new Map();
  for (const s of sessions) {
    sessionCounts.set(s.userId, (sessionCounts.get(s.userId) || 0) + 1);
  }
  const out = {};
  for (const userId of userIds) {
    let workspaceChatsCount = 0;
    let workspaceLibrariesCount = 0;
    try {
      const { state } = readWorkspace(userId);
      workspaceChatsCount = Array.isArray(state?.chats) ? state.chats.length : 0;
      workspaceLibrariesCount = Array.isArray(state?.libraries) ? state.libraries.length : 0;
    } catch {
      workspaceChatsCount = 0;
      workspaceLibrariesCount = 0;
    }
    out[userId] = {
      workspaceChatsCount,
      workspaceLibrariesCount,
      activeSessionsCount: sessionCounts.get(userId) || 0
    };
  }
  return out;
}
function updateUserAdminFlags(userId, patch) {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: "\u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0627\u0635\u0644\u06CC \u0633\u0631\u0648\u0631 \u0627\u0632 \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0642\u0627\u0628\u0644 \u062A\u063A\u06CC\u06CC\u0631 \u0646\u06CC\u0633\u062A." };
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return { ok: false, status: 404, error: "\u06A9\u0627\u0631\u0628\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  const current = users[idx];
  const nextProfile = patch.profile ? {
    nationalIdMasked: current.profile?.nationalIdMasked,
    phone: typeof patch.profile.phone === "string" ? patch.profile.phone.slice(0, 20) : current.profile?.phone,
    academicLevel: typeof patch.profile.academicLevel === "string" ? patch.profile.academicLevel.trim().slice(0, 80) : current.profile?.academicLevel || "",
    university: typeof patch.profile.university === "string" ? patch.profile.university.trim().slice(0, 120) : current.profile?.university || "",
    major: typeof patch.profile.major === "string" ? patch.profile.major.trim().slice(0, 100) : current.profile?.major || "",
    specialization: typeof patch.profile.specialization === "string" ? patch.profile.specialization.trim().slice(0, 120) : current.profile?.specialization || "",
    educationStatus: typeof patch.profile.educationStatus === "string" ? patch.profile.educationStatus.trim().slice(0, 80) : current.profile?.educationStatus || "",
    entryYear: typeof patch.profile.entryYear === "string" ? patch.profile.entryYear.trim().slice(0, 10) : current.profile?.entryYear,
    academicCode: typeof patch.profile.academicCode === "string" ? patch.profile.academicCode.trim().slice(0, 40) : current.profile?.academicCode
  } : current.profile;
  const next = {
    ...current,
    ...patch.role === "admin" || patch.role === "user" ? { role: patch.role } : {},
    ...typeof patch.disabled === "boolean" ? { disabled: patch.disabled } : {},
    ...patch.accountType === "student" || patch.accountType === "researcher" ? { accountType: patch.accountType } : {},
    ...typeof patch.name === "string" && patch.name.trim().length >= 2 && patch.name.trim().length <= 80 ? { name: patch.name.trim() } : {},
    ...nextProfile ? { profile: nextProfile } : {}
  };
  users[idx] = next;
  writeUsers(users);
  if (next.disabled) {
    revokeAllUserSessions(userId);
  }
  return { ok: true, user: toPublicUser(next) };
}
function revokeUserSessionsByAdmin(userId) {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: "\u0646\u0634\u0633\u062A \u0645\u062F\u06CC\u0631 \u0627\u0635\u0644\u06CC \u0633\u0631\u0648\u0631 \u0627\u0632 \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0644\u063A\u0648 \u0646\u0645\u06CC\u200C\u0634\u0648\u062F." };
  }
  const exists = readUsers().some((u) => u.id === userId);
  if (!exists) {
    return { ok: false, status: 404, error: "\u06A9\u0627\u0631\u0628\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  revokeAllUserSessions(userId);
  return { ok: true };
}
function deleteUserAccountByAdmin(userId, requesterId) {
  if (userId === ENV_ADMIN_ID) {
    return { ok: false, status: 400, error: "\u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0627\u0635\u0644\u06CC \u0633\u0631\u0648\u0631 \u0642\u0627\u0628\u0644 \u062D\u0630\u0641 \u0646\u06CC\u0633\u062A." };
  }
  if (userId === requesterId) {
    return { ok: false, status: 400, error: "\u0646\u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0641\u0639\u0644\u06CC \u062E\u0648\u062F \u0631\u0627 \u062D\u0630\u0641 \u06A9\u0646\u06CC\u062F." };
  }
  const users = readUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, status: 404, error: "\u06A9\u0627\u0631\u0628\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  if (target.role === "admin") {
    const otherAdmins = users.filter((u) => u.id !== userId && u.role === "admin");
    if (otherAdmins.length === 0 && !getEnvAdminCredentials()) {
      return { ok: false, status: 400, error: "\u0627\u0645\u06A9\u0627\u0646 \u062D\u0630\u0641 \u062A\u0646\u0647\u0627 \u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645 \u0648\u062C\u0648\u062F \u0646\u062F\u0627\u0631\u062F." };
    }
  }
  writeUsers(users.filter((u) => u.id !== userId));
  revokeAllUserSessions(userId);
  const wsHash = crypto2.createHash("sha256").update(userId, "utf8").digest("hex").slice(0, 32);
  const wsPath = path2.resolve(DATA_DIR, "workspaces", `${wsHash}.json`);
  try {
    assertConfinedFile(wsPath);
    if (fs2.existsSync(wsPath)) fs2.unlinkSync(wsPath);
  } catch {
  }
  return { ok: true };
}
async function createUserByAdmin(input) {
  const cleanName = String(input.name || "").trim();
  const cleanId = String(input.identifier || "").trim().toLowerCase();
  const rawPassword = String(input.password || "");
  if (cleanName.length < 2 || cleanName.length > 80) {
    return { ok: false, status: 400, error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F2 \u062A\u0627 \u06F8\u06F0 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." };
  }
  if (!isValidIdentifier(cleanId)) {
    return { ok: false, status: 400, error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    return { ok: false, status: 400, error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F8 \u062A\u0627 \u06F1\u06F2\u06F8 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." };
  }
  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(cleanId, envAdmin.username)) {
    return { ok: false, status: 409, error: "\u0627\u06CC\u0646 \u0634\u0646\u0627\u0633\u0647 \u0645\u062A\u0639\u0644\u0642 \u0628\u0647 \u0645\u062F\u06CC\u0631 \u0633\u0631\u0648\u0631 \u0627\u0633\u062A." };
  }
  const users = readUsers();
  if (users.some((u) => matchesUserIdentifier(u, cleanId))) {
    return { ok: false, status: 409, error: "\u06A9\u0627\u0631\u0628\u0631\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0648\u062C\u0648\u062F \u062F\u0627\u0631\u062F." };
  }
  const salt = crypto2.randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(rawPassword, salt);
  const isEmail = EMAIL_RE.test(cleanId);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const newUser = {
    id: `usr_${crypto2.randomBytes(10).toString("hex")}`,
    name: cleanName,
    username: isEmail ? void 0 : cleanId,
    email: isEmail ? cleanId : "",
    role: input.role === "admin" ? "admin" : "user",
    accountType: input.accountType === "researcher" ? "researcher" : "student",
    profile: {
      academicLevel: String(input.profile?.academicLevel || "").trim().slice(0, 80) || "\u06A9\u0627\u0631\u0634\u0646\u0627\u0633\u06CC \u0627\u0631\u0634\u062F",
      university: String(input.profile?.university || "").trim().slice(0, 120) || "\u062B\u0628\u062A \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631",
      major: String(input.profile?.major || "").trim().slice(0, 100) || "\u0639\u0645\u0648\u0645\u06CC",
      specialization: String(input.profile?.specialization || "").trim().slice(0, 120) || "\u067E\u0698\u0648\u0647\u0634 \u0639\u0645\u0648\u0645\u06CC",
      educationStatus: String(input.profile?.educationStatus || "").trim().slice(0, 80) || "\u062F\u0631 \u062D\u0627\u0644 \u062A\u062D\u0635\u06CC\u0644",
      entryYear: String(input.profile?.entryYear || "").trim().slice(0, 10) || void 0,
      academicCode: String(input.profile?.academicCode || "").trim().slice(0, 40) || void 0,
      phone: String(input.profile?.phone || "").trim().slice(0, 20) || void 0
    },
    acceptedLegalAt: nowIso,
    acceptedLegalVersion: LEGAL_VERSION,
    disabled: false,
    createdAt: nowIso,
    salt,
    passwordHash
  };
  writeUsers([...users, newUser]);
  return { ok: true, user: toPublicUser(newUser) };
}
function hashPassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto2.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derived) => {
      if (err) reject(err);
      else resolve(derived.toString("hex"));
    });
  });
}
function safeEqualHex(a, b) {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto2.timingSafeEqual(bufA, bufB);
}
function safeEqualString(a, b) {
  const digestA = crypto2.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto2.createHash("sha256").update(b, "utf8").digest();
  return crypto2.timingSafeEqual(digestA, digestB);
}
function isValidIdentifier(value) {
  return EMAIL_RE.test(value) && value.length <= 254 || USERNAME_RE.test(value);
}
function matchesUserIdentifier(user, normalizedId) {
  return typeof user.email === "string" && user.email !== "" && user.email.toLowerCase() === normalizedId || typeof user.username === "string" && user.username !== "" && user.username.toLowerCase() === normalizedId;
}
var CAPTCHA_TTL_MS = 5 * 60 * 1e3;
var CAPTCHA_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var captchaStore = /* @__PURE__ */ new Map();
function cleanupExpiredCaptchas() {
  const now = Date.now();
  for (const [key, val] of captchaStore.entries()) {
    if (val.exp <= now) captchaStore.delete(key);
  }
  if (captchaStore.size > 1500) {
    const oldest = Array.from(captchaStore.keys()).slice(0, 500);
    for (const k of oldest) captchaStore.delete(k);
  }
}
function buildCaptchaSvg(code) {
  const width = 186;
  const height = 52;
  const noiseLines = Array.from({ length: 5 }, (_, i) => {
    const x1 = crypto2.randomInt(0, width);
    const y1 = crypto2.randomInt(0, height);
    const x2 = crypto2.randomInt(0, width);
    const y2 = crypto2.randomInt(0, height);
    const opacity = i % 2 === 0 ? "0.28" : "0.18";
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7C3AED" stroke-width="1.3" stroke-opacity="${opacity}" />`;
  }).join("");
  const dots = Array.from({ length: 18 }, () => {
    const cx = crypto2.randomInt(4, width - 4);
    const cy = crypto2.randomInt(4, height - 4);
    return `<circle cx="${cx}" cy="${cy}" r="1.1" fill="#6D28D9" fill-opacity="0.22" />`;
  }).join("");
  const letters = code.split("").map((ch, idx) => {
    const x = 18 + idx * 27 + crypto2.randomInt(-3, 4);
    const y = 34 + crypto2.randomInt(-4, 5);
    const rot = crypto2.randomInt(-18, 19);
    const colors = ["#4C1D95", "#5B21B6", "#312E81", "#6D28D9", "#1E1B4B"];
    const fill = colors[crypto2.randomInt(0, colors.length)];
    return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" fill="${fill}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="23" font-weight="700" letter-spacing="1">${ch}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="\u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC \u06A9\u067E\u0686\u0627"><rect width="${width}" height="${height}" rx="10" fill="#F4F0FC"/>${dots}${noiseLines}${letters}</svg>`;
}
function handleGetCaptcha(_req, res) {
  cleanupExpiredCaptchas();
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += CAPTCHA_ALPHABET[crypto2.randomInt(0, CAPTCHA_ALPHABET.length)];
  }
  const captchaId = `cap_${crypto2.randomBytes(12).toString("hex")}`;
  captchaStore.set(captchaId, {
    answerHash: hashToken(code.toLowerCase()),
    exp: Date.now() + CAPTCHA_TTL_MS
  });
  res.setHeader("Cache-Control", "no-store");
  res.json({
    captchaId,
    svg: buildCaptchaSvg(code),
    expiresInMs: CAPTCHA_TTL_MS
  });
}
function consumeAndVerifyCaptcha(captchaId, answer) {
  cleanupExpiredCaptchas();
  if (!captchaId || !answer) return false;
  const entry = captchaStore.get(captchaId);
  captchaStore.delete(captchaId);
  if (!entry || entry.exp <= Date.now()) return false;
  const submittedHash = hashToken(answer.trim().toLowerCase());
  return safeEqualHex(submittedHash, entry.answerHash);
}
function toEnglishDigitsServer(input) {
  return input.replace(/[۰-۹]/g, (d) => String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(d))).replace(/[٠-٩]/g, (d) => String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d)));
}
function isValidIranianNationalIdServer(code) {
  const clean = toEnglishDigitsServer(code).replace(/[\s-]/g, "");
  if (!/^\d{10}$/.test(clean)) return false;
  if (/^(\d)\1{9}$/.test(clean)) return false;
  const check = Number(clean[9]);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(clean[i]) * (10 - i);
  const rem = sum % 11;
  return rem < 2 && check === rem || rem >= 2 && check === 11 - rem;
}
function maskNationalId(raw) {
  const clean = toEnglishDigitsServer(raw).trim();
  if (clean.length <= 4) return "****";
  return `${"*".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}
var LEGAL_VERSION = "1.1";
var authAttempts = /* @__PURE__ */ new Map();
function checkRateLimit(req, res) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) {
    res.status(429).json({
      error: "\u062A\u0639\u062F\u0627\u062F \u062A\u0644\u0627\u0634\u200C\u0647\u0627\u06CC \u0648\u0631\u0648\u062F \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0645\u062C\u0627\u0632 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0686\u0646\u062F \u062F\u0642\u06CC\u0642\u0647 \u062F\u06CC\u06AF\u0631 \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F."
    });
    return false;
  }
  entry.count += 1;
  return true;
}
function requireAuth(req, res, next) {
  const token = extractRequestToken(req);
  if (!token) {
    res.status(401).json({ error: "\u0628\u0631\u0627\u06CC \u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0648\u06CC\u062F." });
    return;
  }
  const targetHash = hashToken(token);
  const session = readActiveSessions().find((s) => s.tokenHash === targetHash);
  if (!session) {
    clearSessionCookie(res);
    res.status(401).json({ error: "\u0646\u0634\u0633\u062A \u0634\u0645\u0627 \u0645\u0646\u0642\u0636\u06CC \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  if (session.userId === ENV_ADMIN_ID) {
    const envAdmin = getEnvAdminCredentials();
    if (!envAdmin) {
      clearSessionCookie(res);
      res.status(401).json({ error: "\u0646\u0634\u0633\u062A \u0645\u062F\u06CC\u0631 \u062F\u06CC\u06AF\u0631 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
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
    res.status(401).json({ error: "\u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0645\u0639\u062A\u0628\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F. \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  if (user.disabled) {
    clearSessionCookie(res);
    res.status(403).json({ error: "\u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0645\u0627 \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u063A\u06CC\u0631\u0641\u0639\u0627\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  req.authUser = toPublicUser(user);
  req.authRawToken = token;
  next();
}
function requireAdmin(req, res, next) {
  if (!req.authUser) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0648\u06CC\u062F." });
    return;
  }
  if (req.authUser.role !== "admin") {
    res.status(403).json({ error: "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0641\u0642\u0637 \u0628\u0631\u0627\u06CC \u0645\u062F\u06CC\u0631 \u0645\u062C\u0627\u0632 \u0627\u0633\u062A." });
    return;
  }
  next();
}
function handleAuthStatus(req, res) {
  const users = readUsers();
  const envAdmin = getEnvAdminCredentials();
  const hasClaimedAdmin = users.some((u) => u.role === "admin");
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
    authenticated
  });
}
async function handleAdminSetup(req, res) {
  if (!checkRateLimit(req, res)) return;
  if (getEnvAdminCredentials()) {
    res.status(409).json({
      error: "\u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0627\u0632 \u0637\u0631\u06CC\u0642 \u0645\u062A\u063A\u06CC\u0631\u0647\u0627\u06CC \u0627\u0645\u0646\u06CC\u062A\u06CC \u0633\u0631\u0648\u0631 \u062A\u0646\u0638\u06CC\u0645 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0627\u0632 \u0628\u062E\u0634 \u0648\u0631\u0648\u062F \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u06A9\u0646\u06CC\u062F."
    });
    return;
  }
  const users = readUsers();
  if (users.some((u) => u.role === "admin")) {
    res.status(409).json({ error: "\u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0642\u0628\u0644\u0627\u064B \u0627\u06CC\u062C\u0627\u062F \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  const rawId = typeof req.body?.identifier === "string" ? req.body.identifier.trim().toLowerCase() : typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
  if (!isValidIdentifier(rawId)) {
    res.status(400).json({
      error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0645\u062F\u06CC\u0631 \u0628\u0627\u06CC\u062F \u062D\u062F\u0627\u0642\u0644 \u06F2 \u0646\u0648\u06CC\u0633\u0647 (\u062D\u0631\u0648\u0641 \u0627\u0646\u06AF\u0644\u06CC\u0633\u06CC\u060C \u0639\u062F\u062F \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0645\u0639\u062A\u0628\u0631) \u0628\u0627\u0634\u062F."
    });
    return;
  }
  if (rawPassword.length < 4 || rawPassword.length > 128) {
    res.status(400).json({ error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0645\u062F\u06CC\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F4 \u062A\u0627 \u06F1\u06F2\u06F8 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." });
    return;
  }
  if (users.some((u) => matchesUserIdentifier(u, rawId))) {
    res.status(409).json({ error: "\u0627\u06CC\u0646 \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0642\u0628\u0644\u0627\u064B \u062B\u0628\u062A \u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  try {
    const salt = crypto2.randomBytes(16).toString("hex");
    const passwordHash = await hashPassword(rawPassword, salt);
    const isEmail = EMAIL_RE.test(rawId);
    const newAdmin = {
      id: `usr_${crypto2.randomBytes(10).toString("hex")}`,
      name: rawName.length >= 2 && rawName.length <= 80 ? rawName : "\u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645",
      username: isEmail ? void 0 : rawId,
      email: isEmail ? rawId : "",
      role: "admin",
      disabled: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      salt,
      passwordHash
    };
    writeUsers([...users, newAdmin]);
    const token = createSession(newAdmin.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: toPublicUser(newAdmin) });
  } catch {
    res.status(500).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0627\u06CC\u062C\u0627\u062F \u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631." });
  }
}
async function handleRegister(req, res) {
  if (!checkRateLimit(req, res)) return;
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const rawId = typeof req.body?.identifier === "string" ? req.body.identifier.trim().toLowerCase() : typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
  const accountType = req.body?.accountType === "researcher" ? "researcher" : "student";
  const rawProfile = req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : {};
  const nationalId = toEnglishDigitsServer(String(rawProfile.nationalId || "")).trim();
  const phone = toEnglishDigitsServer(String(rawProfile.phone || "")).replace(/[\s-]/g, "");
  const academicLevel = String(rawProfile.academicLevel || "").trim().slice(0, 80);
  const university = String(rawProfile.university || "").trim().slice(0, 120);
  const major = String(rawProfile.major || "").trim().slice(0, 100);
  const specialization = String(rawProfile.specialization || "").trim().slice(0, 120);
  const educationStatus = String(rawProfile.educationStatus || "").trim().slice(0, 80);
  const entryYear = toEnglishDigitsServer(String(rawProfile.entryYear || "")).trim().slice(0, 10);
  const academicCode = String(rawProfile.academicCode || "").trim().slice(0, 40);
  const notRobot = req.body?.notRobot === true;
  const acceptedLegal = req.body?.acceptedLegal === true;
  const captchaId = typeof req.body?.captchaId === "string" ? req.body.captchaId.trim() : "";
  const captchaAnswer = typeof req.body?.captchaAnswer === "string" ? req.body.captchaAnswer.trim() : "";
  if (rawName.length < 2 || rawName.length > 80) {
    res.status(400).json({ error: "\u0646\u0627\u0645 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F2 \u062A\u0627 \u06F8\u06F0 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." });
    return;
  }
  if (!nationalId) {
    res.status(400).json({ error: "\u0648\u0627\u0631\u062F \u06A9\u0631\u062F\u0646 \u06A9\u062F \u0645\u0644\u06CC \u06CC\u0627 \u0634\u0646\u0627\u0633\u0647 \u0647\u0648\u06CC\u062A\u06CC \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A." });
    return;
  }
  if (/^\d{10}$/.test(nationalId)) {
    if (!isValidIranianNationalIdServer(nationalId)) {
      res.status(400).json({ error: "\u06A9\u062F \u0645\u0644\u06CC \u0648\u0627\u0631\u062F\u0634\u062F\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." });
      return;
    }
  } else if (!/^[A-Za-z0-9-]{6,20}$/.test(nationalId)) {
    res.status(400).json({ error: "\u06A9\u062F \u0645\u0644\u06CC \u06CC\u0627 \u0634\u0646\u0627\u0633\u0647 \u0647\u0648\u06CC\u062A\u06CC \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." });
    return;
  }
  if (!/^(?:\+?\d{10,15}|09\d{9})$/.test(phone)) {
    res.status(400).json({ error: "\u0634\u0645\u0627\u0631\u0647 \u062A\u0645\u0627\u0633 \u0647\u0645\u0631\u0627\u0647 \u0645\u0639\u062A\u0628\u0631 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F." });
    return;
  }
  if (!academicLevel || !university || !major || !specialization || !educationStatus) {
    res.status(400).json({ error: "\u062A\u06A9\u0645\u06CC\u0644 \u06A9\u0627\u0645\u0644 \u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0639\u0644\u0645\u06CC\u060C \u062F\u0627\u0646\u0634\u06AF\u0627\u0647\u060C \u0631\u0634\u062A\u0647\u060C \u06AF\u0631\u0627\u06CC\u0634 \u0648 \u0648\u0636\u0639\u06CC\u062A \u062A\u062D\u0635\u06CC\u0644\u06CC \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A." });
    return;
  }
  if (!/^(?:13[5-9]\d|14[0-1]\d|19[7-9]\d|20[0-3]\d)$/.test(entryYear)) {
    res.status(400).json({ error: "\u0633\u0627\u0644 \u0648\u0631\u0648\u062F \u06CC\u0627 \u0641\u0627\u0631\u063A\u200C\u0627\u0644\u062A\u062D\u0635\u06CC\u0644\u06CC \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." });
    return;
  }
  if (!isValidIdentifier(rawId)) {
    res.status(400).json({ error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0648\u0627\u0631\u062F\u0634\u062F\u0647 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." });
    return;
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({ error: "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F8 \u062A\u0627 \u06F1\u06F2\u06F8 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." });
    return;
  }
  if (!notRobot) {
    res.status(400).json({ error: "\u062A\u0623\u06CC\u06CC\u062F \u06AF\u0632\u06CC\u0646\u0647 \xAB\u0645\u0646 \u0631\u0628\u0627\u062A \u0646\u06CC\u0633\u062A\u0645\xBB \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A." });
    return;
  }
  if (!consumeAndVerifyCaptcha(captchaId, captchaAnswer)) {
    res.status(400).json({ error: "\u06A9\u062F \u0627\u0645\u0646\u06CC\u062A\u06CC (\u06A9\u067E\u0686\u0627) \u0646\u0627\u062F\u0631\u0633\u062A \u06CC\u0627 \u0645\u0646\u0642\u0636\u06CC \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F." });
    return;
  }
  if (!acceptedLegal) {
    res.status(400).json({ error: "\u067E\u0630\u06CC\u0631\u0634 \u062D\u0631\u06CC\u0645 \u062E\u0635\u0648\u0635\u06CC\u060C \u0642\u0648\u0627\u0646\u06CC\u0646 \u0648 \u0636\u0648\u0627\u0628\u0637 \u0648 \u0634\u0631\u0627\u06CC\u0637 \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A." });
    return;
  }
  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(rawId, envAdmin.username)) {
    res.status(409).json({ error: "\u0627\u06CC\u0646 \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0645\u062A\u0639\u0644\u0642 \u0628\u0647 \u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0627\u0633\u062A." });
    return;
  }
  const users = readUsers();
  if (users.some((u) => matchesUserIdentifier(u, rawId))) {
    res.status(409).json({ error: "\u062D\u0633\u0627\u0628\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0642\u0628\u0644\u0627\u064B \u062B\u0628\u062A \u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  try {
    const salt = crypto2.randomBytes(16).toString("hex");
    const passwordHash = await hashPassword(rawPassword, salt);
    const isEmail = EMAIL_RE.test(rawId);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const newUser = {
      id: `usr_${crypto2.randomBytes(10).toString("hex")}`,
      name: rawName,
      username: isEmail ? void 0 : rawId,
      email: isEmail ? rawId : "",
      role: "user",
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
        academicCode: academicCode || void 0
      },
      nationalIdHash: hashToken(nationalId.toLowerCase()),
      acceptedLegalAt: nowIso,
      acceptedLegalVersion: LEGAL_VERSION,
      disabled: false,
      createdAt: nowIso,
      salt,
      passwordHash
    };
    writeUsers([...users, newUser]);
    const token = createSession(newUser.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: toPublicUser(newUser) });
  } catch {
    res.status(500).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0627\u06CC\u062C\u0627\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC." });
  }
}
function handleUpdateProfile(req, res) {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0648\u06CC\u062F." });
    return;
  }
  if (user.id === ENV_ADMIN_ID) {
    res.status(400).json({ error: "\u067E\u0631\u0648\u0641\u0627\u06CC\u0644 \u0645\u062F\u06CC\u0631 \u0627\u0635\u0644\u06CC \u0633\u0631\u0648\u0631 \u0627\u0632 \u0627\u06CC\u0646 \u0628\u062E\u0634 \u0642\u0627\u0628\u0644 \u0648\u06CC\u0631\u0627\u06CC\u0634 \u0646\u06CC\u0633\u062A." });
    return;
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  if (idx === -1) {
    res.status(404).json({ error: "\u06A9\u0627\u0631\u0628\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." });
    return;
  }
  const body = req.body || {};
  const current = users[idx];
  const nextProfile = {
    nationalIdMasked: current.profile?.nationalIdMasked,
    phone: typeof body.phone === "string" ? toEnglishDigitsServer(body.phone).replace(/[\s-]/g, "").slice(0, 20) : current.profile?.phone,
    academicLevel: typeof body.academicLevel === "string" && body.academicLevel.trim() ? body.academicLevel.trim().slice(0, 80) : current.profile?.academicLevel || "",
    university: typeof body.university === "string" && body.university.trim() ? body.university.trim().slice(0, 120) : current.profile?.university || "",
    major: typeof body.major === "string" && body.major.trim() ? body.major.trim().slice(0, 100) : current.profile?.major || "",
    specialization: typeof body.specialization === "string" && body.specialization.trim() ? body.specialization.trim().slice(0, 120) : current.profile?.specialization || "",
    educationStatus: typeof body.educationStatus === "string" && body.educationStatus.trim() ? body.educationStatus.trim().slice(0, 80) : current.profile?.educationStatus || "",
    entryYear: typeof body.entryYear === "string" ? toEnglishDigitsServer(body.entryYear).trim().slice(0, 10) : current.profile?.entryYear,
    academicCode: typeof body.academicCode === "string" ? body.academicCode.trim().slice(0, 40) : current.profile?.academicCode
  };
  const nextAccountType = body.accountType === "researcher" || body.accountType === "student" ? body.accountType : current.accountType || "student";
  const nextName = typeof body.name === "string" && body.name.trim().length >= 2 && body.name.trim().length <= 80 ? body.name.trim() : current.name;
  users[idx] = {
    ...current,
    name: nextName,
    accountType: nextAccountType,
    profile: nextProfile
  };
  writeUsers(users);
  res.json({ user: toPublicUser(users[idx]) });
}
async function handleLogin(req, res) {
  if (!checkRateLimit(req, res)) return;
  const rawId = typeof req.body?.identifier === "string" ? req.body.identifier.trim().toLowerCase() : typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
  if (!isValidIdentifier(rawId) || !rawPassword || rawPassword.length > 128) {
    res.status(400).json({ error: "\u0644\u0637\u0641\u0627\u064B \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0627\u06CC\u0645\u06CC\u0644 \u0648 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u062E\u0648\u062F \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F." });
    return;
  }
  const envAdmin = getEnvAdminCredentials();
  if (envAdmin && safeEqualString(rawId, envAdmin.username)) {
    if (!safeEqualString(rawPassword, envAdmin.password)) {
      res.status(401).json({ error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0646\u0627\u062F\u0631\u0633\u062A \u0627\u0633\u062A." });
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
    await hashPassword(rawPassword, "00000000000000000000000000000000");
    res.status(401).json({ error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0646\u0627\u062F\u0631\u0633\u062A \u0627\u0633\u062A." });
    return;
  }
  if (matched.disabled) {
    res.status(403).json({ error: "\u062D\u0633\u0627\u0628 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0634\u0645\u0627 \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u063A\u06CC\u0631\u0641\u0639\u0627\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  try {
    const computed = await hashPassword(rawPassword, matched.salt);
    if (!safeEqualHex(computed, matched.passwordHash)) {
      res.status(401).json({ error: "\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0646\u0627\u062F\u0631\u0633\u062A \u0627\u0633\u062A." });
      return;
    }
    const token = createSession(matched.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: toPublicUser(matched) });
  } catch {
    res.status(500).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0628\u0631\u0631\u0633\u06CC \u0627\u0637\u0644\u0627\u0639\u0627\u062A \u0648\u0631\u0648\u062F." });
  }
}
function handleGetMe(req, res) {
  res.json({ user: req.authUser });
}
function handleLogout(req, res) {
  if (req.authRawToken) {
    revokeSessionByToken(req.authRawToken);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
}

// serverUsage.ts
import fs4 from "fs";
import path4 from "path";
import crypto4 from "crypto";

// serverAdminStore.ts
import crypto3 from "crypto";
import fs3 from "fs";
import path3 from "path";
var GAPGPT_BASE_URL = "https://api.gapgpt.ir/v1";
var DATA_DIR2 = path3.resolve(process.cwd(), ".data");
var ADMIN_CONFIG_FILE = path3.resolve(DATA_DIR2, "admin-config.json");
var ADMIN_SECRETS_FILE = path3.resolve(DATA_DIR2, "admin-secrets.json");
var ADMIN_VAULT_KEY_FILE = path3.resolve(DATA_DIR2, ".admin-vault.key");
var KNOWN_MODEL_IDS = [
  "gpt-6-3-astra",
  "claude-opus-5-5",
  "claude-fable-5-2",
  "gemini-flash",
  "gemini-3.8-flash",
  "gemini-helium",
  "gemini-3.1-pro-preview",
  "gemini-4-argon",
  "gemini-4-carbon",
  "grok-4.7",
  "qwen3.8-flash",
  "kimi-3",
  "glm-5.4",
  "deepseek-v4-pro",
  "deepseek-v4.1-flash",
  "gpt-6-2-sol",
  "claude-sonnet-5-5",
  "gpt-6-1-terra",
  "gpt-6-luna",
  "gapgpt-gemma-26b-a4b",
  "claude-haiku-5-5",
  "deepseek-v4-1-flash"
];
var MODEL_POWER_RANK_SERVER = {
  "gemini-flash": 1,
  "gemini-3.8-flash": 2,
  "gemini-helium": 3,
  "gemini-3.1-pro-preview": 4,
  "gpt-flash-nano": 1,
  "deepseek-v4-1-flash": 2,
  "claude-haiku-5-5": 2,
  "gpt-6-luna": 2,
  "gapgpt-gemma-26b-a4b": 1,
  "deepseek-v4-pro": 3,
  "gpt-6-1-terra": 3,
  "claude-sonnet-5-5": 4,
  "gemini-4-argon": 4,
  "gemini-4-carbon": 4,
  "grok-4.7": 4,
  "qwen3.8-flash": 2,
  "kimi-3": 4,
  "glm-5.4": 3,
  "deepseek-v4.1-flash": 2,
  "gpt-6-2-sol": 4,
  "claude-opus-5-5": 5,
  "claude-fable-5-2": 5,
  "gpt-6-3-astra": 5
};
function getModelPowerRankServer(modelId) {
  return MODEL_POWER_RANK_SERVER[modelId] || 4;
}
function assertConfinedFile2(filePath) {
  const base = path3.resolve(process.cwd());
  if (!DATA_DIR2.startsWith(base + path3.sep) || !filePath.startsWith(DATA_DIR2 + path3.sep)) {
    throw new Error("Invalid admin store path configuration.");
  }
}
function ensureDataDir() {
  if (!fs3.existsSync(DATA_DIR2)) {
    fs3.mkdirSync(DATA_DIR2, { recursive: true, mode: 448 });
  }
}
function writeAtomic(filePath, data) {
  assertConfinedFile2(filePath);
  ensureDataDir();
  const tmpFile = path3.resolve(
    DATA_DIR2,
    `${path3.basename(filePath)}.${crypto3.randomBytes(6).toString("hex")}.tmp`
  );
  assertConfinedFile2(tmpFile);
  fs3.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 384 });
  fs3.renameSync(tmpFile, filePath);
}
function getVaultKey() {
  const envSecret = process.env.ADMIN_VAULT_SECRET?.trim();
  if (envSecret) {
    return crypto3.createHash("sha256").update(envSecret, "utf8").digest();
  }
  assertConfinedFile2(ADMIN_VAULT_KEY_FILE);
  ensureDataDir();
  if (fs3.existsSync(ADMIN_VAULT_KEY_FILE)) {
    const raw = fs3.readFileSync(ADMIN_VAULT_KEY_FILE, "utf8").trim();
    const buf = Buffer.from(raw, "hex");
    if (buf.length === 32) return buf;
  }
  const fresh = crypto3.randomBytes(32);
  fs3.writeFileSync(ADMIN_VAULT_KEY_FILE, fresh.toString("hex"), { encoding: "utf8", mode: 384 });
  return fresh;
}
function encryptSecret(plaintext, keyOverride) {
  const key = keyOverride || getVaultKey();
  const iv = crypto3.randomBytes(12);
  const cipher = crypto3.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}
function decryptSecret(payload, keyOverride) {
  try {
    const parts = String(payload || "").split(":");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const key = keyOverride || getVaultKey();
    const iv = Buffer.from(parts[1], "hex");
    const tag = Buffer.from(parts[2], "hex");
    const ciphertext = Buffer.from(parts[3], "hex");
    const decipher = crypto3.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
function maskSecretValue(secret) {
  const clean = String(secret || "").trim();
  if (!clean) return "";
  if (clean.length <= 4) return "\u2022\u2022\u2022\u2022";
  return `\u2022\u2022\u2022\u2022${clean.slice(-4)}`;
}
function isPrivateOrLocalHostname(hostname) {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h === "0.0.0.0" || h === "::1" || h === "::" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) return true;
  return false;
}
function validateHttpsProviderUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { ok: false, error: "\u0646\u0634\u0627\u0646\u06CC Base URL \u0646\u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u062E\u0627\u0644\u06CC \u0628\u0627\u0634\u062F." };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "\u0641\u0631\u0645\u062A \u0646\u0634\u0627\u0646\u06CC \u0627\u06CC\u0646\u062A\u0631\u0646\u062A\u06CC Base URL \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "\u0646\u0634\u0627\u0646\u06CC \u0633\u0631\u0648\u06CC\u0633 \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u0628\u0627\u06CC\u062F \u0628\u0627 \u067E\u0631\u0648\u062A\u06A9\u0644 \u0627\u0645\u0646 https:// \u0622\u063A\u0627\u0632 \u0634\u0648\u062F." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "\u0646\u0634\u0627\u0646\u06CC \u0646\u0628\u0627\u06CC\u062F \u0634\u0627\u0645\u0644 \u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631\u06CC \u06CC\u0627 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u0627\u0634\u062F." };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, error: "\u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0627\u0632 \u0646\u0634\u0627\u0646\u06CC\u200C\u0647\u0627\u06CC \u0645\u062D\u0644\u06CC \u06CC\u0627 \u0634\u0628\u06A9\u0647 \u062F\u0627\u062E\u0644\u06CC \u062F\u0631 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0627\u0631\u0627\u0626\u0647\u200C\u062F\u0647\u0646\u062F\u0647 \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." };
  }
  return { ok: true, normalized: parsed.toString().replace(/\/+$/, "") };
}
function defaultPlatformSettings() {
  return {
    maintenanceMode: false,
    maintenanceMessage: "\u0627\u0633\u062A\u0648\u062F\u06CC\u0648 \u0647\u0648\u0634\u0645\u0646\u062F \u067E\u0698\u0648\u0647\u0634 \u062F\u0627\u0646\u0648\u0631\u0627 (DANORA) \u0645\u0648\u0642\u062A\u0627\u064B \u062F\u0631 \u062D\u0627\u0644 \u0628\u0647\u200C\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06CC \u0632\u06CC\u0631\u0633\u0627\u062E\u062A \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u062F\u0642\u0627\u06CC\u0642\u06CC \u062F\u06CC\u06AF\u0631 \u0645\u0631\u0627\u062C\u0639\u0647 \u06A9\u0646\u06CC\u062F.",
    allowRegistration: true,
    requireLegalAcceptance: true,
    defaultAccountQuotaTokens: 6e4,
    defaultAccountQuotaRequests: 100,
    quotaWarningThresholdPct: 80,
    autoAlertQuotaWarning: true,
    vatPercentage: 10,
    invoicePrefix: "CA-INV",
    disabledModels: [],
    modelMultipliers: {}
  };
}
function defaultPlans() {
  const baseDate = (/* @__PURE__ */ new Date("2026-01-01T00:00:00.000Z")).toISOString();
  return [
    {
      id: "plan-student-free",
      name: "\u067E\u0627\u06CC\u0647 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC",
      badgeLabel: "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646",
      tierCode: "free",
      targetAudience: "student",
      description: "\u0645\u0646\u0627\u0633\u0628 \u062A\u06A9\u0627\u0644\u06CC\u0641 \u06A9\u0644\u0627\u0633\u06CC\u060C \u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0645\u0646\u0627\u0628\u0639 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0627\u0648\u0644\u06CC\u0647 \u0645\u0642\u0627\u0644\u0627\u062A \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC",
      priceToman: 0,
      billingCycle: "monthly",
      dailyTokenLimit: 6e4,
      dailyRequestLimit: 100,
      allowedPowerRank: 3,
      maxLibraries: 2,
      maxActiveSkills: 3,
      maxSnapshotsPerChat: 3,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F6\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F1\u06F0\u06F0 \u067E\u06CC\u0627\u0645 \u062A\u062D\u0644\u06CC\u0644\u06CC",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u06F7 \u0645\u062F\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u0648 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC (\u062A\u0627 \u0633\u0637\u062D \u0645\u062A\u0648\u0633\u0637 \u06F2.\u06F0)",
        "\u062D\u062F\u0627\u06A9\u062B\u0631 \u06F2 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u0634\u062E\u0635\u06CC\u060C \u06F3 \u0645\u0647\u0627\u0631\u062A \u0641\u0639\u0627\u0644 \u0647\u0645\u200C\u0632\u0645\u0627\u0646 \u0648 \u06F3 \u0646\u0633\u062E\u0647 \u062A\u0627\u0631\u06CC\u062E\u0686\u0647",
        "\u0627\u0631\u0632\u06CC\u0627\u0628 \u0627\u0633\u062A\u0646\u0627\u062F CrossRef \u0648 \u0627\u0628\u0632\u0627\u0631 \u062A\u062D\u0644\u06CC\u0644 \u0633\u0627\u062E\u062A\u0627\u0631 \u0645\u0642\u0627\u0644\u0647"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-student-pro",
      name: "\u067E\u0631\u0648 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC (\u067E\u0627\u06CC\u0627\u0646\u200C\u0646\u0627\u0645\u0647)",
      badgeLabel: "\u067E\u0631\u0648 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC",
      tierCode: "pro",
      targetAudience: "student",
      description: "\u062A\u0639\u0631\u0641\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC \u0648\u06CC\u0698\u0647 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u0627\u0646 \u06A9\u0627\u0631\u0634\u0646\u0627\u0633\u06CC\u060C \u0627\u0631\u0634\u062F \u0648 \u062F\u06A9\u062A\u0631\u06CC \u0628\u0631\u0627\u06CC \u062A\u062F\u0648\u06CC\u0646 \u067E\u0627\u06CC\u0627\u0646\u200C\u0646\u0627\u0645\u0647 \u0648 \u0645\u0642\u0627\u0644\u0647 \u06A9\u0644\u0627\u0633\u06CC",
      priceToman: 19e4,
      billingCycle: "monthly",
      dailyTokenLimit: 25e4,
      dailyRequestLimit: 300,
      allowedPowerRank: 4,
      maxLibraries: 10,
      maxActiveSkills: 7,
      maxSnapshotsPerChat: 25,
      recommended: true,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F2\u06F5\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F3\u06F0\u06F0 \u067E\u06CC\u0627\u0645 \u0631\u0648\u0632\u0627\u0646\u0647",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u06F1\u06F0 \u0645\u062F\u0644 \u062A\u062E\u0635\u0635\u06CC (\u0634\u0627\u0645\u0644 Sonnet-5.5\u060C Argon \u0648 GPT-6.2-Sol)",
        "\u0622\u067E\u0644\u0648\u062F \u0648 \u062A\u062D\u0644\u06CC\u0644 \u0645\u0633\u062A\u0642\u06CC\u0645 PDF\u060C Word (.docx) \u0648 \u062C\u062F\u0627\u0648\u0644 \u0627\u06A9\u0633\u0644",
        "\u062E\u0631\u0648\u062C\u06CC \u0627\u0633\u062A\u0646\u0627\u062F BibTeX / RIS \u0648 \u062A\u0627 \u06F1\u06F0 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u062A\u062E\u0635\u0635\u06CC"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-student-phd",
      name: "\u067E\u0698\u0648\u0647\u0634\u06CC \u062F\u06A9\u062A\u0631\u06CC \u0648 ISI",
      badgeLabel: "\u067E\u0698\u0648\u0647\u0634\u06CC \u062F\u06A9\u062A\u0631\u06CC",
      tierCode: "elite",
      targetAudience: "student",
      description: "\u0638\u0631\u0641\u06CC\u062A \u06A9\u0627\u0645\u0644 \u0628\u0631\u0627\u06CC \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u0627\u0646 \u062F\u06A9\u062A\u0631\u06CC\u060C \u0646\u06AF\u0627\u0631\u0634 \u0645\u0642\u0627\u0644\u0627\u062A \u0628\u06CC\u0646\u200C\u0627\u0644\u0645\u0644\u0644\u06CC Q1 \u0648 \u0634\u0628\u06CC\u0647\u200C\u0633\u0627\u0632\u06CC \u062F\u0627\u0648\u0631\u06CC \u0633\u062E\u062A\u200C\u06AF\u06CC\u0631\u0627\u0646\u0647",
      priceToman: 36e4,
      billingCycle: "monthly",
      dailyTokenLimit: 5e5,
      dailyRequestLimit: 500,
      allowedPowerRank: 5,
      maxLibraries: 25,
      maxActiveSkills: 20,
      maxSnapshotsPerChat: 100,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F5\u06F0\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F5\u06F0\u06F0 \u062F\u0631\u062E\u0648\u0627\u0633\u062A",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u06A9\u0627\u0645\u0644 \u0628\u0647 \u062A\u0645\u0627\u0645 \u06F1\u06F2 \u0645\u062F\u0644 (\u0634\u0627\u0645\u0644 Claude Opus-5.5 \u0648 GPT-6.3-Astra)",
        "\u062F\u0633\u062A\u06CC\u0627\u0631 \u062F\u0627\u0648\u0631\u06CC \u0647\u0645\u062A\u0627\u06CC AI\u060C \u0646\u06AF\u0627\u0631\u0634 \u0628\u062E\u0634\u200C\u0628\u0647\u200C\u0628\u062E\u0634 \u0648 \u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u0644\u062D\u0646 \u0622\u06A9\u0627\u062F\u0645\u06CC\u06A9",
        "\u062D\u062F\u0627\u06A9\u062B\u0631 \u06F2\u06F5 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647\u060C \u06F2\u06F0 \u0645\u0647\u0627\u0631\u062A \u0641\u0639\u0627\u0644 \u0648 \u0628\u0627\u06CC\u06AF\u0627\u0646\u06CC \u06AF\u0633\u062A\u0631\u062F\u0647 \u0646\u0633\u062E\u0647\u200C\u0647\u0627"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-researcher-free",
      name: "\u067E\u0698\u0648\u0647\u0634\u06AF\u0631 \u067E\u0627\u06CC\u0647",
      badgeLabel: "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646",
      tierCode: "free",
      targetAudience: "researcher",
      description: "\u0646\u0642\u0637\u0647 \u0634\u0631\u0648\u0639 \u0648\u06CC\u0698\u0647 \u0627\u0639\u0636\u0627\u06CC \u0647\u06CC\u0626\u062A \u0639\u0644\u0645\u06CC \u0648 \u067E\u0698\u0648\u0647\u0634\u06AF\u0631\u0627\u0646 \u0628\u0631\u0627\u06CC \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u0633\u0631\u06CC\u0639 \u0648 \u0648\u06CC\u0631\u0627\u0633\u062A\u0627\u0631\u06CC \u0627\u0648\u0644\u06CC\u0647",
      priceToman: 0,
      billingCycle: "monthly",
      dailyTokenLimit: 8e4,
      dailyRequestLimit: 120,
      allowedPowerRank: 3,
      maxLibraries: 3,
      maxActiveSkills: 4,
      maxSnapshotsPerChat: 5,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F8\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F1\u06F2\u06F0 \u067E\u06CC\u0627\u0645 \u062A\u062D\u0644\u06CC\u0644\u06CC (\u0628\u06CC\u0634 \u0627\u0632 \u067E\u0627\u06CC\u0647 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC)",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u06F7 \u0645\u062F\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u0648 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC (\u062A\u0627 \u0633\u0637\u062D \u0645\u062A\u0648\u0633\u0637 \u06F2.\u06F0)",
        "\u0627\u0639\u062A\u0628\u0627\u0631\u0633\u0646\u062C\u06CC \u0622\u0646\u0644\u0627\u06CC\u0646 DOI \u062F\u0631 \u067E\u0627\u06CC\u06AF\u0627\u0647 CrossRef \u0648 \u0628\u0631\u0631\u0633\u06CC \u0633\u0628\u06A9 \u0646\u06AF\u0627\u0631\u0634",
        "\u062D\u062F\u0627\u06A9\u062B\u0631 \u06F3 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u067E\u0631\u0648\u0698\u0647\u200C\u0627\u06CC \u0648 \u06F4 \u0645\u0647\u0627\u0631\u062A \u0641\u0639\u0627\u0644 \u0647\u0645\u200C\u0632\u0645\u0627\u0646"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-researcher-pro",
      name: "\u067E\u0698\u0648\u0647\u0634\u06AF\u0631 Q1",
      badgeLabel: "\u067E\u0698\u0648\u0647\u0634\u06AF\u0631 Q1",
      tierCode: "pro",
      targetAudience: "researcher",
      description: "\u0637\u0631\u0627\u062D\u06CC\u200C\u0634\u062F\u0647 \u0628\u0631\u0627\u06CC \u0646\u0648\u06CC\u0633\u0646\u062F\u06AF\u0627\u0646 \u0645\u0642\u0627\u0644\u0627\u062A Q1/ISI\u060C \u067E\u0627\u0633\u062E\u200C\u06AF\u0648\u06CC\u06CC \u0628\u0647 \u062F\u0627\u0648\u0631\u0627\u0646 \u0648 \u062A\u062D\u0644\u06CC\u0644 \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0686\u0646\u062F\u0631\u0634\u062A\u0647\u200C\u0627\u06CC",
      priceToman: 59e4,
      billingCycle: "monthly",
      dailyTokenLimit: 65e4,
      dailyRequestLimit: 650,
      allowedPowerRank: 5,
      maxLibraries: 50,
      maxActiveSkills: 25,
      maxSnapshotsPerChat: 150,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F6\u06F5\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F6\u06F5\u06F0 \u062F\u0631\u062E\u0648\u0627\u0633\u062A",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0645\u0631\u062C\u0639 \u0645\u062C\u0627\u0632 \u062F\u0631 \u0633\u0642\u0641 \u0628\u0648\u062F\u062C\u0647 \u0627\u0632 \u062C\u0645\u0644\u0647 Opus-5.5 \u0648 GPT-6.3-Astra",
        "\u0645\u0627\u0698\u0648\u0644 \u0634\u0628\u06CC\u0647\u200C\u0633\u0627\u0632\u06CC \u062F\u0627\u0648\u0631 #2 \u0648 \u062A\u062F\u0648\u06CC\u0646 \u0646\u0627\u0645\u0647 \u067E\u0627\u0633\u062E \u0628\u0647 \u062F\u0627\u0648\u0631\u0627\u0646 (Response Letter)",
        "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0648\u0633\u062A\u200C\u0647\u0627\u06CC \u062D\u062C\u06CC\u0645 PDF \u0648 \u0627\u06A9\u0633\u0644 \u0628\u0627 \u06F5\u06F0 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u062A\u062E\u0635\u0635\u06CC"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-faculty-elite",
      name: "\u0648\u06CC\u0698\u0647 \u0647\u06CC\u0626\u062A \u0639\u0644\u0645\u06CC \u0648 \u0633\u0631\u062F\u0628\u06CC\u0631",
      badgeLabel: "\u0647\u06CC\u0626\u062A \u0639\u0644\u0645\u06CC",
      tierCode: "elite",
      targetAudience: "researcher",
      description: "\u0628\u0627\u0644\u0627\u062A\u0631\u06CC\u0646 \u0633\u0637\u062D \u0627\u0646\u0641\u0631\u0627\u062F\u06CC \u0628\u0631\u0627\u06CC \u0627\u0633\u0627\u062A\u06CC\u062F \u0631\u0627\u0647\u0646\u0645\u0627\u060C \u0633\u0631\u062F\u0628\u06CC\u0631\u0627\u0646 \u0645\u062C\u0644\u0627\u062A \u0648 \u067E\u0631\u0648\u0698\u0647\u200C\u0647\u0627\u06CC \u06AF\u0631\u0646\u062A \u0648 \u062F\u0627\u0648\u0631\u06CC \u0647\u0645\u200C\u0632\u0645\u0627\u0646",
      priceToman: 98e4,
      billingCycle: "monthly",
      dailyTokenLimit: 12e5,
      dailyRequestLimit: 1200,
      allowedPowerRank: 5,
      maxLibraries: 100,
      maxActiveSkills: 50,
      maxSnapshotsPerChat: 300,
      recommended: true,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F1\u066C\u06F2\u06F0\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F1\u066C\u06F2\u06F0\u06F0 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0628\u0627 \u0627\u0648\u0644\u0648\u06CC\u062A \u0635\u0641",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u06A9\u0627\u0645\u0644 \u0628\u0647 \u062A\u0645\u0627\u0645 \u06F1\u06F2 \u0645\u062F\u0644 \u062A\u062D\u0644\u06CC\u0644\u06CC \u0648 \u062F\u0627\u0648\u0631\u06CC \u0641\u0648\u0642\u200C\u067E\u06CC\u0634\u0631\u0641\u062A\u0647 (\u0633\u0637\u062D \u06F4.\u06F0)",
        "\u0627\u0628\u0632\u0627\u0631\u0647\u0627\u06CC \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u067E\u0627\u06CC\u0627\u0646\u200C\u0646\u0627\u0645\u0647 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u0627\u0646\u060C \u06AF\u0631\u0646\u062A\u200C\u0646\u0648\u06CC\u0633\u06CC \u0648 \u0645\u0645\u06CC\u0632\u06CC \u0645\u062C\u0644\u0627\u062A",
        "\u06F1\u06F0\u06F0 \u06A9\u062A\u0627\u0628\u062E\u0627\u0646\u0647 \u067E\u0698\u0648\u0647\u0634\u06CC \u0648 \u0630\u062E\u06CC\u0631\u0647 \u06AF\u0633\u062A\u0631\u062F\u0647 \u062A\u0627\u0631\u06CC\u062E\u0686\u0647 \u0646\u0633\u062E\u0647\u200C\u0647\u0627"
      ],
      active: true,
      createdAt: baseDate
    },
    {
      id: "plan-institution-lab",
      name: "\u0622\u0632\u0645\u0627\u06CC\u0634\u06AF\u0627\u0647 \u0648 \u06AF\u0631\u0648\u0647 \u067E\u0698\u0648\u0647\u0634\u06CC",
      badgeLabel: "\u06AF\u0631\u0648\u0647 \u067E\u0698\u0648\u0647\u0634\u06CC",
      tierCode: "team",
      targetAudience: "institution",
      description: "\u0633\u0647\u0645\u06CC\u0647 \u0633\u0627\u0632\u0645\u0627\u0646\u06CC \u0633\u0647\u200C\u0645\u0627\u0647\u0647 \u0628\u0627 \u0638\u0631\u0641\u06CC\u062A \u0628\u0627\u0644\u0627 \u0648\u06CC\u0698\u0647 \u0647\u0633\u062A\u0647\u200C\u0647\u0627\u06CC \u067E\u0698\u0648\u0647\u0634\u06CC\u060C \u062F\u067E\u0627\u0631\u062A\u0645\u0627\u0646\u200C\u0647\u0627 \u0648 \u062A\u06CC\u0645\u200C\u0647\u0627\u06CC \u0646\u0648\u06CC\u0633\u0646\u062F\u06AF\u06CC",
      priceToman: 149e4,
      billingCycle: "quarterly",
      dailyTokenLimit: 18e5,
      dailyRequestLimit: 1800,
      allowedPowerRank: 5,
      maxLibraries: 200,
      maxActiveSkills: 100,
      maxSnapshotsPerChat: 500,
      features: [
        "\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u06F1\u066C\u06F8\u06F0\u06F0\u066C\u06F0\u06F0\u06F0 \u062A\u0648\u06A9\u0646 \u0648 \u06F1\u066C\u06F8\u06F0\u06F0 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u062F\u0631 \u062F\u0648\u0631\u0647 \u0641\u0635\u0644\u06CC",
        "\u0635\u062F\u0648\u0631 \u0641\u0627\u06A9\u062A\u0648\u0631 \u0631\u0633\u0645\u06CC \u0633\u0627\u0632\u0645\u0627\u0646\u06CC \u062C\u0647\u062A \u0627\u0631\u0627\u0626\u0647 \u0628\u0647 \u0645\u0639\u0627\u0648\u0646\u062A \u067E\u0698\u0648\u0647\u0634\u06CC \u062F\u0627\u0646\u0634\u06AF\u0627\u0647",
        "\u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0645\u062C\u0627\u0632\u060C \u0642\u0627\u0644\u0628\u200C\u0647\u0627\u06CC \u0645\u062C\u0644\u0627\u062A \u0648 \u0645\u0647\u0627\u0631\u062A\u200C\u0647\u0627 \u062F\u0631 \u0633\u0642\u0641 \u0628\u0648\u062F\u062C\u0647 \u0648 \u0633\u0647\u0645\u06CC\u0647"
      ],
      active: true,
      createdAt: baseDate
    }
  ];
}
function defaultProviders() {
  const now = (/* @__PURE__ */ new Date("2026-01-01T00:00:00.000Z")).toISOString();
  return [
    {
      id: "gapgpt",
      name: "GapGPT Gateway",
      label: "\u062F\u0631\u06AF\u0627\u0647 \u06CC\u06A9\u067E\u0627\u0631\u0686\u0647 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC",
      baseUrl: GAPGPT_BASE_URL,
      enabled: true,
      isDefault: true,
      priority: 1,
      notes: "\u06A9\u0644\u06CC\u062F API \u0627\u06CC\u0646 \u062F\u0631\u06AF\u0627\u0647 \u0628\u0631\u0627\u06CC \u062F\u0633\u062A\u0631\u0633\u06CC \u06CC\u06A9\u067E\u0627\u0631\u0686\u0647 \u0628\u0647 \u062A\u0645\u0627\u0645 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u062F\u0631 \u062E\u0632\u0627\u0646\u0647 \u0627\u0645\u0646 \u0633\u0631\u0648\u0631 \u0646\u06AF\u0647\u062F\u0627\u0631\u06CC \u0645\u06CC\u200C\u0634\u0648\u062F \u06CC\u0627 \u0627\u0632 \u0645\u062A\u063A\u06CC\u0631 \u0645\u062D\u06CC\u0637\u06CC GAPGPT_API_KEY \u062E\u0648\u0627\u0646\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F.",
      updatedAt: now
    }
  ];
}
function defaultGateways() {
  const now = (/* @__PURE__ */ new Date("2026-01-01T00:00:00.000Z")).toISOString();
  return [
    {
      id: "zarinpal",
      name: "\u0632\u0631\u06CC\u0646\u200C\u067E\u0627\u0644 (ZarinPal)",
      enabled: true,
      sandbox: true,
      callbackPath: "/api/payments/callback/zarinpal",
      commissionPct: 1,
      minAmountToman: 1e4,
      notes: "\u062F\u0631\u06AF\u0627\u0647 \u0634\u062A\u0627\u0628\u06CC \u067E\u06CC\u0634\u200C\u0641\u0631\u0636 \u0628\u0631\u0627\u06CC \u067E\u0631\u062F\u0627\u062E\u062A \u0627\u0634\u062A\u0631\u0627\u06A9\u200C\u0647\u0627\u06CC \u0631\u06CC\u0627\u0644\u06CC/\u062A\u0648\u0645\u0627\u0646\u06CC.",
      updatedAt: now
    },
    {
      id: "zibal",
      name: "\u0632\u06CC\u0628\u0627\u0644 (Zibal)",
      enabled: false,
      sandbox: true,
      callbackPath: "/api/payments/callback/zibal",
      commissionPct: 1,
      minAmountToman: 1e4,
      notes: "\u062F\u0631\u06AF\u0627\u0647 \u067E\u0631\u062F\u0627\u062E\u062A \u0622\u0646\u0644\u0627\u06CC\u0646 \u0634\u062A\u0627\u0628\u06CC \u0628\u0627 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0627\u0632 \u062A\u0633\u0648\u06CC\u0647 \u0633\u0631\u06CC\u0639.",
      updatedAt: now
    },
    {
      id: "idpay",
      name: "\u0622\u06CC\u062F\u06CC\u200C\u067E\u06CC (IDPay)",
      enabled: false,
      sandbox: true,
      callbackPath: "/api/payments/callback/idpay",
      commissionPct: 1,
      minAmountToman: 1e4,
      notes: "\u062F\u0631\u06AF\u0627\u0647 \u067E\u0631\u062F\u0627\u062E\u062A \u0645\u0646\u0627\u0633\u0628 \u067E\u0630\u06CC\u0631\u0646\u062F\u0647\u200C\u0647\u0627\u06CC \u062D\u0642\u06CC\u0642\u06CC \u0648 \u062D\u0642\u0648\u0642\u06CC.",
      updatedAt: now
    },
    {
      id: "payping",
      name: "\u067E\u06CC\u200C\u067E\u06CC\u0646\u06AF (PayPing)",
      enabled: false,
      sandbox: true,
      callbackPath: "/api/payments/callback/payping",
      commissionPct: 1,
      minAmountToman: 1e4,
      notes: "\u0644\u06CC\u0646\u06A9 \u067E\u0631\u062F\u0627\u062E\u062A \u0633\u0631\u06CC\u0639 \u0628\u0631\u0627\u06CC \u0641\u0627\u06A9\u062A\u0648\u0631\u0647\u0627\u06CC \u0633\u0627\u0632\u0645\u0627\u0646\u06CC.",
      updatedAt: now
    },
    {
      id: "stripe",
      name: "Stripe (\u0628\u06CC\u0646\u200C\u0627\u0644\u0645\u0644\u0644\u06CC)",
      enabled: false,
      sandbox: true,
      callbackPath: "/api/payments/callback/stripe",
      commissionPct: 2.9,
      minAmountToman: 5e4,
      notes: "\u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0627\u0632 \u067E\u0631\u062F\u0627\u062E\u062A\u200C\u0647\u0627\u06CC \u0627\u0631\u0632\u06CC \u0628\u06CC\u0646\u200C\u0627\u0644\u0645\u0644\u0644\u06CC \u067E\u0698\u0648\u0647\u0634\u06AF\u0631\u0627\u0646 \u062E\u0627\u0631\u062C \u0627\u0632 \u06A9\u0634\u0648\u0631.",
      updatedAt: now
    }
  ];
}
var PLANS_CATALOG_VERSION = 2;
function defaultAdminConfig() {
  return {
    plansCatalogVersion: PLANS_CATALOG_VERSION,
    platform: defaultPlatformSettings(),
    plans: defaultPlans(),
    subscriptions: [],
    purchases: [],
    providers: defaultProviders(),
    gateways: defaultGateways(),
    alerts: []
  };
}
function mergeCatalogV2(existingPlans, v2Defaults) {
  if (!Array.isArray(existingPlans) || existingPlans.length === 0) {
    return v2Defaults;
  }
  const v2ById = new Map(v2Defaults.map((p) => [p.id, p]));
  const existingIds = new Set(existingPlans.map((p) => p.id));
  const customPlans = existingPlans.filter((p) => !v2ById.has(p.id));
  const existingMap = new Map(existingPlans.map((p) => [p.id, p]));
  const upgradedDefaults = v2Defaults.map((def) => {
    const prev = existingMap.get(def.id);
    if (!prev) return def;
    return {
      ...def,
      active: typeof prev.active === "boolean" ? prev.active : def.active
    };
  });
  return [...upgradedDefaults, ...customPlans.filter((c) => !existingIds.has(c.id) || !v2ById.has(c.id))];
}
function readAdminConfig() {
  assertConfinedFile2(ADMIN_CONFIG_FILE);
  const defaults = defaultAdminConfig();
  try {
    if (!fs3.existsSync(ADMIN_CONFIG_FILE)) return defaults;
    const raw = JSON.parse(fs3.readFileSync(ADMIN_CONFIG_FILE, "utf8"));
    const rawPlatform = raw.platform || {};
    const platform = {
      ...defaults.platform,
      ...rawPlatform,
      disabledModels: Array.isArray(rawPlatform.disabledModels) ? rawPlatform.disabledModels.filter((m) => KNOWN_MODEL_IDS.includes(m)) : [],
      modelMultipliers: rawPlatform.modelMultipliers && typeof rawPlatform.modelMultipliers === "object" ? rawPlatform.modelMultipliers : {}
    };
    const plans = raw.plansCatalogVersion === PLANS_CATALOG_VERSION && Array.isArray(raw.plans) && raw.plans.length > 0 ? raw.plans : mergeCatalogV2(raw.plans, defaults.plans);
    return {
      plansCatalogVersion: PLANS_CATALOG_VERSION,
      platform,
      plans,
      subscriptions: Array.isArray(raw.subscriptions) ? raw.subscriptions : [],
      purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
      providers: (() => {
        const defGapgpt = defaults.providers[0];
        const existingGapgpt = Array.isArray(raw.providers) ? raw.providers.find((p) => p.id === "gapgpt") : void 0;
        if (!existingGapgpt) return defaults.providers;
        return [
          {
            ...defGapgpt,
            ...existingGapgpt,
            baseUrl: existingGapgpt.baseUrl?.replace(/\/+$/, "") === "https://api.gapgpt.app/v1" ? GAPGPT_BASE_URL : existingGapgpt.baseUrl || GAPGPT_BASE_URL,
            id: "gapgpt",
            isDefault: true,
            priority: 1
          }
        ];
      })(),
      gateways: Array.isArray(raw.gateways) && raw.gateways.length > 0 ? raw.gateways : defaults.gateways,
      alerts: Array.isArray(raw.alerts) ? raw.alerts : []
    };
  } catch {
    return defaults;
  }
}
function writeAdminConfig(next) {
  writeAtomic(ADMIN_CONFIG_FILE, next);
}
function readSecretsStore() {
  assertConfinedFile2(ADMIN_SECRETS_FILE);
  try {
    if (!fs3.existsSync(ADMIN_SECRETS_FILE)) {
      return { providers: {}, gateways: {} };
    }
    const raw = JSON.parse(fs3.readFileSync(ADMIN_SECRETS_FILE, "utf8"));
    return {
      providers: raw.providers && typeof raw.providers === "object" ? raw.providers : {},
      gateways: raw.gateways && typeof raw.gateways === "object" ? raw.gateways : {}
    };
  } catch {
    return { providers: {}, gateways: {} };
  }
}
function writeSecretsStore(next) {
  writeAtomic(ADMIN_SECRETS_FILE, next);
}
function getEnvProviderKey(id) {
  if (id === "gapgpt") {
    return process.env.GAPGPT_API_KEY?.trim() || "";
  }
  return "";
}
function getEnvGatewaySecrets(id) {
  switch (id) {
    case "zarinpal":
      return {
        merchant: process.env.ZARINPAL_MERCHANT_ID?.trim() || "",
        webhook: process.env.ZARINPAL_WEBHOOK_SECRET?.trim() || ""
      };
    case "zibal":
      return {
        merchant: process.env.ZIBAL_MERCHANT_ID?.trim() || "",
        webhook: process.env.ZIBAL_WEBHOOK_SECRET?.trim() || ""
      };
    case "idpay":
      return {
        merchant: process.env.IDPAY_API_KEY?.trim() || "",
        webhook: process.env.IDPAY_WEBHOOK_SECRET?.trim() || ""
      };
    case "payping":
      return {
        merchant: process.env.PAYPING_TOKEN?.trim() || "",
        webhook: process.env.PAYPING_WEBHOOK_SECRET?.trim() || ""
      };
    case "stripe":
      return {
        merchant: process.env.STRIPE_SECRET_KEY?.trim() || "",
        webhook: process.env.STRIPE_WEBHOOK_SECRET?.trim() || ""
      };
  }
}
function readProviderVaultKey(secrets, id) {
  const encrypted = secrets.providers[id];
  return encrypted ? decryptSecret(encrypted) : null;
}
function getGapGptApiKey() {
  return readProviderVaultKey(readSecretsStore(), "gapgpt") || getEnvProviderKey("gapgpt");
}
function getChatProvidersPublic() {
  const cfg = readAdminConfig();
  const secrets = readSecretsStore();
  return cfg.providers.slice().sort((a, b) => a.priority - b.priority).map((p) => {
    const vaultPlain = readProviderVaultKey(secrets, p.id);
    const envPlain = getEnvProviderKey(p.id);
    const effectivePlain = vaultPlain || envPlain || "";
    const secretSource = vaultPlain ? "vault" : envPlain ? "env" : "none";
    return {
      ...p,
      hasSecret: Boolean(effectivePlain),
      secretMasked: maskSecretValue(effectivePlain),
      secretSource
    };
  });
}
function getPaymentGatewaysPublic() {
  const cfg = readAdminConfig();
  const secrets = readSecretsStore();
  return cfg.gateways.map((g) => {
    const vaultGw = secrets.gateways[g.id] || {};
    const vaultMerchant = vaultGw.merchant ? decryptSecret(vaultGw.merchant) : null;
    const vaultWebhook = vaultGw.webhook ? decryptSecret(vaultGw.webhook) : null;
    const envGw = getEnvGatewaySecrets(g.id);
    const effectiveMerchant = vaultMerchant || envGw.merchant || "";
    const effectiveWebhook = vaultWebhook || envGw.webhook || "";
    const secretSource = vaultMerchant || vaultWebhook ? "vault" : envGw.merchant || envGw.webhook ? "env" : "none";
    return {
      ...g,
      hasMerchantSecret: Boolean(effectiveMerchant),
      merchantMasked: maskSecretValue(effectiveMerchant),
      hasWebhookSecret: Boolean(effectiveWebhook),
      webhookMasked: maskSecretValue(effectiveWebhook),
      secretSource
    };
  });
}
function updatePlatformControlSettings(patch) {
  const cfg = readAdminConfig();
  const cur = cfg.platform;
  const nextMultipliers = { ...cur.modelMultipliers };
  if (patch.modelMultipliers && typeof patch.modelMultipliers === "object") {
    for (const [k, v] of Object.entries(patch.modelMultipliers)) {
      if (!KNOWN_MODEL_IDS.includes(k)) continue;
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0.25 && num <= 10) {
        nextMultipliers[k] = Math.round(num * 100) / 100;
      }
    }
  }
  const next = {
    maintenanceMode: typeof patch.maintenanceMode === "boolean" ? patch.maintenanceMode : cur.maintenanceMode,
    maintenanceMessage: typeof patch.maintenanceMessage === "string" && patch.maintenanceMessage.trim() ? patch.maintenanceMessage.trim().slice(0, 400) : cur.maintenanceMessage,
    allowRegistration: typeof patch.allowRegistration === "boolean" ? patch.allowRegistration : cur.allowRegistration,
    requireLegalAcceptance: typeof patch.requireLegalAcceptance === "boolean" ? patch.requireLegalAcceptance : cur.requireLegalAcceptance,
    defaultAccountQuotaTokens: typeof patch.defaultAccountQuotaTokens === "number" && Number.isFinite(patch.defaultAccountQuotaTokens) ? Math.max(1e3, Math.min(5e7, Math.floor(patch.defaultAccountQuotaTokens))) : cur.defaultAccountQuotaTokens,
    defaultAccountQuotaRequests: typeof patch.defaultAccountQuotaRequests === "number" && Number.isFinite(patch.defaultAccountQuotaRequests) ? Math.max(1, Math.min(1e5, Math.floor(patch.defaultAccountQuotaRequests))) : cur.defaultAccountQuotaRequests,
    quotaWarningThresholdPct: typeof patch.quotaWarningThresholdPct === "number" && Number.isFinite(patch.quotaWarningThresholdPct) ? Math.max(10, Math.min(99, Math.floor(patch.quotaWarningThresholdPct))) : cur.quotaWarningThresholdPct,
    autoAlertQuotaWarning: typeof patch.autoAlertQuotaWarning === "boolean" ? patch.autoAlertQuotaWarning : cur.autoAlertQuotaWarning,
    vatPercentage: typeof patch.vatPercentage === "number" && Number.isFinite(patch.vatPercentage) ? Math.max(0, Math.min(50, Math.round(patch.vatPercentage * 10) / 10)) : cur.vatPercentage,
    invoicePrefix: typeof patch.invoicePrefix === "string" && patch.invoicePrefix.trim() ? patch.invoicePrefix.trim().slice(0, 20) : cur.invoicePrefix,
    disabledModels: Array.isArray(patch.disabledModels) ? patch.disabledModels.filter((m) => KNOWN_MODEL_IDS.includes(m)) : cur.disabledModels,
    modelMultipliers: nextMultipliers
  };
  writeAdminConfig({ ...cfg, platform: next });
  return next;
}
function getPublicPlatformConfig() {
  const cfg = readAdminConfig();
  return {
    maintenanceMode: cfg.platform.maintenanceMode,
    maintenanceMessage: cfg.platform.maintenanceMessage,
    allowRegistration: cfg.platform.allowRegistration,
    disabledModels: cfg.platform.disabledModels,
    modelMultipliers: cfg.platform.modelMultipliers,
    quotaWarningThresholdPct: cfg.platform.quotaWarningThresholdPct,
    plans: cfg.plans.filter((p) => p.active)
  };
}
function isModelDisabledByAdmin(modelId) {
  const cfg = readAdminConfig();
  return cfg.platform.disabledModels.includes(modelId);
}
function getEffectiveModelMultiplier(modelId, clientFallback) {
  const cfg = readAdminConfig();
  const override = cfg.platform.modelMultipliers[modelId];
  if (typeof override === "number" && Number.isFinite(override) && override > 0) {
    return override;
  }
  return Number.isFinite(clientFallback) && clientFallback > 0 && clientFallback <= 10 ? clientFallback : 1;
}
function resolveActiveSubscriptionForUser(userId, subscriptions, plans, nowMs = Date.now()) {
  const cfg = subscriptions && plans ? null : readAdminConfig();
  const subList = subscriptions || cfg.subscriptions;
  const planList = plans || cfg.plans;
  const sub = subList.find((s) => s.userId === userId) || null;
  if (!sub) return { subscription: null, plan: null };
  if (sub.status !== "active" && sub.status !== "trial") {
    return { subscription: sub, plan: null };
  }
  const exp = new Date(sub.expiresAt).getTime();
  if (Number.isFinite(exp) && exp < nowMs) {
    return { subscription: { ...sub, status: "expired" }, plan: null };
  }
  const plan = planList.find((p) => p.id === sub.planId) || null;
  return { subscription: sub, plan };
}
function resolveDefaultFreePlanForAccountType(accountType, plans) {
  const list = plans || readAdminConfig().plans;
  const preferredId = accountType === "researcher" ? "plan-researcher-free" : "plan-student-free";
  return list.find((p) => p.id === preferredId && p.active) || list.find((p) => p.targetAudience === (accountType || "student") && p.priceToman <= 0 && p.active) || list.find((p) => p.priceToman <= 0 && p.active) || null;
}
function resolveUserSubscriptionSummary(user) {
  if (user.role === "admin") {
    return {
      planId: "admin-unlimited",
      planName: "\u062F\u0633\u062A\u0631\u0633\u06CC \u06A9\u0627\u0645\u0644 \u0645\u062F\u06CC\u0631\u06CC\u062A",
      badgeLabel: "\u0645\u062F\u06CC\u0631\u06CC\u062A \u06A9\u0644",
      isFree: false,
      status: "active",
      allowedPowerRank: 5,
      dailyTokenLimit: 1e6,
      dailyRequestLimit: 1e3
    };
  }
  const cfg = readAdminConfig();
  const { subscription, plan } = resolveActiveSubscriptionForUser(
    user.id,
    cfg.subscriptions,
    cfg.plans
  );
  if (plan) {
    const isFree = plan.priceToman <= 0;
    return {
      planId: plan.id,
      planName: plan.name,
      badgeLabel: isFree ? "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646" : plan.badgeLabel?.trim() || plan.name,
      isFree,
      status: subscription?.status || "active",
      allowedPowerRank: plan.allowedPowerRank,
      dailyTokenLimit: plan.dailyTokenLimit,
      dailyRequestLimit: plan.dailyRequestLimit,
      expiresAt: subscription?.expiresAt
    };
  }
  const freePlan = resolveDefaultFreePlanForAccountType(user.accountType, cfg.plans);
  if (freePlan) {
    return {
      planId: freePlan.id,
      planName: freePlan.name,
      badgeLabel: "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646",
      isFree: true,
      status: subscription?.status === "expired" ? "expired" : "active",
      allowedPowerRank: freePlan.allowedPowerRank,
      dailyTokenLimit: freePlan.dailyTokenLimit,
      dailyRequestLimit: freePlan.dailyRequestLimit
    };
  }
  const isResearcher = user.accountType === "researcher";
  return {
    planId: isResearcher ? "plan-researcher-free" : "plan-student-free",
    planName: isResearcher ? "\u067E\u0698\u0648\u0647\u0634\u06AF\u0631 \u067E\u0627\u06CC\u0647" : "\u067E\u0627\u06CC\u0647 \u062F\u0627\u0646\u0634\u062C\u0648\u06CC\u06CC",
    badgeLabel: "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646",
    isFree: true,
    status: "active",
    allowedPowerRank: 3,
    dailyTokenLimit: isResearcher ? 8e4 : 6e4,
    dailyRequestLimit: isResearcher ? 120 : 100
  };
}
function upsertPlan(input) {
  const cfg = readAdminConfig();
  const cleanName = String(input.name || "").trim().slice(0, 80);
  if (cleanName.length < 2) {
    return { ok: false, error: "\u0646\u0627\u0645 \u067E\u0644\u0646 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0628\u0627\u06CC\u062F \u062D\u062F\u0627\u0642\u0644 \u06F2 \u0646\u0648\u06CC\u0633\u0647 \u0628\u0627\u0634\u062F." };
  }
  const priceToman = Math.max(0, Math.min(5e8, Math.floor(Number(input.priceToman) || 0)));
  const dailyTokenLimit = Math.max(
    1e3,
    Math.min(5e7, Math.floor(Number(input.dailyTokenLimit) || 6e4))
  );
  const dailyRequestLimit = Math.max(
    1,
    Math.min(1e5, Math.floor(Number(input.dailyRequestLimit) || 100))
  );
  const rawRank = Number(input.allowedPowerRank) || 5;
  const allowedPowerRank = [1, 2, 3, 4, 5].includes(rawRank) ? rawRank : 5;
  const targetAudience = input.targetAudience === "researcher" || input.targetAudience === "institution" ? input.targetAudience : "student";
  const billingCycle = input.billingCycle === "quarterly" || input.billingCycle === "yearly" ? input.billingCycle : "monthly";
  const features = Array.isArray(input.features) ? input.features.map((f) => String(f).trim().slice(0, 120)).filter(Boolean).slice(0, 10) : [];
  const badgeLabel = typeof input.badgeLabel === "string" && input.badgeLabel.trim() ? input.badgeLabel.trim().slice(0, 40) : priceToman <= 0 ? "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0631\u0627\u06CC\u06AF\u0627\u0646" : cleanName;
  const existingIdx = input.id ? cfg.plans.findIndex((p) => p.id === input.id) : -1;
  if (existingIdx !== -1) {
    const prev = cfg.plans[existingIdx];
    const updated = {
      ...prev,
      name: cleanName,
      badgeLabel,
      tierCode: input.tierCode || prev.tierCode,
      targetAudience,
      description: String(input.description || "").trim().slice(0, 260),
      priceToman,
      billingCycle,
      dailyTokenLimit,
      dailyRequestLimit,
      allowedPowerRank,
      maxLibraries: typeof input.maxLibraries === "number" && Number.isFinite(input.maxLibraries) ? Math.max(1, Math.floor(input.maxLibraries)) : prev.maxLibraries,
      maxActiveSkills: typeof input.maxActiveSkills === "number" && Number.isFinite(input.maxActiveSkills) ? Math.max(1, Math.floor(input.maxActiveSkills)) : prev.maxActiveSkills,
      maxSnapshotsPerChat: typeof input.maxSnapshotsPerChat === "number" && Number.isFinite(input.maxSnapshotsPerChat) ? Math.max(1, Math.floor(input.maxSnapshotsPerChat)) : prev.maxSnapshotsPerChat,
      recommended: typeof input.recommended === "boolean" ? input.recommended : prev.recommended,
      features,
      active: typeof input.active === "boolean" ? input.active : prev.active
    };
    const nextPlans = [...cfg.plans];
    nextPlans[existingIdx] = updated;
    writeAdminConfig({ ...cfg, plansCatalogVersion: PLANS_CATALOG_VERSION, plans: nextPlans });
    return { ok: true, plan: updated };
  }
  const created = {
    id: `plan-${crypto3.randomBytes(4).toString("hex")}`,
    name: cleanName,
    badgeLabel,
    tierCode: input.tierCode,
    targetAudience,
    description: String(input.description || "").trim().slice(0, 260),
    priceToman,
    billingCycle,
    dailyTokenLimit,
    dailyRequestLimit,
    allowedPowerRank,
    maxLibraries: typeof input.maxLibraries === "number" && Number.isFinite(input.maxLibraries) ? Math.max(1, Math.floor(input.maxLibraries)) : void 0,
    maxActiveSkills: typeof input.maxActiveSkills === "number" && Number.isFinite(input.maxActiveSkills) ? Math.max(1, Math.floor(input.maxActiveSkills)) : void 0,
    maxSnapshotsPerChat: typeof input.maxSnapshotsPerChat === "number" && Number.isFinite(input.maxSnapshotsPerChat) ? Math.max(1, Math.floor(input.maxSnapshotsPerChat)) : void 0,
    recommended: Boolean(input.recommended),
    features,
    active: input.active !== false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  writeAdminConfig({ ...cfg, plansCatalogVersion: PLANS_CATALOG_VERSION, plans: [...cfg.plans, created] });
  return { ok: true, plan: created };
}
function deletePlanById(planId) {
  const cfg = readAdminConfig();
  if (cfg.plans.length <= 1) {
    return { ok: false, error: "\u062D\u062F\u0627\u0642\u0644 \u06CC\u06A9 \u067E\u0644\u0646 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0628\u0627\u06CC\u062F \u062F\u0631 \u0633\u06CC\u0633\u062A\u0645 \u0628\u0627\u0642\u06CC \u0628\u0645\u0627\u0646\u062F." };
  }
  const exists = cfg.plans.some((p) => p.id === planId);
  if (!exists) return { ok: false, error: "\u067E\u0644\u0646 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  writeAdminConfig({
    ...cfg,
    plansCatalogVersion: PLANS_CATALOG_VERSION,
    plans: cfg.plans.filter((p) => p.id !== planId)
  });
  return { ok: true };
}
function upsertUserSubscription(input) {
  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === input.planId);
  if (!plan) {
    return { ok: false, error: "\u067E\u0644\u0646 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  const now = /* @__PURE__ */ new Date();
  const defaultDays = plan.billingCycle === "yearly" ? 365 : plan.billingCycle === "quarterly" ? 90 : 30;
  const fallbackExpiry = new Date(now.getTime() + defaultDays * 86400 * 1e3).toISOString();
  const expiresAt = input.expiresAt && !Number.isNaN(new Date(input.expiresAt).getTime()) ? new Date(input.expiresAt).toISOString() : fallbackExpiry;
  const status = input.status === "expired" || input.status === "cancelled" || input.status === "trial" ? input.status : "active";
  const record = {
    userId: input.userId,
    planId: plan.id,
    planName: plan.name,
    status,
    startedAt: now.toISOString(),
    expiresAt,
    autoRenew: Boolean(input.autoRenew),
    note: typeof input.note === "string" ? input.note.trim().slice(0, 200) : void 0
  };
  const rest = cfg.subscriptions.filter((s) => s.userId !== input.userId);
  writeAdminConfig({ ...cfg, subscriptions: [record, ...rest] });
  return { ok: true, subscription: record };
}
function recordPurchase(input) {
  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === input.planId);
  if (!plan) {
    return { ok: false, error: "\u067E\u0644\u0646 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  const gateway = cfg.gateways.find((g) => g.id === input.gatewayId) || cfg.gateways[0];
  const amount = typeof input.amountToman === "number" && Number.isFinite(input.amountToman) && input.amountToman >= 0 ? Math.floor(input.amountToman) : plan.priceToman;
  const status = input.status === "pending" || input.status === "failed" || input.status === "refunded" ? input.status : "paid";
  const purchase = {
    id: `pur_${crypto3.randomBytes(6).toString("hex")}`,
    userId: input.userId,
    userName: String(input.userName || "\u06A9\u0627\u0631\u0628\u0631").slice(0, 80),
    userIdentifier: String(input.userIdentifier || input.userId).slice(0, 100),
    planId: plan.id,
    planName: plan.name,
    amountToman: amount,
    gatewayId: gateway?.id || "zarinpal",
    gatewayName: gateway?.name || "\u0632\u0631\u06CC\u0646\u200C\u067E\u0627\u0644",
    trackingCode: String(input.trackingCode || "").trim().slice(0, 40) || `${cfg.platform.invoicePrefix}-${crypto3.randomInt(1e5, 999999)}`,
    status,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    note: typeof input.note === "string" ? input.note.trim().slice(0, 200) : void 0
  };
  writeAdminConfig({ ...cfg, purchases: [purchase, ...cfg.purchases].slice(0, 2e3) });
  if (status === "paid") {
    upsertUserSubscription({
      userId: input.userId,
      planId: plan.id,
      status: "active",
      autoRenew: false,
      note: `\u062A\u0631\u0627\u06A9\u0646\u0634 ${purchase.trackingCode}`
    });
  }
  return { ok: true, purchase };
}
function updatePurchaseStatus(purchaseId, status, note) {
  const cfg = readAdminConfig();
  const idx = cfg.purchases.findIndex((p) => p.id === purchaseId);
  if (idx === -1) return { ok: false, error: "\u062A\u0631\u0627\u06A9\u0646\u0634 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  const next = {
    ...cfg.purchases[idx],
    status,
    ...typeof note === "string" ? { note: note.trim().slice(0, 200) } : {}
  };
  const updated = [...cfg.purchases];
  updated[idx] = next;
  writeAdminConfig({ ...cfg, purchases: updated });
  if (status === "paid") {
    upsertUserSubscription({
      userId: next.userId,
      planId: next.planId,
      status: "active",
      note: `\u062A\u0623\u06CC\u06CC\u062F \u062A\u0631\u0627\u06A9\u0646\u0634 ${next.trackingCode}`
    });
  }
  return { ok: true, purchase: next };
}
function isSupportedGapUrl(url) {
  const normalized = url.replace(/\/+$/, "");
  return normalized === GAPGPT_BASE_URL || normalized === `${GAPGPT_BASE_URL}/chat/completions`;
}
function updateChatApiProvider(providerId, patch) {
  if (providerId !== "gapgpt") {
    return { ok: false, error: "\u062A\u0646\u0647\u0627 \u062F\u0631\u06AF\u0627\u0647 GapGPT \u0628\u0631\u0627\u06CC \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0645\u06CC\u200C\u0634\u0648\u062F." };
  }
  const cfg = readAdminConfig();
  const idx = cfg.providers.findIndex((p) => p.id === providerId);
  if (idx === -1) return { ok: false, error: "\u0633\u0631\u0648\u06CC\u0633 \u0627\u0631\u0627\u0626\u0647\u200C\u062F\u0647\u0646\u062F\u0647 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  let nextBaseUrl = cfg.providers[idx].baseUrl;
  if (typeof patch.baseUrl === "string") {
    const check = validateHttpsProviderUrl(patch.baseUrl);
    if (!check.ok) return { ok: false, error: check.error };
    if (!isSupportedGapUrl(check.normalized)) {
      return { ok: false, error: "\u0646\u0634\u0627\u0646\u06CC \u062F\u0631\u06AF\u0627\u0647 GapGPT \u0628\u0627\u06CC\u062F https://api.gapgpt.ir/v1 \u0628\u0627\u0634\u062F." };
    }
    nextBaseUrl = check.normalized;
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const nextProviders = cfg.providers.map((p, i) => {
    if (i === idx) {
      return {
        ...p,
        baseUrl: nextBaseUrl,
        enabled: typeof patch.enabled === "boolean" ? patch.enabled : p.enabled,
        isDefault: true,
        priority: 1,
        notes: typeof patch.notes === "string" ? patch.notes.trim().slice(0, 260) : p.notes,
        updatedAt: nowIso
      };
    }
    return p;
  });
  const secrets = readSecretsStore();
  if (patch.clearSecret === true) {
    delete secrets.providers[providerId];
    writeSecretsStore(secrets);
  } else if (typeof patch.apiKey === "string" && patch.apiKey.trim()) {
    secrets.providers[providerId] = encryptSecret(patch.apiKey.trim());
    writeSecretsStore(secrets);
  }
  writeAdminConfig({ ...cfg, providers: nextProviders });
  const updatedPublic = getChatProvidersPublic().find((p) => p.id === providerId);
  return { ok: true, provider: updatedPublic };
}
function updatePaymentGateway(gatewayId, patch) {
  const cfg = readAdminConfig();
  const idx = cfg.gateways.findIndex((g) => g.id === gatewayId);
  if (idx === -1) return { ok: false, error: "\u062F\u0631\u06AF\u0627\u0647 \u067E\u0631\u062F\u0627\u062E\u062A \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  const cur = cfg.gateways[idx];
  let callbackPath = cur.callbackPath;
  if (typeof patch.callbackPath === "string" && patch.callbackPath.trim()) {
    const cleaned = patch.callbackPath.trim();
    if (!cleaned.startsWith("/")) {
      return { ok: false, error: "\u0645\u0633\u06CC\u0631 \u0628\u0627\u0632\u06AF\u0634\u062A \u062F\u0631\u06AF\u0627\u0647 \u0628\u0627\u06CC\u062F \u0628\u0627 / \u0622\u063A\u0627\u0632 \u0634\u0648\u062F." };
    }
    callbackPath = cleaned.slice(0, 120);
  }
  const nextGateways = [...cfg.gateways];
  nextGateways[idx] = {
    ...cur,
    enabled: typeof patch.enabled === "boolean" ? patch.enabled : cur.enabled,
    sandbox: typeof patch.sandbox === "boolean" ? patch.sandbox : cur.sandbox,
    callbackPath,
    commissionPct: typeof patch.commissionPct === "number" && Number.isFinite(patch.commissionPct) ? Math.max(0, Math.min(25, Math.round(patch.commissionPct * 100) / 100)) : cur.commissionPct,
    minAmountToman: typeof patch.minAmountToman === "number" && Number.isFinite(patch.minAmountToman) ? Math.max(1e3, Math.min(5e7, Math.floor(patch.minAmountToman))) : cur.minAmountToman,
    notes: typeof patch.notes === "string" ? patch.notes.trim().slice(0, 260) : cur.notes,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const secrets = readSecretsStore();
  if (patch.clearSecrets === true) {
    delete secrets.gateways[gatewayId];
    writeSecretsStore(secrets);
  } else {
    const currentSecretObj = secrets.gateways[gatewayId] || {};
    let changed = false;
    if (typeof patch.merchantSecret === "string" && patch.merchantSecret.trim()) {
      currentSecretObj.merchant = encryptSecret(patch.merchantSecret.trim());
      changed = true;
    }
    if (typeof patch.webhookSecret === "string" && patch.webhookSecret.trim()) {
      currentSecretObj.webhook = encryptSecret(patch.webhookSecret.trim());
      changed = true;
    }
    if (changed) {
      secrets.gateways[gatewayId] = currentSecretObj;
      writeSecretsStore(secrets);
    }
  }
  writeAdminConfig({ ...cfg, gateways: nextGateways });
  const updatedPublic = getPaymentGatewaysPublic().find((g) => g.id === gatewayId);
  return { ok: true, gateway: updatedPublic };
}
function upsertUserAlertRule(input) {
  const cfg = readAdminConfig();
  const title = String(input.title || "").trim().slice(0, 120);
  const message = String(input.message || "").trim().slice(0, 500);
  if (title.length < 2 || message.length < 3) {
    return { ok: false, error: "\u0639\u0646\u0648\u0627\u0646 \u0648 \u0645\u062A\u0646 \u0647\u0634\u062F\u0627\u0631 \u0628\u0627\u06CC\u062F \u062A\u06A9\u0645\u06CC\u0644 \u0634\u0648\u062F." };
  }
  const severity = input.severity === "warning" || input.severity === "critical" || input.severity === "promo" ? input.severity : "info";
  const target = input.target === "student" || input.target === "researcher" || input.target === "specific" ? input.target : "all";
  let actionUrl;
  if (typeof input.actionUrl === "string" && input.actionUrl.trim()) {
    const rawUrl = input.actionUrl.trim();
    if (rawUrl.startsWith("/") || /^https?:\/\//i.test(rawUrl)) {
      actionUrl = rawUrl.slice(0, 200);
    }
  }
  const expiresAt = input.expiresAt && !Number.isNaN(new Date(input.expiresAt).getTime()) ? new Date(input.expiresAt).toISOString() : void 0;
  const existingIdx = input.id ? cfg.alerts.findIndex((a) => a.id === input.id) : -1;
  if (existingIdx !== -1) {
    const updated = {
      ...cfg.alerts[existingIdx],
      title,
      message,
      severity,
      target,
      targetUserId: target === "specific" ? String(input.targetUserId || "").trim() || void 0 : void 0,
      dismissible: typeof input.dismissible === "boolean" ? input.dismissible : cfg.alerts[existingIdx].dismissible,
      active: typeof input.active === "boolean" ? input.active : cfg.alerts[existingIdx].active,
      actionLabel: typeof input.actionLabel === "string" ? input.actionLabel.trim().slice(0, 40) || void 0 : void 0,
      actionUrl,
      expiresAt
    };
    const nextAlerts = [...cfg.alerts];
    nextAlerts[existingIdx] = updated;
    writeAdminConfig({ ...cfg, alerts: nextAlerts });
    return { ok: true, alert: updated };
  }
  const created = {
    id: `alt_${crypto3.randomBytes(5).toString("hex")}`,
    title,
    message,
    severity,
    target,
    targetUserId: target === "specific" ? String(input.targetUserId || "").trim() || void 0 : void 0,
    dismissible: input.dismissible !== false,
    active: input.active !== false,
    actionLabel: typeof input.actionLabel === "string" ? input.actionLabel.trim().slice(0, 40) || void 0 : void 0,
    actionUrl,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    expiresAt
  };
  writeAdminConfig({ ...cfg, alerts: [created, ...cfg.alerts].slice(0, 200) });
  return { ok: true, alert: created };
}
function deleteUserAlertRule(alertId) {
  const cfg = readAdminConfig();
  if (!cfg.alerts.some((a) => a.id === alertId)) {
    return { ok: false, error: "\u0647\u0634\u062F\u0627\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
  }
  writeAdminConfig({ ...cfg, alerts: cfg.alerts.filter((a) => a.id !== alertId) });
  return { ok: true };
}
function getActiveAlertsForUser(params) {
  const cfg = params.alerts && params.platform ? null : readAdminConfig();
  const rules = params.alerts || cfg.alerts;
  const platform = params.platform || cfg.platform;
  const nowMs = params.nowMs ?? Date.now();
  const result = [];
  if (platform.autoAlertQuotaWarning) {
    const tokenPct = params.tokenLimit > 0 ? Math.round(params.todayTokens / params.tokenLimit * 100) : 0;
    const reqPct = params.requestLimit > 0 ? Math.round(params.todayRequests / params.requestLimit * 100) : 0;
    const maxPct = Math.max(tokenPct, reqPct);
    if (maxPct >= platform.quotaWarningThresholdPct) {
      result.push({
        id: "auto-quota-warning",
        title: maxPct >= 100 ? "\u0633\u0642\u0641 \u0645\u0635\u0631\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u062A\u06A9\u0645\u06CC\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A" : "\u0647\u0634\u062F\u0627\u0631 \u0646\u0632\u062F\u06CC\u06A9 \u0634\u062F\u0646 \u0628\u0647 \u0633\u0642\u0641 \u0645\u0635\u0631\u0641 \u0631\u0648\u0632\u0627\u0646\u0647",
        message: maxPct >= 100 ? "\u0633\u0647\u0645\u06CC\u0647 \u062A\u0648\u06A9\u0646 \u06CC\u0627 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0627\u0645\u0631\u0648\u0632 \u0634\u0645\u0627 \u062A\u06A9\u0645\u06CC\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0631\u0627\u06CC \u0627\u062F\u0627\u0645\u0647\u060C \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u0627\u0631\u062A\u0642\u0627\u06CC \u0627\u0634\u062A\u0631\u0627\u06A9 \u06CC\u0627 \u0628\u0627\u0632\u0646\u0634\u0627\u0646\u06CC \u0633\u0627\u0639\u062A \u06F0\u06F0:\u06F0\u06F0 UTC \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F." : `\u062A\u0627 \u0627\u06CC\u0646 \u0644\u062D\u0638\u0647 ${maxPct.toLocaleString("fa-IR")}\u066A \u0627\u0632 \u0633\u0647\u0645\u06CC\u0647 \u0631\u0648\u0632\u0627\u0646\u0647 \u0634\u0645\u0627 \u0645\u0635\u0631\u0641 \u0634\u062F\u0647 \u0627\u0633\u062A. \u062F\u0631 \u0635\u0648\u0631\u062A \u0646\u06CC\u0627\u0632 \u0628\u0647 \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0633\u0628\u06A9\u200C\u062A\u0631 \u06CC\u0627 \u0627\u0631\u062A\u0642\u0627\u06CC \u067E\u0644\u0646 \u062A\u0648\u062C\u0647 \u06A9\u0646\u06CC\u062F.`,
        severity: maxPct >= 100 ? "critical" : "warning",
        dismissible: maxPct < 100,
        isAutoQuotaWarning: true
      });
    }
  }
  for (const rule of rules) {
    if (!rule.active) continue;
    if (rule.expiresAt) {
      const exp = new Date(rule.expiresAt).getTime();
      if (Number.isFinite(exp) && exp <= nowMs) continue;
    }
    const matchesTarget = rule.target === "all" || rule.target === "student" && params.accountType === "student" || rule.target === "researcher" && params.accountType === "researcher" || rule.target === "specific" && rule.targetUserId === params.userId;
    if (!matchesTarget) continue;
    result.push({
      id: rule.id,
      title: rule.title,
      message: rule.message,
      severity: rule.severity,
      dismissible: rule.dismissible,
      actionLabel: rule.actionLabel,
      actionUrl: rule.actionUrl
    });
  }
  return result;
}
function escapeCsvCell(val) {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
function buildPurchasesCsv(purchases) {
  const header = [
    "\u0634\u0646\u0627\u0633\u0647 \u062A\u0631\u0627\u06A9\u0646\u0634",
    "\u06A9\u062F \u0631\u0647\u06AF\u06CC\u0631\u06CC",
    "\u06A9\u0627\u0631\u0628\u0631",
    "\u0634\u0646\u0627\u0633\u0647 \u06A9\u0627\u0631\u0628\u0631",
    "\u067E\u0644\u0646",
    "\u0645\u0628\u0644\u063A (\u062A\u0648\u0645\u0627\u0646)",
    "\u062F\u0631\u06AF\u0627\u0647",
    "\u0648\u0636\u0639\u06CC\u062A",
    "\u062A\u0627\u0631\u06CC\u062E \u062B\u0628\u062A",
    "\u062A\u0648\u0636\u06CC\u062D\u0627\u062A"
  ];
  const rows = purchases.map(
    (p) => [
      p.id,
      p.trackingCode,
      p.userName,
      p.userIdentifier,
      p.planName,
      p.amountToman,
      p.gatewayName,
      p.status,
      p.createdAt,
      p.note || ""
    ].map(escapeCsvCell).join(",")
  );
  return `\uFEFF${header.map(escapeCsvCell).join(",")}
${rows.join("\n")}`;
}

// serverAdminMetrics.ts
function computeFinancialAnalytics(params) {
  const vatRate = Math.max(0, Math.min(50, Number(params.vatPercentage) || 0));
  const nowMs = params.nowMs ?? Date.now();
  const gwMap = /* @__PURE__ */ new Map();
  for (const g of params.gateways) {
    gwMap.set(g.id, {
      gatewayId: g.id,
      gatewayName: g.name,
      enabled: g.enabled,
      sandbox: g.sandbox,
      commissionPct: g.commissionPct,
      paidCount: 0,
      paidToman: 0,
      pendingCount: 0,
      pendingToman: 0,
      failedCount: 0,
      refundedCount: 0,
      refundedToman: 0,
      estimatedFeeToman: 0
    });
  }
  const planMap = /* @__PURE__ */ new Map();
  for (const p of params.plans) {
    planMap.set(p.id, {
      planId: p.id,
      planName: p.name,
      priceToman: p.priceToman,
      activeSubscribers: 0,
      paidPurchaseCount: 0,
      revenueToman: 0
    });
  }
  for (const s of params.subscriptions) {
    const isActiveStatus = s.status === "active" || s.status === "trial";
    const expiresMs = new Date(s.expiresAt).getTime();
    if (!isActiveStatus || Number.isFinite(expiresMs) && expiresMs < nowMs) continue;
    const row = planMap.get(s.planId);
    if (row) row.activeSubscribers += 1;
  }
  const perUser = {};
  let paidRevenueToman = 0;
  let estimatedGatewayFeesToman = 0;
  let pendingAmountToman = 0;
  let refundedAmountToman = 0;
  let paidPurchasesCount = 0;
  let pendingPurchasesCount = 0;
  let failedPurchasesCount = 0;
  let refundedPurchasesCount = 0;
  const sortedPurchases = [...params.purchases].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  for (const p of sortedPurchases) {
    const amt = Math.max(0, Number(p.amountToman) || 0);
    if (!perUser[p.userId]) {
      perUser[p.userId] = {
        totalPaidToman: 0,
        pendingAmountToman: 0,
        refundedAmountToman: 0,
        paidPurchasesCount: 0,
        totalPurchasesCount: 0,
        lastPurchaseAt: p.createdAt,
        lastGatewayName: p.gatewayName
      };
    }
    const uSummary = perUser[p.userId];
    uSummary.totalPurchasesCount += 1;
    const gwRow = gwMap.get(p.gatewayId);
    const planRow = planMap.get(p.planId);
    if (p.status === "paid") {
      paidRevenueToman += amt;
      paidPurchasesCount += 1;
      uSummary.totalPaidToman += amt;
      uSummary.paidPurchasesCount += 1;
      if (gwRow) {
        gwRow.paidCount += 1;
        gwRow.paidToman += amt;
        const fee = Math.round(amt * (gwRow.commissionPct || 0) / 100);
        gwRow.estimatedFeeToman += fee;
        estimatedGatewayFeesToman += fee;
      }
      if (planRow) {
        planRow.paidPurchaseCount += 1;
        planRow.revenueToman += amt;
      }
    } else if (p.status === "pending") {
      pendingAmountToman += amt;
      pendingPurchasesCount += 1;
      uSummary.pendingAmountToman += amt;
      if (gwRow) {
        gwRow.pendingCount += 1;
        gwRow.pendingToman += amt;
      }
    } else if (p.status === "refunded") {
      refundedAmountToman += amt;
      refundedPurchasesCount += 1;
      uSummary.refundedAmountToman += amt;
      if (gwRow) {
        gwRow.refundedCount += 1;
        gwRow.refundedToman += amt;
      }
    } else if (p.status === "failed") {
      failedPurchasesCount += 1;
      if (gwRow) gwRow.failedCount += 1;
    }
  }
  const estimatedVatToman = vatRate > 0 ? Math.round(paidRevenueToman * vatRate / (100 + vatRate)) : 0;
  const netRevenueToman = Math.max(
    0,
    paidRevenueToman - estimatedVatToman - estimatedGatewayFeesToman
  );
  const arpuToman = params.totalUsers > 0 ? Math.round(paidRevenueToman / params.totalUsers) : 0;
  return {
    paidRevenueToman,
    estimatedVatToman,
    estimatedGatewayFeesToman,
    netRevenueToman,
    pendingAmountToman,
    refundedAmountToman,
    paidPurchasesCount,
    pendingPurchasesCount,
    failedPurchasesCount,
    refundedPurchasesCount,
    arpuToman,
    gatewayBreakdown: Array.from(gwMap.values()),
    planBreakdown: Array.from(planMap.values()),
    perUser
  };
}

// serverUsage.ts
registerSubscriptionSummaryResolver((u) => resolveUserSubscriptionSummary(u));
var DATA_DIR3 = path4.resolve(process.cwd(), ".data");
var USAGE_FILE = path4.resolve(DATA_DIR3, "usage.json");
var QUOTAS_FILE = path4.resolve(DATA_DIR3, "quotas.json");
var KNOWN_MODEL_IDS2 = [
  "gpt-6-3-astra",
  "claude-opus-5-5",
  "gpt-6-2-sol",
  "gemini-4-argon",
  "claude-sonnet-5-5",
  "gpt-6-1-terra",
  "deepseek-v4-pro",
  "gpt-6-luna",
  "claude-haiku-5-5",
  "gemini-flash",
  "gpt-flash-nano",
  "deepseek-v4-1-flash"
];
function defaultEnvTokenLimit() {
  const raw = Number(process.env.DAILY_TOKEN_LIMIT);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 6e4;
}
function defaultEnvRequestLimit() {
  const raw = Number(process.env.DAILY_REQUEST_LIMIT);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 100;
}
function ensureDataDir2() {
  if (!fs4.existsSync(DATA_DIR3)) {
    fs4.mkdirSync(DATA_DIR3, { recursive: true, mode: 448 });
  }
}
function writeAtomic2(filePath, payload) {
  ensureDataDir2();
  const tmpFile = `${filePath}.${crypto4.randomBytes(6).toString("hex")}.tmp`;
  fs4.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), { mode: 384 });
  fs4.renameSync(tmpFile, filePath);
}
function readQuotaConfig() {
  try {
    if (!fs4.existsSync(QUOTAS_FILE)) {
      return {
        globalTokenLimit: defaultEnvTokenLimit(),
        globalRequestLimit: defaultEnvRequestLimit(),
        overrides: {}
      };
    }
    const parsed = JSON.parse(fs4.readFileSync(QUOTAS_FILE, "utf8"));
    return {
      globalTokenLimit: typeof parsed.globalTokenLimit === "number" && parsed.globalTokenLimit > 0 ? Math.floor(parsed.globalTokenLimit) : defaultEnvTokenLimit(),
      globalRequestLimit: typeof parsed.globalRequestLimit === "number" && parsed.globalRequestLimit > 0 ? Math.floor(parsed.globalRequestLimit) : defaultEnvRequestLimit(),
      overrides: parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {}
    };
  } catch {
    return {
      globalTokenLimit: defaultEnvTokenLimit(),
      globalRequestLimit: defaultEnvRequestLimit(),
      overrides: {}
    };
  }
}
function getEffectiveLimitsForUser(userId, accountType) {
  const cfg = readQuotaConfig();
  const ov = cfg.overrides[userId] || {};
  const customTokenLimit = typeof ov.tokenLimit === "number" && ov.tokenLimit > 0 ? Math.floor(ov.tokenLimit) : null;
  const customRequestLimit = typeof ov.requestLimit === "number" && ov.requestLimit > 0 ? Math.floor(ov.requestLimit) : null;
  const { plan } = resolveActiveSubscriptionForUser(userId);
  const resolvedAccountType = accountType ?? listAllPublicUsers().find((u) => u.id === userId)?.accountType ?? "student";
  const freePlan = !plan ? resolveDefaultFreePlanForAccountType(resolvedAccountType) : null;
  const baseTokenLimit = plan?.dailyTokenLimit ?? freePlan?.dailyTokenLimit ?? cfg.globalTokenLimit;
  const baseRequestLimit = plan?.dailyRequestLimit ?? freePlan?.dailyRequestLimit ?? cfg.globalRequestLimit;
  return {
    tokenLimit: customTokenLimit ?? baseTokenLimit,
    requestLimit: customRequestLimit ?? baseRequestLimit,
    customTokenLimit,
    customRequestLimit
  };
}
function getUserTodayTotals(userId, now = /* @__PURE__ */ new Date()) {
  const store = readUsageStore();
  const todayKey = toUtcDateKey(now);
  let todayTokens = 0;
  let todayRequests = 0;
  for (const entry of store.entries) {
    if (entry.userId === userId && toUtcDateKey(entry.timestamp) === todayKey) {
      todayTokens += Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
      todayRequests += 1;
    }
  }
  return { todayTokens, todayRequests };
}
function updateGlobalQuotas(tokenLimit, requestLimit) {
  const cfg = readQuotaConfig();
  const next = {
    ...cfg,
    globalTokenLimit: Math.max(1e3, Math.min(5e7, Math.floor(tokenLimit))),
    globalRequestLimit: Math.max(1, Math.min(1e5, Math.floor(requestLimit)))
  };
  writeAtomic2(QUOTAS_FILE, next);
  return next;
}
function updateUserQuotaOverride(userId, tokenLimit, requestLimit) {
  const cfg = readQuotaConfig();
  const nextOverrides = { ...cfg.overrides };
  const cleanToken = typeof tokenLimit === "number" && tokenLimit > 0 ? Math.min(5e7, Math.floor(tokenLimit)) : null;
  const cleanRequest = typeof requestLimit === "number" && requestLimit > 0 ? Math.min(1e5, Math.floor(requestLimit)) : null;
  if (cleanToken === null && cleanRequest === null) {
    delete nextOverrides[userId];
  } else {
    nextOverrides[userId] = { tokenLimit: cleanToken, requestLimit: cleanRequest };
  }
  writeAtomic2(QUOTAS_FILE, { ...cfg, overrides: nextOverrides });
}
function readUsageStore(strict = false) {
  try {
    if (!fs4.existsSync(USAGE_FILE)) return { entries: [] };
    const parsed = JSON.parse(fs4.readFileSync(USAGE_FILE, "utf8"));
    if (strict && !Array.isArray(parsed.entries)) throw new Error("\u0633\u0627\u062E\u062A\u0627\u0631 \u062F\u0641\u062A\u0631 \u0645\u0635\u0631\u0641 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    return { entries: Array.isArray(parsed.entries) ? parsed.entries : [] };
  } catch {
    if (strict) throw new Error("\u062E\u0637\u0627 \u062F\u0631 \u062E\u0648\u0627\u0646\u062F\u0646 \u062F\u0641\u062A\u0631 \u0645\u0635\u0631\u0641.");
    return { entries: [] };
  }
}
function writeUsageStore(store) {
  writeAtomic2(USAGE_FILE, { entries: store.entries });
}
function toUtcDateKey(isoOrDate) {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function getNextUtcResetIso(now = /* @__PURE__ */ new Date()) {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  ).toISOString();
}
function resetUserTodayUsage(userId) {
  const store = readUsageStore();
  const todayKey = toUtcDateKey(/* @__PURE__ */ new Date());
  const before = store.entries.length;
  store.entries = store.entries.filter(
    (e) => !(e.userId === userId && toUtcDateKey(e.timestamp) === todayKey)
  );
  writeUsageStore(store);
  return before - store.entries.length;
}
function buildUserUsageSummary(userId, now = /* @__PURE__ */ new Date()) {
  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const todayKey = toUtcDateKey(now);
  const limits = getEffectiveLimitsForUser(userId);
  const byModel = {};
  for (const id of KNOWN_MODEL_IDS2) {
    byModel[id] = { tokens: 0, messages: 0 };
  }
  const bucketMap = /* @__PURE__ */ new Map();
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }
  let todayTokens = 0;
  let todayRequests = 0;
  for (const entry of userEntries) {
    const total = Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
    const key = toUtcDateKey(entry.timestamp);
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += total;
      bucket.messages += 1;
    }
    if (key === todayKey) {
      todayTokens += total;
      todayRequests += 1;
      if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
      byModel[entry.modelId].tokens += total;
      byModel[entry.modelId].messages += 1;
    }
  }
  const recentLogs = [...userEntries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 100).map(({ userId: _uid, ...rest }) => rest);
  return {
    adminTokenLimit: limits.tokenLimit,
    adminRequestLimit: limits.requestLimit,
    todayTokens,
    todayRequests,
    remainingTokens: Math.max(0, limits.tokenLimit - todayTokens),
    remainingRequests: Math.max(0, limits.requestLimit - todayRequests),
    resetUtc: getNextUtcResetIso(now),
    logs: recentLogs,
    last7Days,
    byModel
  };
}
function buildAdminOverview(now = /* @__PURE__ */ new Date()) {
  const cfg = readQuotaConfig();
  const store = readUsageStore();
  const todayKey = toUtcDateKey(now);
  const users = listAllPublicUsers();
  const adminConfig = readAdminConfig();
  const userLookup = new Map(users.map((u) => [u.id, u]));
  const operationalMap = getUserOperationalStatsMap(users.map((u) => u.id));
  const perUserToday = /* @__PURE__ */ new Map();
  const perUserAllTime = /* @__PURE__ */ new Map();
  let totalTodayTokens = 0;
  let totalTodayRequests = 0;
  let last7DaysTotalTokens = 0;
  let last7DaysTotalRequests = 0;
  let allTimeTotalTokens = 0;
  let allTimeInputTokens = 0;
  let allTimeOutputTokens = 0;
  let allTimeQuotaUnits = 0;
  const allTimeTotalRequests = store.entries.length;
  const globalByModel = {};
  for (const id of KNOWN_MODEL_IDS2) {
    globalByModel[id] = { tokens: 0, messages: 0 };
  }
  const bucketMap = /* @__PURE__ */ new Map();
  const globalLast7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    globalLast7Days.push(bucket);
  }
  for (const entry of store.entries) {
    const inTok = Math.max(0, entry.inputTokens || 0);
    const outTok = Math.max(0, entry.outputTokens || 0);
    const t = inTok + outTok;
    const qUnits = Math.max(0, Number(entry.quotaUnits) || 0);
    const entryKey = toUtcDateKey(entry.timestamp);
    allTimeInputTokens += inTok;
    allTimeOutputTokens += outTok;
    allTimeTotalTokens += t;
    allTimeQuotaUnits += qUnits;
    const bucket = bucketMap.get(entryKey);
    if (bucket) {
      bucket.tokens += t;
      bucket.messages += 1;
      last7DaysTotalTokens += t;
      last7DaysTotalRequests += 1;
    }
    if (!globalByModel[entry.modelId]) globalByModel[entry.modelId] = { tokens: 0, messages: 0 };
    globalByModel[entry.modelId].tokens += t;
    globalByModel[entry.modelId].messages += 1;
    let uAll = perUserAllTime.get(entry.userId);
    if (!uAll) {
      uAll = {
        last7DaysTokens: 0,
        tokens: 0,
        inputTokens: 0,
        outputTokens: 0,
        requests: 0,
        quotaUnits: 0,
        lastUsedAt: null,
        byModelTokens: {}
      };
      perUserAllTime.set(entry.userId, uAll);
    }
    uAll.tokens += t;
    uAll.inputTokens += inTok;
    uAll.outputTokens += outTok;
    uAll.requests += 1;
    uAll.quotaUnits += qUnits;
    if (bucket) uAll.last7DaysTokens += t;
    if (!uAll.lastUsedAt || new Date(entry.timestamp).getTime() > new Date(uAll.lastUsedAt).getTime()) {
      uAll.lastUsedAt = entry.timestamp;
    }
    uAll.byModelTokens[entry.modelId] = (uAll.byModelTokens[entry.modelId] || 0) + t;
    if (entryKey === todayKey) {
      const curr = perUserToday.get(entry.userId) || { tokens: 0, requests: 0 };
      curr.tokens += t;
      curr.requests += 1;
      perUserToday.set(entry.userId, curr);
      totalTodayTokens += t;
      totalTodayRequests += 1;
    }
  }
  const financial = computeFinancialAnalytics({
    purchases: adminConfig.purchases,
    gateways: getPaymentGatewaysPublic(),
    plans: adminConfig.plans,
    subscriptions: adminConfig.subscriptions,
    totalUsers: users.length,
    vatPercentage: adminConfig.platform.vatPercentage,
    nowMs: now.getTime()
  });
  const rows = users.map((u) => {
    const today = perUserToday.get(u.id) || { tokens: 0, requests: 0 };
    const allTime = perUserAllTime.get(u.id);
    const fin = financial.perUser[u.id];
    const ops = operationalMap[u.id] || {
      workspaceChatsCount: 0,
      workspaceLibrariesCount: 0,
      activeSessionsCount: 0
    };
    const limits = getEffectiveLimitsForUser(u.id, u.accountType);
    const { subscription } = resolveActiveSubscriptionForUser(
      u.id,
      adminConfig.subscriptions,
      adminConfig.plans,
      now.getTime()
    );
    let favoriteModelId = null;
    if (allTime) {
      let bestTokens = -1;
      for (const [mId, mTok] of Object.entries(allTime.byModelTokens)) {
        if (mTok > bestTokens) {
          bestTokens = mTok;
          favoriteModelId = mId;
        }
      }
    }
    return {
      ...u,
      todayTokens: today.tokens,
      todayRequests: today.requests,
      last7DaysTokens: allTime?.last7DaysTokens || 0,
      allTimeTokens: allTime?.tokens || 0,
      allTimeInputTokens: allTime?.inputTokens || 0,
      allTimeOutputTokens: allTime?.outputTokens || 0,
      allTimeRequests: allTime?.requests || 0,
      allTimeQuotaUnits: allTime?.quotaUnits || 0,
      lastUsedAt: allTime?.lastUsedAt || null,
      favoriteModelId,
      customTokenLimit: limits.customTokenLimit,
      customRequestLimit: limits.customRequestLimit,
      effectiveTokenLimit: limits.tokenLimit,
      effectiveRequestLimit: limits.requestLimit,
      subscription,
      totalPaidToman: fin?.totalPaidToman || 0,
      pendingAmountToman: fin?.pendingAmountToman || 0,
      refundedAmountToman: fin?.refundedAmountToman || 0,
      paidPurchasesCount: fin?.paidPurchasesCount || 0,
      totalPurchasesCount: fin?.totalPurchasesCount || 0,
      lastPurchaseAt: fin?.lastPurchaseAt || null,
      lastGatewayName: fin?.lastGatewayName || null,
      workspaceChatsCount: ops.workspaceChatsCount,
      workspaceLibrariesCount: ops.workspaceLibrariesCount,
      activeSessionsCount: ops.activeSessionsCount
    };
  });
  const globalRecentLogs = [...store.entries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 100).map((entry) => {
    const owner = userLookup.get(entry.userId);
    return {
      id: entry.id,
      timestamp: entry.timestamp,
      chatId: entry.chatId,
      chatTitle: entry.chatTitle,
      modelId: entry.modelId,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      quotaUnits: entry.quotaUnits,
      customerCostToman: entry.customerCostToman,
      customerTaxToman: entry.customerTaxToman,
      accounting: entry.accounting,
      status: entry.status,
      userId: entry.userId,
      userName: owner?.name || "\u06A9\u0627\u0631\u0628\u0631 \u062D\u0630\u0641\u200C\u0634\u062F\u0647",
      userIdentifier: owner?.username || owner?.email || entry.userId
    };
  });
  const activeSubscriptionsCount = adminConfig.subscriptions.filter((s) => {
    const resolved = resolveActiveSubscriptionForUser(
      s.userId,
      [s],
      adminConfig.plans,
      now.getTime()
    );
    return Boolean(resolved.plan);
  }).length;
  return {
    globalTokenLimit: cfg.globalTokenLimit,
    globalRequestLimit: cfg.globalRequestLimit,
    totalUsers: rows.length,
    studentUsers: rows.filter((r) => r.accountType === "student").length,
    researcherUsers: rows.filter((r) => r.accountType === "researcher").length,
    disabledUsers: rows.filter((r) => r.disabled).length,
    activeTodayUsers: rows.filter((r) => r.todayRequests > 0).length,
    totalTodayTokens,
    totalTodayRequests,
    last7DaysTotalTokens,
    last7DaysTotalRequests,
    allTimeTotalTokens,
    allTimeInputTokens,
    allTimeOutputTokens,
    allTimeQuotaUnits,
    allTimeTotalRequests,
    activeSubscriptionsCount,
    paidRevenueToman: financial.paidRevenueToman,
    estimatedVatToman: financial.estimatedVatToman,
    estimatedGatewayFeesToman: financial.estimatedGatewayFeesToman,
    netRevenueToman: financial.netRevenueToman,
    pendingAmountToman: financial.pendingAmountToman,
    refundedAmountToman: financial.refundedAmountToman,
    paidPurchasesCount: financial.paidPurchasesCount,
    pendingPurchasesCount: financial.pendingPurchasesCount,
    failedPurchasesCount: financial.failedPurchasesCount,
    refundedPurchasesCount: financial.refundedPurchasesCount,
    arpuToman: financial.arpuToman,
    gatewayBreakdown: financial.gatewayBreakdown,
    planBreakdown: financial.planBreakdown,
    users: rows,
    plans: adminConfig.plans,
    subscriptions: adminConfig.subscriptions,
    purchases: adminConfig.purchases,
    aiProviders: getChatProvidersPublic(),
    paymentGateways: getPaymentGatewaysPublic(),
    alerts: adminConfig.alerts,
    platform: adminConfig.platform,
    globalRecentLogs,
    globalLast7Days,
    globalByModel
  };
}
function buildAdminUserDossier(userId, now = /* @__PURE__ */ new Date()) {
  const overview = buildAdminOverview(now);
  const userRow = overview.users.find((u) => u.id === userId);
  if (!userRow) return null;
  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const adminConfig = readAdminConfig();
  const { plan: activePlan } = resolveActiveSubscriptionForUser(
    userId,
    adminConfig.subscriptions,
    adminConfig.plans,
    now.getTime()
  );
  const byModel = {};
  for (const id of KNOWN_MODEL_IDS2) {
    byModel[id] = { tokens: 0, messages: 0 };
  }
  const bucketMap = /* @__PURE__ */ new Map();
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }
  for (const entry of userEntries) {
    const t = Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
    const key = toUtcDateKey(entry.timestamp);
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += t;
      bucket.messages += 1;
    }
    if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
    byModel[entry.modelId].tokens += t;
    byModel[entry.modelId].messages += 1;
  }
  const recentLogs = [...userEntries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 60).map(({ userId: _uid, ...rest }) => ({
    ...rest,
    modelId: rest.modelId
  }));
  const purchases = adminConfig.purchases.filter((p) => p.userId === userId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return {
    user: userRow,
    activePlan,
    last7Days,
    byModel,
    recentLogs,
    purchases
  };
}
function buildUserServiceDesk(userId, now = /* @__PURE__ */ new Date()) {
  const store = readUsageStore();
  const userEntries = store.entries.filter((e) => e.userId === userId);
  const adminConfig = readAdminConfig();
  const targetUser = listAllPublicUsers().find((u) => u.id === userId);
  const todayKey = toUtcDateKey(now);
  const limits = getEffectiveLimitsForUser(userId, targetUser?.accountType);
  const operational = getUserOperationalStatsMap([userId])[userId] || {
    workspaceChatsCount: 0,
    workspaceLibrariesCount: 0,
    activeSessionsCount: 0
  };
  const { subscription, plan: paidOrAssignedPlan } = resolveActiveSubscriptionForUser(
    userId,
    adminConfig.subscriptions,
    adminConfig.plans,
    now.getTime()
  );
  const activePlan = paidOrAssignedPlan ?? resolveDefaultFreePlanForAccountType(targetUser?.accountType, adminConfig.plans);
  const byModel = {};
  for (const id of KNOWN_MODEL_IDS2) {
    byModel[id] = { tokens: 0, messages: 0 };
  }
  const bucketMap = /* @__PURE__ */ new Map();
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toUtcDateKey(d);
    const label = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(d);
    const bucket = { dateKey: key, label, tokens: 0, messages: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }
  let todayTokens = 0;
  let todayRequests = 0;
  let last7DaysTokens = 0;
  let last7DaysRequests = 0;
  let allTimeTokens = 0;
  let allTimeInputTokens = 0;
  let allTimeOutputTokens = 0;
  let allTimeRequests = 0;
  let allTimeQuotaUnits = 0;
  let lastUsedAt = null;
  const modelUsageCounts = {};
  for (const entry of userEntries) {
    const inputT = Math.max(0, entry.inputTokens || 0);
    const outputT = Math.max(0, entry.outputTokens || 0);
    const total = inputT + outputT;
    const units = Math.max(0, entry.quotaUnits || total);
    const key = toUtcDateKey(entry.timestamp);
    allTimeTokens += total;
    allTimeInputTokens += inputT;
    allTimeOutputTokens += outputT;
    allTimeRequests += 1;
    allTimeQuotaUnits += units;
    if (!lastUsedAt || entry.timestamp > lastUsedAt) {
      lastUsedAt = entry.timestamp;
    }
    modelUsageCounts[entry.modelId] = (modelUsageCounts[entry.modelId] || 0) + Math.max(1, total);
    if (!byModel[entry.modelId]) byModel[entry.modelId] = { tokens: 0, messages: 0 };
    byModel[entry.modelId].tokens += total;
    byModel[entry.modelId].messages += 1;
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.tokens += total;
      bucket.messages += 1;
      last7DaysTokens += total;
      last7DaysRequests += 1;
    }
    if (key === todayKey) {
      todayTokens += total;
      todayRequests += 1;
    }
  }
  let favoriteModelId = null;
  let favoriteScore = -1;
  for (const [mId, score] of Object.entries(modelUsageCounts)) {
    if (score > favoriteScore) {
      favoriteScore = score;
      favoriteModelId = mId;
    }
  }
  const recentLogs = [...userEntries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 60).map(({ userId: _uid, ...rest }) => ({
    ...rest,
    modelId: rest.modelId
  }));
  const financial = computeFinancialAnalytics({
    purchases: adminConfig.purchases,
    subscriptions: adminConfig.subscriptions,
    plans: adminConfig.plans,
    gateways: getPaymentGatewaysPublic(),
    vatPercentage: adminConfig.platform.vatPercentage,
    totalUsers: 1,
    nowMs: now.getTime()
  });
  const finRollup = financial.perUser[userId] || {
    totalPaidToman: 0,
    pendingAmountToman: 0,
    refundedAmountToman: 0,
    paidPurchasesCount: 0,
    totalPurchasesCount: 0,
    lastPurchaseAt: null,
    lastGatewayName: null
  };
  const userPurchases = adminConfig.purchases.filter((p) => p.userId === userId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const enabledGateways = getPaymentGatewaysPublic().filter((g) => g.enabled).map((g) => ({
    id: g.id,
    name: g.name,
    sandbox: g.sandbox && process.env.NODE_ENV !== "production",
    minAmountToman: g.minAmountToman
  }));
  return {
    subscription,
    activePlan,
    availablePlans: adminConfig.plans.filter((p) => p.active),
    enabledGateways,
    vatPercentage: adminConfig.platform.vatPercentage,
    invoicePrefix: adminConfig.platform.invoicePrefix,
    usage: {
      warningThresholdPct: adminConfig.platform.quotaWarningThresholdPct,
      todayTokens,
      todayRequests,
      tokenLimit: limits.tokenLimit,
      requestLimit: limits.requestLimit,
      remainingTokens: Math.max(0, limits.tokenLimit - todayTokens),
      remainingRequests: Math.max(0, limits.requestLimit - todayRequests),
      customTokenLimit: limits.customTokenLimit,
      customRequestLimit: limits.customRequestLimit,
      resetUtc: getNextUtcResetIso(now),
      last7DaysTokens,
      last7DaysRequests,
      allTimeTokens,
      allTimeInputTokens,
      allTimeOutputTokens,
      allTimeRequests,
      allTimeQuotaUnits,
      lastUsedAt,
      favoriteModelId,
      last7Days,
      byModel,
      recentLogs
    },
    financial: {
      ...finRollup,
      purchases: userPurchases
    },
    operational
  };
}
function reserveUsage(params) {
  const store = readUsageStore(true);
  const todayKey = toUtcDateKey(/* @__PURE__ */ new Date());
  const limits = getEffectiveLimitsForUser(params.userId);
  let todayTokens = 0;
  let todayRequests = 0;
  for (const entry of store.entries) {
    if (entry.userId === params.userId && toUtcDateKey(entry.timestamp) === todayKey) {
      todayTokens += Math.max(0, (entry.inputTokens || 0) + (entry.outputTokens || 0));
      todayRequests += 1;
    }
  }
  if (todayRequests >= limits.requestLimit) {
    return {
      ok: false,
      error: `\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u062F\u0631\u062E\u0648\u0627\u0633\u062A\u200C\u0647\u0627 (${limits.requestLimit}) \u062A\u06A9\u0645\u06CC\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0627\u0632\u0646\u0634\u0627\u0646\u06CC \u0633\u0627\u0639\u062A \u06F0\u06F0:\u06F0\u06F0 UTC \u0627\u0646\u062C\u0627\u0645 \u0645\u06CC\u200C\u0634\u0648\u062F.`
    };
  }
  if (todayTokens + params.estimatedInputTokens + params.reservedOutputTokens > limits.tokenLimit) {
    return {
      ok: false,
      error: `\u0633\u0642\u0641 \u0631\u0648\u0632\u0627\u0646\u0647 \u062A\u0648\u06A9\u0646\u200C\u0647\u0627 (${limits.tokenLimit.toLocaleString("fa-IR")}) \u0628\u0631\u0627\u06CC \u0627\u062C\u0631\u0627\u06CC \u0627\u06CC\u0646 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u06A9\u0627\u0641\u06CC \u0646\u06CC\u0633\u062A.`
    };
  }
  const recordId = `srv-${crypto4.randomBytes(6).toString("hex")}`;
  const safeModelId = params.modelId;
  const inputTokens = Math.max(0, Math.floor(params.estimatedInputTokens));
  store.entries.push({
    id: recordId,
    userId: params.userId,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    chatId: String(params.chatId || "chat").slice(0, 80),
    chatTitle: String(params.chatTitle || "\u06AF\u0641\u062A\u200C\u0648\u06AF\u0648\u06CC \u0645\u0642\u0627\u0644\u0647").slice(0, 120),
    modelId: safeModelId,
    inputTokens,
    outputTokens: params.reservedOutputTokens,
    customerCostToman: params.customerCostToman,
    customerTaxToman: params.customerTaxToman,
    accounting: "reserved",
    quotaUnits: (inputTokens + params.reservedOutputTokens) * (Number.isFinite(params.quotaMultiplier) ? params.quotaMultiplier : 1),
    status: "reserved"
  });
  writeUsageStore(store);
  return { ok: true, recordId };
}
function finalizeUsage(recordId, inputTokens, outputTokens, quotaMultiplier, status, financial) {
  const store = readUsageStore();
  const idx = store.entries.findIndex((e) => e.id === recordId);
  if (idx === -1) return;
  const safeIn = Math.max(0, Math.floor(inputTokens));
  const safeOut = Math.max(0, Math.floor(outputTokens));
  const mult = Number.isFinite(quotaMultiplier) && quotaMultiplier > 0 ? quotaMultiplier : 1;
  store.entries[idx] = {
    ...store.entries[idx],
    inputTokens: safeIn,
    outputTokens: safeOut,
    quotaUnits: (safeIn + safeOut) * mult,
    ...financial,
    status
  };
  writeUsageStore(store);
}

// src/data/defaults.ts
var DEFAULT_MODEL_ID = "claude-sonnet-5-5";
var AI_MODELS = [
  {
    id: "gemini-3.8-flash",
    apiModel: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    coreUseCase: "\u067E\u0627\u0633\u062E \u0633\u0631\u06CC\u0639\u060C \u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0",
    levelScore: 1,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0 \xB7 \u0633\u0628\u06A9",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Gemini 3.8 Flash \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "low",
    quotaMultiplier: 1
  },
  {
    id: "gemini-flash",
    apiModel: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash Lite",
    coreUseCase: "\u067E\u0627\u0633\u062E \u0633\u0631\u06CC\u0639 \u0648 \u067E\u0631\u062F\u0627\u0632\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u067E\u0627\u06CC\u0647 \u06F0.\u06F5",
    levelScore: 0.5,
    powerTier: "\u06A9\u0645",
    powerRank: 1,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u067E\u0627\u06CC\u0647 \u06F0.\u06F5 \xB7 \u06A9\u0645",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC \u0633\u0631\u06CC\u0639 \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "minimal",
    quotaMultiplier: 0.5
  },
  {
    id: "claude-fable-5-2",
    apiModel: "claude-fable-5-2",
    name: "Claude Fable 5.2",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0",
    levelScore: 4,
    powerTier: "\u0639\u0627\u0644\u06CC",
    powerRank: 5,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0 \xB7 \u0639\u0627\u0644\u06CC",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Claude Fable \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "high",
    quotaMultiplier: 4
  },
  {
    id: "claude-opus-5-5",
    apiModel: "claude-opus-5-6",
    name: "Claude Opus 5.6",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0639\u0645\u06CC\u0642\u060C \u06A9\u062F\u0646\u0648\u06CC\u0633\u06CC \u0648 \u062A\u062D\u0644\u06CC\u0644 \u0645\u062A\u0646 \u0648 \u062A\u0635\u0648\u06CC\u0631",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0",
    levelScore: 4,
    powerTier: "\u0639\u0627\u0644\u06CC",
    powerRank: 5,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0 \xB7 \u0639\u0627\u0644\u06CC",
    description: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0639\u0645\u06CC\u0642 \u0648 \u062A\u062D\u0644\u06CC\u0644 \u0645\u0633\u0627\u0626\u0644 \u067E\u06CC\u0686\u06CC\u062F\u0647 \u0628\u0627 \u0648\u0631\u0648\u062F\u06CC \u0645\u062A\u0646 \u0648 \u062A\u0635\u0648\u06CC\u0631",
    thinkingLevel: "high",
    quotaMultiplier: 4
  },
  {
    id: "gpt-6-3-astra",
    apiModel: "gpt-6.3-astra",
    name: "GPT-6.3-Astra",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u062F\u0644\u0627\u0644\u200C\u0647\u0627\u06CC \u067E\u06CC\u0686\u06CC\u062F\u0647 \u0648 \u062F\u0627\u0648\u0631\u06CC \u0645\u0642\u0627\u0644\u0647",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0",
    levelScore: 4,
    powerTier: "\u0639\u0627\u0644\u06CC",
    powerRank: 5,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u0641\u0648\u0642 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F4.\u06F0 \xB7 \u0639\u0627\u0644\u06CC",
    description: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u062F\u0644\u0627\u0644\u200C\u0647\u0627\u06CC \u067E\u06CC\u0686\u06CC\u062F\u0647 \u0648 \u062F\u0627\u0648\u0631\u06CC \u0645\u0642\u0627\u0644\u0647",
    thinkingLevel: "high",
    quotaMultiplier: 4
  },
  {
    id: "gpt-6-2-sol",
    apiModel: "gpt-6.2-sol",
    name: "GPT-6.2-Sol",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0645\u0646\u0637\u0642\u06CC \u0648 \u0633\u0627\u062E\u062A\u0627\u0631\u062F\u0647\u06CC \u0628\u0647 \u0645\u0642\u0627\u0644\u0647",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0645\u0646\u0637\u0642\u06CC \u0648 \u0633\u0627\u062E\u062A\u0627\u0631\u062F\u0647\u06CC \u0628\u0647 \u0645\u0642\u0627\u0644\u0647",
    thinkingLevel: "high",
    quotaMultiplier: 3
  },
  {
    id: "claude-sonnet-5-5",
    apiModel: "claude-sonnet-5-6",
    name: "Claude Sonnet 5.6",
    coreUseCase: "\u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u062D\u0631\u0641\u0647\u200C\u0627\u06CC \u0648 \u0627\u0635\u0644\u0627\u062D \u0644\u062D\u0646",
    intelligenceLevel: "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F2.\u06F5",
    levelScore: 2.5,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F2.\u06F5 \xB7 \u062E\u0648\u0628",
    description: "\u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u062D\u0631\u0641\u0647\u200C\u0627\u06CC \u0648 \u0627\u0635\u0644\u0627\u062D \u0644\u062D\u0646",
    thinkingLevel: "medium",
    quotaMultiplier: 2.5
  },
  {
    id: "gpt-6-1-terra",
    apiModel: "gpt-6.1-terra",
    name: "GPT-6.1-Terra",
    coreUseCase: "\u062A\u062F\u0648\u06CC\u0646 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0628\u062E\u0634\u200C\u0647\u0627",
    intelligenceLevel: "\u0646\u06AF\u0627\u0631\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0",
    levelScore: 2,
    powerTier: "\u0645\u062A\u0648\u0633\u0637",
    powerRank: 3,
    tierLabel: "\u0646\u06AF\u0627\u0631\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0 \xB7 \u0645\u062A\u0648\u0633\u0637",
    description: "\u062A\u062F\u0648\u06CC\u0646 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0628\u062E\u0634\u200C\u0647\u0627",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "gpt-6-luna",
    apiModel: "gpt-6-luna",
    name: "GPT-6-Luna",
    coreUseCase: "\u0627\u0635\u0644\u0627\u062D \u06AF\u0631\u0627\u0645\u0631\u06CC \u0648 \u0648\u06CC\u0631\u0627\u0633\u062A\u0627\u0631\u06CC \u0633\u0631\u06CC\u0639",
    intelligenceLevel: "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F1.\u06F5",
    levelScore: 1.5,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u0648\u06CC\u0631\u0627\u06CC\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F1.\u06F5 \xB7 \u0633\u0628\u06A9",
    description: "\u0627\u0635\u0644\u0627\u062D \u06AF\u0631\u0627\u0645\u0631\u06CC \u0648 \u0648\u06CC\u0631\u0627\u0633\u062A\u0627\u0631\u06CC \u0633\u0631\u06CC\u0639",
    thinkingLevel: "low",
    quotaMultiplier: 1.5
  },
  {
    id: "claude-haiku-5-5",
    apiModel: "claude-haiku-5-5",
    name: "Claude-Haiku-5-5",
    coreUseCase: "\u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0646\u06A9\u0627\u062A",
    intelligenceLevel: "\u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u06F1.\u06F0",
    levelScore: 1,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u06F1.\u06F0 \xB7 \u0633\u0628\u06A9",
    description: "\u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0646\u06A9\u0627\u062A",
    thinkingLevel: "low",
    quotaMultiplier: 1
  },
  {
    id: "deepseek-v4-1-flash",
    apiModel: "gapgpt/deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash (\u0645\u06CC\u0632\u0628\u0627\u0646\u06CC \u0627\u06CC\u0631\u0627\u0646)",
    coreUseCase: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u0628\u0627 \u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647\u06CC\u0646\u0647 \u0648 \u0647\u0632\u06CC\u0646\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0",
    levelScore: 1,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0 \xB7 \u0633\u0628\u06A9",
    description: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u0628\u0627 \u062F\u0633\u062A\u0631\u0633\u06CC \u0628\u0647\u06CC\u0646\u0647 \u0648 \u0647\u0632\u06CC\u0646\u0647 \u0627\u0642\u062A\u0635\u0627\u062F\u06CC",
    thinkingLevel: "low",
    quotaMultiplier: 1
  },
  {
    id: "gapgpt-gemma-26b-a4b",
    apiModel: "gapgpt-gemma-26b-a4b",
    name: "GapGPT Gemma 26B A4B",
    coreUseCase: "\u067E\u0631\u0633\u0634 \u0648 \u067E\u0627\u0633\u062E\u060C \u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u067E\u0627\u06CC\u0647 \u06F0.\u06F5",
    levelScore: 0.5,
    powerTier: "\u06A9\u0645",
    powerRank: 1,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u067E\u0627\u06CC\u0647 \u06F0.\u06F5 \xB7 \u06A9\u0645",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC \u0627\u0642\u062A\u0635\u0627\u062F\u06CC \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "minimal",
    quotaMultiplier: 0.5
  },
  {
    id: "gemini-helium",
    apiModel: "gemini-helium",
    name: "Gemini Helium",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644\u060C \u062E\u0644\u0627\u0635\u0647\u200C\u0633\u0627\u0632\u06CC \u0648 \u0628\u0627\u0632\u0646\u0648\u06CC\u0633\u06CC \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0",
    levelScore: 2,
    powerTier: "\u0645\u062A\u0648\u0633\u0637",
    powerRank: 3,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0 \xB7 \u0645\u062A\u0648\u0633\u0637",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Gemini Helium \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 1.5
  },
  {
    id: "gemini-3.1-pro-preview",
    apiModel: "gemini-3.1-pro-preview",
    name: "Gemini 3.1 Pro Preview",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644\u060C \u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Gemini 3.1 Pro Preview \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "gemini-4-argon",
    apiModel: "gemini-4-argon",
    name: "Gemini 4 Argon",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Gemini 4 Argon \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "gemini-4-carbon",
    apiModel: "gemini-4-carbon",
    name: "Gemini 4 Carbon",
    coreUseCase: "\u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Gemini 4 Carbon \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "grok-4.7",
    apiModel: "grok-4.7",
    name: "Grok 4.7",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644\u060C \u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Grok 4.7 \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "deepseek-v4.1-flash",
    apiModel: "deepseek-v4.1-flash",
    name: "DeepSeek V4.1 Flash (\u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F)",
    coreUseCase: "\u0645\u06A9\u0627\u0644\u0645\u0647\u060C \u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0648 \u067E\u0631\u062F\u0627\u0632\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0",
    levelScore: 1,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0 \xB7 \u0633\u0628\u06A9",
    description: "\u0646\u0633\u062E\u0647\u0654 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u0645\u062A\u0646\u06CC DeepSeek V4.1 Flash \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "low",
    quotaMultiplier: 1
  },
  {
    id: "deepseek-v4-pro",
    apiModel: "deepseek-v4-pro",
    name: "DeepSeek V4 Pro",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644 \u0648 \u062A\u062D\u0644\u06CC\u0644 \u0645\u062A\u0646\u200C\u0647\u0627\u06CC \u067E\u06CC\u0686\u06CC\u062F\u0647",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0",
    levelScore: 2,
    powerTier: "\u0645\u062A\u0648\u0633\u0637",
    powerRank: 3,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0 \xB7 \u0645\u062A\u0648\u0633\u0637",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC DeepSeek V4 Pro \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "qwen3.8-flash",
    apiModel: "qwen3.8-flash",
    name: "Qwen 3.8 Flash",
    coreUseCase: "\u067E\u0627\u0633\u062E \u0633\u0631\u06CC\u0639 \u0648 \u067E\u0631\u062F\u0627\u0632\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0",
    levelScore: 1,
    powerTier: "\u0633\u0628\u06A9",
    powerRank: 2,
    tierLabel: "\u067E\u0631\u062F\u0627\u0632\u0634 \u0633\u0631\u06CC\u0639 \u06F1.\u06F0 \xB7 \u0633\u0628\u06A9",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Qwen 3.8 Flash \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "low",
    quotaMultiplier: 1
  },
  {
    id: "kimi-3",
    apiModel: "kimi-3",
    name: "Kimi 3",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644\u060C \u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0",
    levelScore: 3,
    powerTier: "\u062E\u0648\u0628",
    powerRank: 4,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u067E\u06CC\u0634\u0631\u0641\u062A\u0647 \u06F3.\u06F0 \xB7 \u062E\u0648\u0628",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC Kimi 3 \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 2
  },
  {
    id: "glm-5.4",
    apiModel: "glm-5.4",
    name: "GLM 5.4",
    coreUseCase: "\u0627\u0633\u062A\u062F\u0644\u0627\u0644\u060C \u062A\u062D\u0644\u06CC\u0644 \u0648 \u0646\u06AF\u0627\u0631\u0634 \u0645\u062A\u0646",
    intelligenceLevel: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0",
    levelScore: 2,
    powerTier: "\u0645\u062A\u0648\u0633\u0637",
    powerRank: 3,
    tierLabel: "\u062A\u062D\u0644\u06CC\u0644 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u06F2.\u06F0 \xB7 \u0645\u062A\u0648\u0633\u0637",
    description: "\u0645\u062F\u0644 \u0645\u062A\u0646\u06CC GLM 5.4 \u062F\u0631 \u062F\u0631\u06AF\u0627\u0647 GapGPT",
    thinkingLevel: "medium",
    quotaMultiplier: 1.5
  }
];
var LEGACY_MODEL_MAP = {
  specialist: "gpt-6-3-astra",
  advanced: "gpt-6-2-sol",
  balanced: "claude-sonnet-5-5",
  "claude-opus-5-6": "claude-opus-5-5",
  "claude-sonnet-5-6": "claude-sonnet-5-5",
  lite: "claude-haiku-5-5",
  "gemini-gpt-flash": "gemini-flash",
  "gemini-3.5-flash-lite": "gemini-flash",
  "gpt-6.1-terra": "gpt-6-1-terra",
  "gpt-6.2-sol": "gpt-6-2-sol",
  "gpt-6.3-astra": "gpt-6-3-astra",
  "gapgpt/deepseek-v4.1-flash": "deepseek-v4-1-flash"
};
function normalizeModelId(rawId) {
  if (!rawId) return DEFAULT_MODEL_ID;
  if (AI_MODELS.some((m) => m.id === rawId)) return rawId;
  return LEGACY_MODEL_MAP[rawId] || DEFAULT_MODEL_ID;
}
function getModelConfig(rawId) {
  const id = normalizeModelId(rawId);
  return AI_MODELS.find((m) => m.id === id) || AI_MODELS.find((m) => m.id === DEFAULT_MODEL_ID);
}

// serverCostGuard.ts
import crypto5 from "node:crypto";
import fs5 from "node:fs";
import path5 from "node:path";

// serverGapPricing.ts
var GAPGPT_PRICING_URL = "https://gapgpt.ir/api/v1/pricing";
var PRICE_TTL_MS = 6e4;
var cache;
var pending;
var finitePrice = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
function parseGapPricing(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(rows)) throw new Error("\u067E\u0627\u0633\u062E \u062A\u0639\u0631\u0641\u0647 GapGPT \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.");
  const valid = rows.filter((r) => !!r && typeof r.model_name === "string" && typeof r.model_type === "string" && typeof r.pricing_type === "string");
  if (!valid.length) throw new Error("\u0641\u0647\u0631\u0633\u062A \u062A\u0639\u0631\u0641\u0647\u200C\u0647\u0627\u06CC GapGPT \u062E\u0627\u0644\u06CC \u0627\u0633\u062A.");
  return valid;
}
function tokenPriceFor(rows, model) {
  const matches = rows.filter((r) => r.model_name === model && r.model_type === "text" && r.pricing_type === "token");
  if (matches.length !== 1 || !finitePrice(matches[0].input_token_price) || !finitePrice(matches[0].output_token_price) || matches[0].input_token_price <= 0 || matches[0].output_token_price <= 0) throw new Error("\u062A\u0639\u0631\u0641\u0647 \u062A\u0648\u06A9\u0646\u06CC \u0645\u0639\u062A\u0628\u0631 \u0627\u06CC\u0646 \u0645\u062F\u0644 \u0645\u0648\u062C\u0648\u062F \u0646\u06CC\u0633\u062A.");
  return { inputUsd: matches[0].input_token_price, outputUsd: matches[0].output_token_price };
}
async function getGapPricing() {
  if (cache && Date.now() - cache.fetchedAt < PRICE_TTL_MS) return cache;
  if (!pending) {
    pending = (async () => {
      const res = await fetch(GAPGPT_PRICING_URL, {
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(1e4)
      });
      if (!res.ok) throw new Error(`GapGPT pricing: HTTP ${res.status}`);
      const data = parseGapPricing(await res.json());
      cache = { data, fetchedAt: Date.now() };
      return cache;
    })().finally(() => {
      pending = void 0;
    });
  }
  return pending;
}

// serverExchangeRate.ts
var WALLEX_MARKETS_URL = "https://api.wallex.ir/v1/markets";
var FX_TTL_MS = 3e4;
var quote;
var pending2;
function positive(v) {
  const n = typeof v === "number" || typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > 1e12) throw new Error("\u0646\u0631\u062E \u062A\u062A\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  return n;
}
function parseWallexQuote(payload, now = Date.now()) {
  const data = payload;
  const market = data?.result?.symbols?.USDTTMN;
  if (data?.success !== true || market?.symbol !== "USDTTMN" || market.baseAsset !== "USDT" || market.quoteAsset !== "TMN") {
    throw new Error("\u0628\u0627\u0632\u0627\u0631 \u062A\u062A\u0631/\u062A\u0648\u0645\u0627\u0646 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.");
  }
  const ask = positive(market.stats?.askPrice), bid = positive(market.stats?.bidPrice), last = positive(market.stats?.lastPrice);
  if (ask < bid || ask / bid > 1.1 || Math.max(ask, last) / Math.min(ask, last) > 1.1) {
    throw new Error("\u0627\u062E\u062A\u0644\u0627\u0641 \u0642\u06CC\u0645\u062A \u0628\u0627\u0632\u0627\u0631 \u062A\u062A\u0631 \u063A\u06CC\u0631\u0639\u0627\u062F\u06CC \u0627\u0633\u062A.");
  }
  return { buyToman: Math.ceil(Math.max(ask, last)), lastToman: last, fetchedAt: now, source: "Wallex USDTTMN" };
}
async function getExchangeQuote() {
  if (quote && Date.now() - quote.fetchedAt < FX_TTL_MS) return quote;
  if (!pending2) {
    pending2 = (async () => {
      const response = await fetch(WALLEX_MARKETS_URL, {
        headers: { Accept: "application/json", "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(8e3),
        redirect: "error"
      });
      if (!response.ok) throw new Error(`Wallex: HTTP ${response.status}`);
      quote = parseWallexQuote(await response.json());
      return quote;
    })().finally(() => {
      pending2 = void 0;
    });
  }
  return pending2;
}
function effectiveTomanPerUsd(q, safetyMarginPct = 10, costFloorToman = 0) {
  if (!Number.isFinite(safetyMarginPct) || safetyMarginPct < 0 || safetyMarginPct > 100 || !Number.isFinite(costFloorToman) || costFloorToman < 0) throw new Error("\u062A\u0646\u0638\u06CC\u0645 \u062A\u0628\u062F\u06CC\u0644 \u0627\u0631\u0632 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  return Math.ceil(Math.max(q.buyToman * (100 + safetyMarginPct) / 100, costFloorToman));
}

// serverCostGuard.ts
var WINDOW_MS = 30 * 24 * 60 * 60 * 1e3;
var isMoney = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e12;
var isPositiveInteger = (n) => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 1e7;
function parseCostPolicy(raw) {
  if (!raw) throw new Error("\u0633\u06CC\u0627\u0633\u062A \u0628\u0648\u062F\u062C\u0647 \u0648 \u062A\u0639\u0631\u0641\u0647 AI \u062F\u0631 \u0633\u0631\u0648\u0631 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  const p = JSON.parse(raw);
  if (!p || !isMoney(p.globalBudgetToman) || p.globalBudgetToman <= 0 || !isMoney(p.freeUserBudgetToman) || !isMoney(p.adminBudgetToman) || typeof p.paidRevenueFraction !== "number" || !Number.isFinite(p.paidRevenueFraction) || p.paidRevenueFraction <= 0 || p.paidRevenueFraction > 1 || !p.models || typeof p.models !== "object" || Array.isArray(p.models) || p.tomanPerUsd !== void 0 && (!isMoney(p.tomanPerUsd) || p.tomanPerUsd <= 0) || p.fxSafetyMarginPct !== void 0 && (typeof p.fxSafetyMarginPct !== "number" || !Number.isFinite(p.fxSafetyMarginPct) || p.fxSafetyMarginPct < 0 || p.fxSafetyMarginPct > 100) || p.maxInputTokens !== void 0 && !isPositiveInteger(p.maxInputTokens) || p.maxOutputTokens !== void 0 && !isPositiveInteger(p.maxOutputTokens)) {
    throw new Error("\u0633\u06CC\u0627\u0633\u062A \u0647\u0632\u06CC\u0646\u0647 AI \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
  return p;
}
function getTariff(policy, model, now = Date.now()) {
  if (!Object.hasOwn(policy.models, model)) throw new Error("\u062A\u0639\u0631\u0641\u0647 \u0645\u0639\u062A\u0628\u0631 \u0628\u0631\u0627\u06CC \u0627\u06CC\u0646 \u0645\u062F\u0644 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  const tariff = policy.models[model];
  if (!tariff || !isMoney(tariff.inputTomanPerMillion) || tariff.inputTomanPerMillion <= 0 || !isMoney(tariff.outputTomanPerMillion) || tariff.outputTomanPerMillion <= 0 || !isPositiveInteger(tariff.maxInputTokens) || !isPositiveInteger(tariff.maxOutputTokens) || !Number.isFinite(Date.parse(tariff.validUntil)) || Date.parse(tariff.validUntil) <= now || tariff.imageInputTokensUpperBound !== void 0 && !isPositiveInteger(tariff.imageInputTokensUpperBound)) {
    throw new Error("\u062A\u0639\u0631\u0641\u0647 \u06CC\u0627 \u0633\u0642\u0641 \u062A\u0648\u06A9\u0646 \u0627\u06CC\u0646 \u0645\u062F\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u06CC\u0627 \u0645\u0646\u0642\u0636\u06CC \u0627\u0633\u062A.");
  }
  return tariff;
}
async function resolveModelTariff(policy, model) {
  const override = Object.hasOwn(policy.models, model) ? getTariff(policy, model) : void 0;
  if (!policy.maxInputTokens || !policy.maxOutputTokens) throw new Error("\u0633\u0642\u0641 \u062A\u0648\u06A9\u0646 \u0633\u0631\u0648\u0631 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  const [snapshot, exchange] = await Promise.all([getGapPricing(), getExchangeQuote()]);
  const exchangeToman = effectiveTomanPerUsd(exchange, policy.fxSafetyMarginPct ?? 10, policy.tomanPerUsd);
  const rate = tokenPriceFor(snapshot.data, model);
  const tariff = {
    inputTomanPerMillion: Math.max(Math.ceil(rate.inputUsd * exchangeToman), override?.inputTomanPerMillion ?? 0),
    outputTomanPerMillion: Math.max(Math.ceil(rate.outputUsd * exchangeToman), override?.outputTomanPerMillion ?? 0),
    maxInputTokens: Math.min(272e3, policy.maxInputTokens, override?.maxInputTokens ?? policy.maxInputTokens),
    maxOutputTokens: Math.min(policy.maxOutputTokens, override?.maxOutputTokens ?? policy.maxOutputTokens),
    imageInputTokensUpperBound: override?.imageInputTokensUpperBound,
    validUntil: new Date(Math.min(snapshot.fetchedAt + PRICE_TTL_MS, exchange.fetchedAt + FX_TTL_MS, override ? Date.parse(override.validUntil) : Infinity)).toISOString(),
    usdInputRate: rate.inputUsd,
    usdOutputRate: rate.outputUsd,
    effectiveFxToman: exchangeToman,
    fxFetchedAt: new Date(exchange.fetchedAt).toISOString()
  };
  return getTariff({ ...policy, models: { [model]: tariff } }, model);
}
function calculateCost(tariff, inputTokens, outputTokens) {
  if (!Number.isSafeInteger(inputTokens) || inputTokens < 0 || !Number.isSafeInteger(outputTokens) || outputTokens < 0) throw new Error("\u0645\u0635\u0631\u0641 \u062A\u0648\u06A9\u0646 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  const cost = Math.ceil(inputTokens * tariff.inputTomanPerMillion / 1e6 + outputTokens * tariff.outputTomanPerMillion / 1e6);
  if (!Number.isSafeInteger(cost)) throw new Error("\u0647\u0632\u06CC\u0646\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  return cost;
}
var SERVICE_FEE_PERCENT = 7;
var TAX_PERCENT = 10;
function retailPrice(baseCostToman) {
  if (!Number.isSafeInteger(baseCostToman) || baseCostToman < 0) throw new Error("\u0645\u0628\u0644\u063A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  const preTaxToman = Math.ceil(baseCostToman * (100 + SERVICE_FEE_PERCENT) / 100);
  const taxToman = Math.ceil(preTaxToman * TAX_PERCENT / 100);
  return { preTaxToman, taxToman, totalToman: preTaxToman + taxToman };
}
function maxCostForRetailBudget(budget) {
  let candidate = Math.max(0, Math.floor(budget / 1.177));
  while (candidate > 0 && retailPrice(candidate).totalToman > budget) candidate--;
  return candidate;
}
function estimateInputLimit(system, steps, tariff) {
  let tokens = 128 + Buffer.byteLength(system, "utf8");
  for (const step of steps) {
    tokens += 64;
    if (!Array.isArray(step.content)) throw new Error("\u0633\u0627\u062E\u062A\u0627\u0631 \u067E\u06CC\u0627\u0645 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    for (const block of step.content) {
      if (block.type === "text" && typeof block.text === "string") {
        tokens += 16 + Buffer.byteLength(block.text, "utf8");
      } else if (block.type === "image") {
        if (!tariff.imageInputTokensUpperBound) throw new Error("\u0633\u0642\u0641 \u0647\u0632\u06CC\u0646\u0647 \u0648\u0631\u0648\u062F\u06CC \u062A\u0635\u0648\u06CC\u0631 \u0628\u0631\u0627\u06CC \u0627\u06CC\u0646 \u0645\u062F\u0644 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
        tokens += tariff.imageInputTokensUpperBound;
      } else {
        throw new Error("\u0646\u0648\u0639 \u0648\u0631\u0648\u062F\u06CC \u0628\u062F\u0648\u0646 \u062A\u0639\u0631\u0641\u0647 \u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
      }
    }
  }
  if (tokens > 272e3) throw new Error("\u0628\u0631\u0622\u0648\u0631\u062F \u0648\u0631\u0648\u062F\u06CC \u0627\u0632 \u0633\u0642\u0641 \u062A\u0639\u0631\u0641\u0647 \u067E\u0627\u06CC\u0647 (\u06F2\u06F7\u06F2 \u0647\u0632\u0627\u0631 \u062A\u0648\u06A9\u0646) \u0628\u06CC\u0634\u062A\u0631 \u0627\u0633\u062A.");
  if (tokens > tariff.maxInputTokens) throw new Error("\u062D\u062C\u0645 \u0648\u0631\u0648\u062F\u06CC \u0627\u0632 \u0633\u0642\u0641 \u0627\u0645\u0646 \u0627\u06CC\u0646 \u0645\u062F\u0644 \u0628\u06CC\u0634\u062A\u0631 \u0627\u0633\u062A\u061B \u0645\u062A\u0646 \u0631\u0627 \u0628\u0647 \u0686\u0646\u062F \u0628\u062E\u0634 \u062A\u0642\u0633\u06CC\u0645 \u06A9\u0646\u06CC\u062F.");
  return tokens;
}
function monthlyUserBudget(policy, user) {
  if (user.role === "admin") return Math.floor(policy.adminBudgetToman);
  const price = user.planPriceToman;
  if (price === void 0 || !isMoney(price) || price <= 0) return Math.floor(policy.freeUserBudgetToman);
  const months = user.billingCycle === "yearly" ? 12 : user.billingCycle === "quarterly" ? 3 : 1;
  return Math.floor(price * policy.paidRevenueFraction / months);
}
var CostLedger = class {
  constructor(filename) {
    this.filename = filename;
  }
  read() {
    if (!fs5.existsSync(this.filename)) return [];
    const data = JSON.parse(fs5.readFileSync(this.filename, "utf8"));
    if (!Array.isArray(data) || !data.every((x) => x && typeof x.id === "string" && typeof x.userId === "string" && typeof x.model === "string" && Number.isFinite(Date.parse(x.createdAt)) && isMoney(x.reservedToman) && isMoney(x.chargedToman) && isPositiveInteger(x.inputLimit) && isPositiveInteger(x.outputLimit) && ["reserved", "reported", "unreported", "cancelled"].includes(x.state))) throw new Error("\u062F\u0641\u062A\u0631 \u0647\u0632\u06CC\u0646\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    return data;
  }
  write(entries) {
    fs5.mkdirSync(path5.dirname(this.filename), { recursive: true, mode: 448 });
    const tmp = this.filename + "." + crypto5.randomBytes(8).toString("hex") + ".tmp";
    try {
      fs5.writeFileSync(tmp, JSON.stringify(entries), { mode: 384, flag: "wx" });
      fs5.renameSync(tmp, this.filename);
    } finally {
      if (fs5.existsSync(tmp)) fs5.unlinkSync(tmp);
    }
  }
  locked(work) {
    fs5.mkdirSync(path5.dirname(this.filename), { recursive: true, mode: 448 });
    const lock = this.filename + ".lock";
    const fd = fs5.openSync(lock, "wx", 384);
    try {
      return work();
    } finally {
      fs5.closeSync(fd);
      fs5.unlinkSync(lock);
    }
  }
  totals(entries, userId, now) {
    const active = entries.filter((e) => e.state !== "cancelled" && (e.state === "reserved" || Date.parse(e.createdAt) >= now - WINDOW_MS));
    return {
      globalSpentToman: active.reduce((s, e) => s + e.chargedToman, 0),
      userSpentToman: active.filter((e) => e.userId === userId).reduce((s, e) => s + (e.customerChargedToman ?? retailPrice(e.chargedToman).totalToman), 0),
      customerTotalToman: active.reduce((s, e) => s + (e.customerChargedToman ?? retailPrice(e.chargedToman).totalToman), 0),
      unreportedCount: active.filter((e) => e.state === "unreported" || e.state === "reserved").length,
      unreportedUserCount: active.filter((e) => e.userId === userId && (e.state === "unreported" || e.state === "reserved")).length
    };
  }
  summary(userId, now = Date.now()) {
    return this.totals(this.read(), userId, now);
  }
  reserve(options) {
    return this.locked(() => {
      const { userId, model, tariff, inputLimit, outputLimit, globalBudgetToman, userBudgetToman } = options;
      const now = options.now ?? Date.now();
      if (!isPositiveInteger(inputLimit) || !isPositiveInteger(outputLimit) || inputLimit > tariff.maxInputTokens || outputLimit > tariff.maxOutputTokens) throw new Error("\u0633\u0642\u0641 \u062A\u0648\u06A9\u0646 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
      const entries = this.read();
      const totals = this.totals(entries, userId, now);
      const cost = calculateCost(tariff, inputLimit, outputLimit);
      const customerCharge = retailPrice(cost).totalToman;
      if (totals.globalSpentToman + cost > globalBudgetToman) throw new Error("\u0628\u0648\u062F\u062C\u0647 \u06F3\u06F0 \u0631\u0648\u0632\u0647 \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u06A9\u0644 \u0633\u0627\u0645\u0627\u0646\u0647 \u06A9\u0627\u0641\u06CC \u0646\u06CC\u0633\u062A.");
      if (totals.userSpentToman + customerCharge > userBudgetToman) throw new Error("\u0628\u0648\u062F\u062C\u0647 \u06F3\u06F0 \u0631\u0648\u0632\u0647 \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u062D\u0633\u0627\u0628 \u0634\u0645\u0627 \u0628\u0631\u0627\u06CC \u0627\u06CC\u0646 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u06A9\u0627\u0641\u06CC \u0646\u06CC\u0633\u062A.");
      const entry = {
        id: crypto5.randomUUID(),
        userId,
        model,
        createdAt: new Date(now).toISOString(),
        inputLimit,
        outputLimit,
        tariff: { ...tariff },
        reservedToman: cost,
        chargedToman: cost,
        customerReservedToman: customerCharge,
        customerChargedToman: customerCharge,
        state: "reserved"
      };
      this.write([...entries, entry]);
      return entry;
    });
  }
  settle(id, usage) {
    return this.locked(() => {
      const entries = this.read();
      const e = entries.find((x) => x.id === id);
      if (!e) throw new Error("\u0631\u0632\u0631\u0648 \u0647\u0632\u06CC\u0646\u0647 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.");
      if (e.state !== "reserved") return e;
      if (usage) {
        e.chargedToman = calculateCost(e.tariff, usage.inputTokens, usage.outputTokens);
        e.customerChargedToman = retailPrice(e.chargedToman).totalToman;
        e.usage = usage;
        e.state = "reported";
      } else {
        e.state = "unreported";
      }
      this.write(entries);
      return e;
    });
  }
  // Cancel only when the caller knows no upstream request was sent.
  cancelUnsent(id) {
    return this.locked(() => {
      const entries = this.read();
      const e = entries.find((x) => x.id === id);
      if (e?.state !== "reserved") return;
      e.state = "cancelled";
      e.chargedToman = 0;
      e.customerChargedToman = 0;
      this.write(entries);
    });
  }
};
function parseProviderUsage(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const u = raw;
  const input = u.prompt_tokens, output = u.completion_tokens;
  if (typeof input !== "number" || !Number.isSafeInteger(input) || input <= 0 || typeof output !== "number" || !Number.isSafeInteger(output) || output < 0) return void 0;
  if (typeof u.total_tokens === "number" && u.total_tokens !== input + output) return void 0;
  return { inputTokens: input, outputTokens: output };
}
var costLedger = new CostLedger(path5.resolve(process.cwd(), ".data", "ai-cost-ledger.json"));
var policyFile = path5.resolve(process.cwd(), ".data", "ai-cost-policy.json");
function readCostPolicy() {
  return parseCostPolicy(fs5.existsSync(policyFile) ? fs5.readFileSync(policyFile, "utf8") : process.env.DANORA_AI_COST_POLICY);
}
function saveCostPolicy(raw) {
  const policy = parseCostPolicy(JSON.stringify(raw));
  if (!policy.maxInputTokens || !policy.maxOutputTokens) throw new Error("\u0633\u0642\u0641 \u0648\u0631\u0648\u062F\u06CC \u0648 \u062E\u0631\u0648\u062C\u06CC \u0628\u0627\u06CC\u062F \u0645\u0634\u062E\u0635 \u0628\u0627\u0634\u062F.");
  for (const model of Object.keys(policy.models)) getTariff(policy, model);
  fs5.mkdirSync(path5.dirname(policyFile), { recursive: true, mode: 448 });
  const tmp = policyFile + "." + crypto5.randomBytes(8).toString("hex") + ".tmp";
  try {
    fs5.writeFileSync(tmp, JSON.stringify(policy, null, 2), { flag: "wx", mode: 384 });
    fs5.renameSync(tmp, policyFile);
  } finally {
    if (fs5.existsSync(tmp)) fs5.unlinkSync(tmp);
  }
  return policy;
}

// server.ts
var app = express();
var PORT = Number(process.env.PORT || 3e3);
var isProd = process.env.NODE_ENV === "production";
app.use(express.json({ limit: "25mb" }));
var ALLOWED_IMAGE_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif"
]);
var ALLOWED_DOC_MIMES = /* @__PURE__ */ new Set(["application/pdf"]);
function buildMarkdownTable(rows) {
  const cleaned = rows.filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? "").trim() !== "")).slice(0, 120);
  if (cleaned.length === 0) return "";
  const maxCols = Math.min(20, Math.max(...cleaned.map((r) => r.length)));
  const norm = (row) => Array.from(
    { length: maxCols },
    (_, i) => String(row[i] ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim()
  );
  const header = norm(cleaned[0]);
  const sep = header.map(() => "---");
  const lines = [
    `| ${header.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...cleaned.slice(1).map((r) => `| ${norm(r).join(" | ")} |`)
  ];
  return lines.join("\n");
}
function sanitizeFileName(name) {
  return path6.basename(String(name || "file")).slice(0, 160);
}
app.get("/api/health", (_req, res) => {
  const provider = readAdminConfig().providers.find((p) => p.id === "gapgpt");
  const hasKey = Boolean(getGapGptApiKey());
  res.json({ ok: true, hasKey, gapGptConfigured: Boolean(provider?.enabled && hasKey && isSupportedGapUrl(provider.baseUrl)) });
});
app.get("/api/platform/config", (_req, res) => {
  res.json(getPublicPlatformConfig());
});
app.get("/api/models/pricing", async (_req, res) => {
  try {
    const [snapshot, exchange] = await Promise.all([getGapPricing(), getExchangeQuote()]);
    let policy;
    try {
      policy = readCostPolicy();
    } catch {
    }
    const fxToman = effectiveTomanPerUsd(exchange, policy?.fxSafetyMarginPct ?? 10, policy?.tomanPerUsd);
    const data = snapshot.data.map((row) => {
      let inputTomanPerMillion = null, outputTomanPerMillion = null;
      try {
        const rate = tokenPriceFor(snapshot.data, row.model_name);
        if (policy) {
          const tariff = policy.models[row.model_name];
          if (tariff && Date.parse(tariff.validUntil) <= Date.now()) throw new Error("expired policy");
          inputTomanPerMillion = Math.max(Math.ceil(rate.inputUsd * fxToman), tariff?.inputTomanPerMillion ?? 0);
          outputTomanPerMillion = Math.max(Math.ceil(rate.outputUsd * fxToman), tariff?.outputTomanPerMillion ?? 0);
        } else {
          inputTomanPerMillion = Math.ceil(rate.inputUsd * fxToman);
          outputTomanPerMillion = Math.ceil(rate.outputUsd * fxToman);
        }
      } catch {
      }
      const input = inputTomanPerMillion === null ? null : retailPrice(inputTomanPerMillion);
      const output = outputTomanPerMillion === null ? null : retailPrice(outputTomanPerMillion);
      const { input_token_price: _inputUsd, output_token_price: _outputUsd, cached_input_price: _cachedUsd, ...publicRow } = row;
      return {
        ...publicRow,
        inputTomanPerMillion: input?.totalToman ?? null,
        outputTomanPerMillion: output?.totalToman ?? null,
        inputPreTaxToman: input?.preTaxToman ?? null,
        outputPreTaxToman: output?.preTaxToman ?? null,
        inputTaxToman: input?.taxToman ?? null,
        outputTaxToman: output?.taxToman ?? null
      };
    });
    res.json({
      data,
      currency: "USD",
      tokenQuoteCurrency: "TOMAN",
      tokenUnit: 1e6,
      fetchedAt: new Date(snapshot.fetchedAt).toISOString(),
      exchange: { buyToman: exchange.buyToman, lastToman: exchange.lastToman, fetchedAt: exchange.fetchedAt, source: exchange.source },
      budgetConfigured: Boolean(policy),
      taxPct: TAX_PERCENT
    });
  } catch {
    res.status(503).json({ error: "\u062A\u0639\u0631\u0641\u0647 \u0631\u0633\u0645\u06CC GapGPT \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A\u061B \u0642\u06CC\u0645\u062A \u062C\u0627\u06CC\u06AF\u0632\u06CC\u0646 \u062A\u062E\u0645\u06CC\u0646\u06CC \u0646\u0645\u0627\u06CC\u0634 \u062F\u0627\u062F\u0647 \u0646\u0645\u06CC\u200C\u0634\u0648\u062F." });
  }
});
app.get("/api/models/quote", requireAuth, async (req, res) => {
  try {
    const id = String(req.query.modelId || "");
    const model = AI_MODELS.find((m) => m.id === id);
    const user = req.authUser;
    const summary = user.subscriptionSummary ?? resolveUserSubscriptionSummary(user);
    if (!model || isModelDisabledByAdmin(id) || user.role !== "admin" && model.powerRank > summary.allowedPowerRank) {
      res.status(403).json({ error: "\u0645\u062F\u0644 \u062F\u0631 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0641\u0639\u0644\u06CC \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A." });
      return;
    }
    const tariff = await resolveModelTariff(readCostPolicy(), model.apiModel);
    res.json({
      modelId: id,
      input: retailPrice(tariff.inputTomanPerMillion),
      output: retailPrice(tariff.outputTomanPerMillion),
      taxPct: TAX_PERCENT,
      validUntil: tariff.validUntil,
      tokenUnit: 1e6
    });
  } catch {
    res.status(503).json({ error: "\u062A\u0639\u0631\u0641\u0647 \u0645\u0639\u062A\u0628\u0631 \u0627\u06CC\u0646 \u0645\u062F\u0644 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A." });
  }
});
app.get("/api/alerts/active", requireAuth, (req, res) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  const { todayTokens, todayRequests } = getUserTodayTotals(user.id);
  const limits = getEffectiveLimitsForUser(user.id);
  const alerts = getActiveAlertsForUser({
    userId: user.id,
    accountType: user.accountType,
    todayTokens,
    tokenLimit: limits.tokenLimit,
    todayRequests,
    requestLimit: limits.requestLimit
  });
  res.json({ alerts });
});
app.get("/api/auth/status", handleAuthStatus);
app.get("/api/auth/captcha", handleGetCaptcha);
app.post("/api/auth/admin/setup", handleAdminSetup);
app.post("/api/auth/register", (req, res) => {
  const cfg = readAdminConfig();
  if (!cfg.platform.allowRegistration) {
    res.status(403).json({
      error: "\u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u06A9\u0627\u0631\u0628\u0631 \u062C\u062F\u06CC\u062F \u0645\u0648\u0642\u062A\u0627\u064B \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645 \u0645\u062A\u0648\u0642\u0641 \u0634\u062F\u0647 \u0627\u0633\u062A."
    });
    return;
  }
  void handleRegister(req, res);
});
app.post("/api/auth/login", handleLogin);
app.get("/api/auth/me", requireAuth, handleGetMe);
app.put("/api/auth/profile", requireAuth, handleUpdateProfile);
app.post("/api/auth/logout", requireAuth, handleLogout);
app.get("/api/usage", requireAuth, (req, res) => {
  const user = req.authUser;
  const usage = buildUserUsageSummary(user.id);
  let aiBudget = { configured: false };
  try {
    const policy = readCostPolicy();
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const budgetToman = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    aiBudget = {
      configured: true,
      budgetToman,
      spentOrReservedToman: totals.userSpentToman,
      remainingToman: Math.max(0, budgetToman - totals.userSpentToman),
      windowDays: 30,
      unreportedCount: totals.unreportedUserCount
    };
  } catch {
  }
  res.json({ ...usage, aiBudget, subscriptionSummary: user.subscriptionSummary ?? resolveUserSubscriptionSummary(user) });
});
app.get("/api/usage/ai-budget", requireAuth, (req, res) => {
  try {
    const user = req.authUser;
    const policy = readCostPolicy();
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const budgetToman = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    res.json({ budgetToman, spentOrReservedToman: totals.userSpentToman, remainingToman: Math.max(0, budgetToman - totals.userSpentToman), windowDays: 30, unreportedCount: totals.unreportedUserCount });
  } catch {
    res.status(503).json({ error: "\u0633\u06CC\u0627\u0633\u062A \u0628\u0648\u062F\u062C\u0647 AI \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u06CC\u0627 \u062F\u0641\u062A\u0631 \u0647\u0632\u06CC\u0646\u0647 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A." });
  }
});
app.get("/api/admin/ai-costs", requireAuth, requireAdmin, async (_req, res) => {
  let policy = null;
  try {
    policy = readCostPolicy();
  } catch {
  }
  let exchange = null;
  try {
    const q = await getExchangeQuote();
    exchange = { ...q, effectiveTomanPerUsd: effectiveTomanPerUsd(q, policy?.fxSafetyMarginPct ?? 10, policy?.tomanPerUsd) };
  } catch {
  }
  try {
    const totals = costLedger.summary("");
    res.json({
      configured: Boolean(policy),
      policy,
      exchange,
      globalBudgetToman: policy?.globalBudgetToman ?? 0,
      globalSpentOrReservedToman: totals.globalSpentToman,
      unreportedCount: totals.unreportedCount,
      windowDays: 30,
      customerTotalToman: totals.customerTotalToman,
      serviceFeePct: SERVICE_FEE_PERCENT,
      taxPct: TAX_PERCENT
    });
  } catch {
    res.status(503).json({ error: "\u062F\u0641\u062A\u0631 \u0647\u0632\u06CC\u0646\u0647 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A\u061B \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u062F\u0644 \u0645\u062A\u0648\u0642\u0641 \u0627\u0633\u062A." });
  }
});
app.put("/api/admin/ai-cost-policy", requireAuth, requireAdmin, (req, res) => {
  try {
    const policy = saveCostPolicy(req.body);
    res.json({ policy });
  } catch {
    res.status(400).json({ error: "\u0628\u0648\u062F\u062C\u0647\u060C \u0636\u0631\u06CC\u0628 \u062F\u0631\u0622\u0645\u062F\u060C \u0633\u0642\u0641 \u062A\u0648\u06A9\u0646 \u06CC\u0627 \u062A\u0639\u0631\u0641\u0647 \u0627\u062E\u062A\u0635\u0627\u0635\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." });
  }
});
app.get("/api/account/service-desk", requireAuth, (req, res) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  res.json(buildUserServiceDesk(user.id));
});
app.post("/api/account/sessions/revoke-others", requireAuth, (req, res) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  const removed = revokeOtherUserSessions(user.id, req.authRawToken);
  res.json({ ok: true, removed, serviceDesk: buildUserServiceDesk(user.id) });
});
app.post("/api/account/purchases", requireAuth, (req, res) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return;
  }
  const planId = String(req.body?.planId || "").trim();
  const gatewayId = String(req.body?.gatewayId || "").trim();
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 180) : "";
  const wantSandboxComplete = req.body?.completeSandbox === true;
  const cfg = readAdminConfig();
  const plan = cfg.plans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(400).json({ error: "\u067E\u0644\u0646 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0641\u0639\u0627\u0644 \u06CC\u0627 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." });
    return;
  }
  if (plan.priceToman <= 0) {
    const subRes = upsertUserSubscription({
      userId: user.id,
      planId: plan.id,
      status: "active",
      note: note || "\u0641\u0639\u0627\u0644\u200C\u0633\u0627\u0632\u06CC \u067E\u0644\u0646 \u067E\u0627\u06CC\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646"
    });
    if (!subRes.ok) {
      res.status(400).json({ error: subRes.error });
      return;
    }
    const refreshedUser2 = {
      ...user,
      subscriptionSummary: resolveUserSubscriptionSummary(user)
    };
    res.status(200).json({
      purchase: null,
      serviceDesk: buildUserServiceDesk(user.id),
      user: refreshedUser2
    });
    return;
  }
  const gateway = getPaymentGatewaysPublic().find((g) => g.id === gatewayId && g.enabled);
  if (!gateway) {
    res.status(400).json({ error: "\u062F\u0631\u06AF\u0627\u0647 \u067E\u0631\u062F\u0627\u062E\u062A \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u062F\u0631 \u062D\u0627\u0644 \u062D\u0627\u0636\u0631 \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A." });
    return;
  }
  if (plan.priceToman < gateway.minAmountToman) {
    res.status(400).json({
      error: `\u062D\u062F\u0627\u0642\u0644 \u0645\u0628\u0644\u063A \u0642\u0627\u0628\u0644 \u067E\u0631\u062F\u0627\u0632\u0634 \u062F\u0631 ${gateway.name} \u0628\u0631\u0627\u0628\u0631 ${gateway.minAmountToman.toLocaleString("fa-IR")} \u062A\u0648\u0645\u0627\u0646 \u0627\u0633\u062A.`
    });
    return;
  }
  if (wantSandboxComplete && (process.env.NODE_ENV === "production" || !gateway.sandbox)) {
    res.status(400).json({ error: "\u0641\u0639\u0627\u0644\u200C\u0633\u0627\u0632\u06CC \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC \u062F\u0631 \u0627\u06CC\u0646 \u0645\u062D\u06CC\u0637 \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A." });
    return;
  }
  const isInstantSandbox = wantSandboxComplete;
  const result = recordPurchase({
    userId: user.id,
    userName: user.name,
    userIdentifier: user.username || user.email || user.id,
    planId: plan.id,
    amountToman: plan.priceToman,
    gatewayId: gateway.id,
    status: isInstantSandbox ? "paid" : "pending",
    note: note || (isInstantSandbox ? `\u067E\u0631\u062F\u0627\u062E\u062A \u0645\u0648\u0641\u0642 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC (${gateway.name})` : `\u0633\u0641\u0627\u0631\u0634 \u06A9\u0627\u0631\u0628\u0631 \u0627\u0632 \u0635\u0641\u062D\u0647 \u0627\u0634\u062A\u0631\u0627\u06A9\u200C\u0647\u0627 (${gateway.sandbox ? "\u062F\u0631\u06AF\u0627\u0647 \u0622\u0632\u0645\u0627\u06CC\u0634\u06CC" : "\u062F\u0631\u06AF\u0627\u0647 \u0628\u0627\u0646\u06A9\u06CC"})`)
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  const refreshedUser = {
    ...user,
    subscriptionSummary: resolveUserSubscriptionSummary(user)
  };
  res.status(201).json({
    purchase: result.purchase,
    serviceDesk: buildUserServiceDesk(user.id),
    user: refreshedUser
  });
});
app.get("/api/workspace", requireAuth, handleGetWorkspace);
app.put("/api/workspace", requireAuth, handlePutWorkspace);
app.get("/api/admin/overview", requireAuth, requireAdmin, (_req, res) => {
  res.json(buildAdminOverview());
});
app.put("/api/admin/quotas/global", requireAuth, requireAdmin, (req, res) => {
  const tokenLimit = Number(req.body?.globalTokenLimit);
  const requestLimit = Number(req.body?.globalRequestLimit);
  if (!Number.isFinite(tokenLimit) || tokenLimit < 1e3 || !Number.isFinite(requestLimit) || requestLimit < 1) {
    res.status(400).json({ error: "\u0645\u0642\u0627\u062F\u06CC\u0631 \u0633\u0642\u0641 \u062A\u0648\u06A9\u0646 \u0648 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A\u0646\u062F." });
    return;
  }
  const updated = updateGlobalQuotas(tokenLimit, requestLimit);
  updatePlatformControlSettings({
    defaultAccountQuotaTokens: updated.globalTokenLimit,
    defaultAccountQuotaRequests: updated.globalRequestLimit
  });
  res.json(buildAdminOverview());
});
app.put("/api/admin/platform", requireAuth, requireAdmin, (req, res) => {
  const updated = updatePlatformControlSettings(req.body || {});
  if (typeof req.body?.defaultAccountQuotaTokens === "number" || typeof req.body?.defaultAccountQuotaRequests === "number") {
    updateGlobalQuotas(updated.defaultAccountQuotaTokens, updated.defaultAccountQuotaRequests);
  }
  res.json(buildAdminOverview());
});
app.post("/api/admin/users", requireAuth, requireAdmin, async (req, res) => {
  const created = await createUserByAdmin({
    name: String(req.body?.name || ""),
    identifier: String(req.body?.identifier || ""),
    password: String(req.body?.password || ""),
    role: req.body?.role === "admin" ? "admin" : "user",
    accountType: req.body?.accountType === "researcher" ? "researcher" : "student",
    profile: req.body?.profile
  });
  if (!created.ok) {
    res.status(created.status).json({ error: created.error });
    return;
  }
  res.status(201).json({ user: created.user, overview: buildAdminOverview() });
});
app.put("/api/admin/users/:userId", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  if (!targetUserId) {
    res.status(400).json({ error: "\u0634\u0646\u0627\u0633\u0647 \u06A9\u0627\u0631\u0628\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." });
    return;
  }
  if (targetUserId === req.authUser?.id && (req.body?.disabled === true || req.body?.role === "user")) {
    res.status(400).json({ error: "\u0646\u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0641\u0639\u0644\u06CC \u062E\u0648\u062F \u0631\u0627 \u063A\u06CC\u0631\u0641\u0639\u0627\u0644 \u06CC\u0627 \u0645\u062D\u062F\u0648\u062F \u06A9\u0646\u06CC\u062F." });
    return;
  }
  if (req.body?.role === "admin" || req.body?.role === "user" || typeof req.body?.disabled === "boolean" || req.body?.accountType === "student" || req.body?.accountType === "researcher" || typeof req.body?.name === "string" || req.body?.profile && typeof req.body.profile === "object") {
    const flagRes = updateUserAdminFlags(targetUserId, {
      role: req.body?.role === "admin" || req.body?.role === "user" ? req.body.role : void 0,
      disabled: typeof req.body?.disabled === "boolean" ? req.body.disabled : void 0,
      accountType: req.body?.accountType === "student" || req.body?.accountType === "researcher" ? req.body.accountType : void 0,
      name: typeof req.body?.name === "string" ? req.body.name : void 0,
      profile: req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : void 0
    });
    if (!flagRes.ok) {
      res.status(flagRes.status).json({ error: flagRes.error });
      return;
    }
  }
  if ("customTokenLimit" in (req.body || {}) || "customRequestLimit" in (req.body || {})) {
    const tLim = req.body.customTokenLimit === null || req.body.customTokenLimit === "" ? null : Number(req.body.customTokenLimit);
    const rLim = req.body.customRequestLimit === null || req.body.customRequestLimit === "" ? null : Number(req.body.customRequestLimit);
    updateUserQuotaOverride(
      targetUserId,
      tLim !== null && Number.isFinite(tLim) ? tLim : null,
      rLim !== null && Number.isFinite(rLim) ? rLim : null
    );
  }
  res.json(buildAdminOverview());
});
app.post("/api/admin/users/:userId/revoke-sessions", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  const result = revokeUserSessionsByAdmin(targetUserId);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});
app.delete("/api/admin/users/:userId", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  const result = deleteUserAccountByAdmin(targetUserId, req.authUser?.id || "");
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});
app.post("/api/admin/users/:userId/reset-usage", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  if (!targetUserId) {
    res.status(400).json({ error: "\u0634\u0646\u0627\u0633\u0647 \u06A9\u0627\u0631\u0628\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A." });
    return;
  }
  const removed = resetUserTodayUsage(targetUserId);
  res.json({ ok: true, removed, overview: buildAdminOverview() });
});
app.get("/api/admin/users/:userId/dossier", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  const dossier = buildAdminUserDossier(targetUserId);
  if (!dossier) {
    res.status(404).json({ error: "\u067E\u0631\u0648\u0646\u062F\u0647 \u06A9\u0627\u0631\u0628\u0631 \u0645\u0648\u0631\u062F \u0646\u0638\u0631 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." });
    return;
  }
  res.json(dossier);
});
app.post("/api/admin/plans", requireAuth, requireAdmin, (req, res) => {
  const result = upsertPlan({ ...req.body || {}, id: void 0 });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ plan: result.plan, overview: buildAdminOverview() });
});
app.put("/api/admin/plans/:id", requireAuth, requireAdmin, (req, res) => {
  const result = upsertPlan({ ...req.body || {}, id: String(req.params.id || "") });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan, overview: buildAdminOverview() });
});
app.delete("/api/admin/plans/:id", requireAuth, requireAdmin, (req, res) => {
  const result = deletePlanById(String(req.params.id || ""));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});
app.put("/api/admin/subscriptions/:userId", requireAuth, requireAdmin, (req, res) => {
  const targetUserId = String(req.params.userId || "");
  const result = upsertUserSubscription({
    userId: targetUserId,
    planId: String(req.body?.planId || ""),
    status: req.body?.status,
    expiresAt: req.body?.expiresAt,
    autoRenew: req.body?.autoRenew,
    note: req.body?.note
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ subscription: result.subscription, overview: buildAdminOverview() });
});
app.post("/api/admin/purchases", requireAuth, requireAdmin, (req, res) => {
  const userId = String(req.body?.userId || "");
  const user = listAllPublicUsers().find((u) => u.id === userId);
  if (!user) {
    res.status(404).json({ error: "\u06A9\u0627\u0631\u0628\u0631 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." });
    return;
  }
  const result = recordPurchase({
    userId: user.id,
    userName: user.name,
    userIdentifier: user.username || user.email || user.id,
    planId: String(req.body?.planId || ""),
    amountToman: typeof req.body?.amountToman === "number" ? req.body.amountToman : void 0,
    gatewayId: req.body?.gatewayId,
    trackingCode: req.body?.trackingCode,
    status: req.body?.status,
    note: req.body?.note
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ purchase: result.purchase, overview: buildAdminOverview() });
});
app.put("/api/admin/purchases/:id", requireAuth, requireAdmin, (req, res) => {
  const status = req.body?.status;
  if (status !== "paid" && status !== "pending" && status !== "failed" && status !== "refunded") {
    res.status(400).json({ error: "\u0648\u0636\u0639\u06CC\u062A \u062A\u0631\u0627\u06A9\u0646\u0634 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A." });
    return;
  }
  const result = updatePurchaseStatus(String(req.params.id || ""), status, req.body?.note);
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ purchase: result.purchase, overview: buildAdminOverview() });
});
app.get("/api/admin/purchases/export.csv", requireAuth, requireAdmin, (_req, res) => {
  const cfg = readAdminConfig();
  const csv = buildPurchasesCsv(cfg.purchases);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="chat-article-purchases.csv"');
  res.send(csv);
});
app.put("/api/admin/providers/:id", requireAuth, requireAdmin, (req, res) => {
  const rawId = String(req.params.id || "").trim().toLowerCase();
  if (rawId !== "gapgpt") {
    res.status(400).json({ error: "\u062A\u0646\u0647\u0627 \u062F\u0631\u06AF\u0627\u0647 GapGPT \u0628\u0631\u0627\u06CC \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0645\u06CC\u200C\u0634\u0648\u062F." });
    return;
  }
  const result = updateChatApiProvider("gapgpt", {
    baseUrl: req.body?.baseUrl,
    enabled: req.body?.enabled,
    isDefault: true,
    priority: 1,
    notes: req.body?.notes,
    apiKey: req.body?.apiKey,
    clearSecret: req.body?.clearSecret
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ provider: result.provider, overview: buildAdminOverview() });
});
app.put("/api/admin/gateways/:id", requireAuth, requireAdmin, (req, res) => {
  const gatewayId = String(req.params.id || "");
  const result = updatePaymentGateway(gatewayId, {
    enabled: req.body?.enabled,
    sandbox: req.body?.sandbox,
    callbackPath: req.body?.callbackPath,
    commissionPct: req.body?.commissionPct,
    minAmountToman: req.body?.minAmountToman,
    notes: req.body?.notes,
    merchantSecret: req.body?.merchantSecret,
    webhookSecret: req.body?.webhookSecret,
    clearSecrets: req.body?.clearSecrets
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ gateway: result.gateway, overview: buildAdminOverview() });
});
app.post("/api/admin/alerts", requireAuth, requireAdmin, (req, res) => {
  const result = upsertUserAlertRule({ ...req.body || {}, id: void 0 });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ alert: result.alert, overview: buildAdminOverview() });
});
app.put("/api/admin/alerts/:id", requireAuth, requireAdmin, (req, res) => {
  const result = upsertUserAlertRule({ ...req.body || {}, id: String(req.params.id || "") });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ alert: result.alert, overview: buildAdminOverview() });
});
app.delete("/api/admin/alerts/:id", requireAuth, requireAdmin, (req, res) => {
  const result = deleteUserAlertRule(String(req.params.id || ""));
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ ok: true, overview: buildAdminOverview() });
});
app.post("/api/citations/verify", requireAuth, async (req, res) => {
  const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 12) : [];
  if (entries.length === 0) {
    res.status(400).json({ error: "\u0645\u0646\u0628\u0639\u06CC \u0628\u0631\u0627\u06CC \u0628\u0631\u0631\u0633\u06CC \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  const doiRe = /\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i;
  const verifyOne = async (rawInput) => {
    const raw = String(rawInput || "").trim().slice(0, 1e3);
    if (!raw) return { raw: "", status: "error", message: "\u0645\u062F\u062E\u0644 \u062E\u0627\u0644\u06CC" };
    const doiMatch = raw.match(doiRe);
    const doi = doiMatch ? doiMatch[1].replace(/[.,;)\]]+$/, "") : void 0;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7e3);
    try {
      const headers = { "User-Agent": "ChatArticleResearchWorkspace/1.0 (mailto:research@example.org)" };
      const url = doi ? `https://api.crossref.org/works/${encodeURIComponent(doi)}` : `https://api.crossref.org/works?rows=1&query.bibliographic=${encodeURIComponent(raw.slice(0, 260))}`;
      const crRes = await fetch(url, { headers, signal: controller.signal });
      if (crRes.status === 404) {
        return { raw, status: "not_found", doi, message: "\u062F\u0631 CrossRef \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
      }
      if (!crRes.ok) {
        return { raw, status: "error", doi, message: `\u067E\u0627\u0633\u062E \u0646\u0627\u0645\u0639\u062A\u0628\u0631 CrossRef (${crRes.status})` };
      }
      const data = await crRes.json();
      const item = doi ? data.message : data.message?.items?.[0];
      if (!item || !item.DOI) {
        return { raw, status: "not_found", message: "\u062A\u0637\u0628\u06CC\u0642 \u0645\u0639\u062A\u0628\u0631\u06CC \u062F\u0631 CrossRef \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." };
      }
      const title = Array.isArray(item.title) ? String(item.title[0] || "") : "";
      const authors = Array.isArray(item.author) ? item.author.slice(0, 8).map((a) => [a.family, a.given ? `${a.given[0]}.` : ""].filter(Boolean).join(", ")).filter(Boolean) : [];
      const issued = item.issued;
      const year = issued?.["date-parts"]?.[0]?.[0];
      const journalArr = item["container-title"];
      return {
        raw,
        status: doi && String(item.DOI).toLowerCase() === doi.toLowerCase() ? "verified" : "candidate",
        doi: String(item.DOI),
        title,
        authors,
        year: typeof year === "number" ? year : void 0,
        journal: Array.isArray(journalArr) ? String(journalArr[0] || "") : "",
        volume: item.volume ? String(item.volume) : "",
        issue: item.issue ? String(item.issue) : "",
        pages: item.page ? String(item.page) : "",
        url: item.URL ? String(item.URL) : `https://doi.org/${String(item.DOI)}`
      };
    } catch {
      return {
        raw,
        status: "error",
        doi,
        message: "\u062E\u0637\u0627 \u06CC\u0627 \u0627\u062A\u0645\u0627\u0645 \u0632\u0645\u0627\u0646 \u062F\u0631 \u0627\u062A\u0635\u0627\u0644 \u0628\u0647 CrossRef."
      };
    } finally {
      clearTimeout(timer);
    }
  };
  const results = await Promise.all(entries.map((entry) => verifyOne(entry)));
  res.json({ results });
});
async function reserveModelCall(req, res, options) {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "\u0627\u0628\u062A\u062F\u0627 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F." });
    return null;
  }
  const summary = user.subscriptionSummary ?? resolveUserSubscriptionSummary(user);
  if (user.role !== "admin" && getModelPowerRankServer(options.displayModelId) > summary.allowedPowerRank) {
    res.status(403).json({ error: "\u0627\u06CC\u0646 \u0645\u062F\u0644 \u062F\u0631 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0641\u0639\u0644\u06CC \u0634\u0645\u0627 \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A." });
    return null;
  }
  let costReservation;
  try {
    const policy = readCostPolicy();
    const tariff = await resolveModelTariff(policy, options.model);
    if (res.destroyed || req.aborted) return null;
    const inputLimit = estimateInputLimit(options.systemInstruction, options.inputSteps, tariff);
    const { plan } = resolveActiveSubscriptionForUser(user.id);
    const userBudget = monthlyUserBudget(policy, { role: user.role, planPriceToman: plan?.priceToman, billingCycle: plan?.billingCycle });
    const totals = costLedger.summary(user.id);
    const limits = getEffectiveLimitsForUser(user.id, user.accountType);
    const today = getUserTodayTotals(user.id);
    const remainingMoney = Math.min(policy.globalBudgetToman - totals.globalSpentToman, maxCostForRetailBudget(userBudget - totals.userSpentToman));
    const inputCost = calculateCost(tariff, inputLimit, 0);
    const affordableOutput = Math.floor(Math.max(0, remainingMoney - inputCost) * 1e6 / tariff.outputTomanPerMillion);
    const outputLimit = Math.min(tariff.maxOutputTokens, affordableOutput, limits.tokenLimit - today.todayTokens - inputLimit);
    if (outputLimit < 1) {
      res.status(429).json({ error: "\u0628\u0648\u062F\u062C\u0647 \u0645\u0627\u0644\u06CC \u06CC\u0627 \u0633\u0647\u0645\u06CC\u0647 \u0631\u0648\u0632\u0627\u0646\u0647 \u0628\u0631\u0627\u06CC \u0648\u0631\u0648\u062F\u06CC \u0648 \u067E\u0627\u0633\u062E \u0627\u06CC\u0646 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u06A9\u0627\u0641\u06CC \u0646\u06CC\u0633\u062A." });
      return null;
    }
    costReservation = costLedger.reserve({
      userId: user.id,
      model: options.model,
      tariff,
      inputLimit,
      outputLimit,
      globalBudgetToman: policy.globalBudgetToman,
      userBudgetToman: userBudget
    });
    const quotaMultiplier = getEffectiveModelMultiplier(options.displayModelId, getModelConfig(options.displayModelId).quotaMultiplier);
    const retailReserved = retailPrice(costReservation.reservedToman);
    const usage = reserveUsage({
      customerCostToman: retailReserved.totalToman,
      customerTaxToman: retailReserved.taxToman,
      userId: user.id,
      chatId: options.chatId,
      chatTitle: options.chatTitle,
      modelId: options.displayModelId,
      estimatedInputTokens: inputLimit,
      reservedOutputTokens: outputLimit,
      quotaMultiplier
    });
    if (!usage.ok) {
      costLedger.cancelUnsent(costReservation.id);
      res.status(429).json({ error: usage.error });
      return null;
    }
    const costId = costReservation.id;
    let settled = false;
    return {
      outputLimit,
      settle(status, reported) {
        if (settled) return;
        const cost = costLedger.settle(costId, reported);
        settled = true;
        const inputTokens = cost.usage?.inputTokens ?? inputLimit;
        const outputTokens = cost.usage?.outputTokens ?? outputLimit;
        const retail = retailPrice(cost.chargedToman);
        const accounting = cost.state === "reported" ? "reported" : "unreported";
        finalizeUsage(usage.recordId, inputTokens, outputTokens, quotaMultiplier, status, { customerCostToman: retail.totalToman, customerTaxToman: retail.taxToman, accounting });
        return { inputTokens, outputTokens, accounting, chargedToman: retail.totalToman, taxToman: retail.taxToman };
      }
    };
  } catch (err) {
    if (costReservation) {
      try {
        costLedger.cancelUnsent(costReservation.id);
      } catch {
      }
    }
    console.error("AI cost preflight failed:", err instanceof Error ? err.message : "Unknown error");
    res.status(503).json({ error: "\u0645\u062F\u0644 \u0628\u0647\u200C\u062F\u0644\u06CC\u0644 \u0646\u0628\u0648\u062F \u062A\u0639\u0631\u0641\u0647 \u06CC\u0627 \u0646\u0631\u062E \u062A\u062A\u0631 \u0645\u0639\u062A\u0628\u0631\u060C \u0645\u062D\u062F\u0648\u062F\u06CC\u062A \u0648\u0631\u0648\u062F\u06CC \u06CC\u0627 \u062E\u0637\u0627\u06CC \u062F\u0641\u062A\u0631 \u0647\u0632\u06CC\u0646\u0647 \u0645\u0648\u0642\u062A\u0627\u064B \u0642\u0627\u0628\u0644 \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0646\u06CC\u0633\u062A." });
    return null;
  }
}
app.post("/api/article/assist", requireAuth, async (req, res) => {
  const adminCfg = readAdminConfig();
  if (adminCfg.platform.maintenanceMode && req.authUser?.role !== "admin") {
    res.status(503).json({ error: adminCfg.platform.maintenanceMessage });
    return;
  }
  const mode = String(req.body?.mode || "fix_issues");
  const text = String(req.body?.text || "").slice(0, 4e4);
  const style = String(req.body?.style || "APA 7th").slice(0, 40);
  const sectionHeading = String(req.body?.sectionHeading || "").slice(0, 120);
  const journalName = String(req.body?.journalName || "").slice(0, 120);
  const evaluationContext = String(req.body?.evaluationContext || "").trim().slice(0, 1200);
  if (!text.trim() && mode !== "write_section") {
    res.status(400).json({ error: "\u0645\u062A\u0646\u06CC \u0628\u0631\u0627\u06CC \u067E\u0631\u062F\u0627\u0632\u0634 \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  const userSummary = req.authUser?.subscriptionSummary ?? (req.authUser ? resolveUserSubscriptionSummary(req.authUser) : void 0);
  const maxRank = req.authUser?.role === "admin" ? 5 : userSummary?.allowedPowerRank ?? 1;
  const preferredModelId = mode === "peer_review" ? "gpt-6-1-terra" : "claude-haiku-5-5";
  const modelId = [preferredModelId, ...AI_MODELS.filter((m) => m.powerRank <= maxRank).sort((a, b) => b.powerRank - a.powerRank).map((m) => m.id)].find((id) => getModelPowerRankServer(id) <= maxRank && !isModelDisabledByAdmin(id));
  if (!modelId || isModelDisabledByAdmin(modelId)) {
    res.status(403).json({ error: "\u0645\u062F\u0644 \u062F\u0633\u062A\u06CC\u0627\u0631 \u0645\u0642\u0627\u0644\u0647 \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645 \u063A\u06CC\u0631\u0641\u0639\u0627\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A." });
    return;
  }
  const gapGptApiKey = requireGapGptKey(adminCfg, res);
  if (!gapGptApiKey) return;
  const contextBlock = evaluationContext ? `

\u0645\u0634\u062E\u0635\u0627\u062A \u062A\u0646\u0638\u06CC\u0645\u200C\u0634\u062F\u0647 \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC:
${evaluationContext}
` : "";
  let prompt = "";
  let systemInstruction = "\u062A\u0648 \u06CC\u06A9 \u0648\u06CC\u0631\u0627\u0633\u062A\u0627\u0631 \u0648 \u062F\u0627\u0648\u0631 \u0645\u062A\u062E\u0635\u0635 \u0645\u0642\u0627\u0644\u0627\u062A \u0639\u0644\u0645\u06CC \u0647\u0633\u062A\u06CC. \u0647\u0631\u06AF\u0632 \u0639\u062F\u062F\u060C \u0622\u0645\u0627\u0631\u060C \u0646\u0627\u0645 \u0646\u0648\u06CC\u0633\u0646\u062F\u0647 \u06CC\u0627 \u0645\u0646\u0628\u0639 \u062C\u0639\u0644\u06CC \u0646\u0633\u0627\u0632. \u062E\u0631\u0648\u062C\u06CC \u0631\u0627 \u062A\u0645\u06CC\u0632 \u0648 \u0628\u062F\u0648\u0646 \u0645\u0642\u062F\u0645\u0647\u200C\u0686\u06CC\u0646\u06CC \u0627\u0636\u0627\u0641\u06CC \u0627\u0631\u0627\u0626\u0647 \u0628\u062F\u0647.";
  if (mode === "format_citations") {
    prompt = `\u0641\u0647\u0631\u0633\u062A \u0645\u0646\u0627\u0628\u0639 \u0632\u06CC\u0631 \u0631\u0627 \u062F\u0642\u06CC\u0642\u0627\u064B \u0645\u0637\u0627\u0628\u0642 \u0634\u06CC\u0648\u0647\u200C\u0646\u0627\u0645\u0647 ${style} \u0628\u0627\u0632\u0622\u0631\u0627\u06CC\u06CC \u0648 \u06CC\u06A9\u062F\u0633\u062A \u06A9\u0646. \u0647\u06CC\u0686 \u0645\u0646\u0628\u0639\u060C \u0633\u0627\u0644 \u06CC\u0627 DOI \u062C\u062F\u06CC\u062F\u06CC \u0627\u062E\u062A\u0631\u0627\u0639 \u0646\u06A9\u0646 \u0648 \u0641\u0642\u0637 \u0645\u0648\u0627\u0631\u062F \u0645\u0648\u062C\u0648\u062F \u0631\u0627 \u0627\u0635\u0644\u0627\u062D \u06A9\u0646:

${text}`;
  } else if (mode === "peer_review") {
    prompt = `\u0645\u062A\u0646 \u0632\u06CC\u0631 \u0631\u0627 \u0645\u0627\u0646\u0646\u062F \u06CC\u06A9 \u062F\u0627\u0648\u0631 \u0639\u0644\u0645\u06CC${journalName ? ` \u0628\u0631\u0627\u06CC \u0645\u062C\u0644\u0647 ${journalName}` : ""} \u062F\u0642\u06CC\u0642\u0627\u064B \u0628\u0631 \u0627\u0633\u0627\u0633 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u0632\u06CC\u0631 \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646.${contextBlock}
\u062E\u0631\u0648\u062C\u06CC \u0631\u0627 \u0628\u0627 \u0628\u062E\u0634\u200C\u0647\u0627\u06CC \xAB\u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u06A9\u0644\u06CC \u0648 \u0627\u0646\u0637\u0628\u0627\u0642 \u0628\u0627 \u0646\u0648\u0639 \u067E\u0698\u0648\u0647\u0634\xBB\u060C \xAB\u0627\u06CC\u0631\u0627\u062F\u0647\u0627\u06CC \u0627\u0633\u0627\u0633\u06CC (Major)\xBB\u060C \xAB\u0627\u06CC\u0631\u0627\u062F\u0647\u0627\u06CC \u062C\u0632\u0626\u06CC (Minor)\xBB \u0648 \xAB\u0686\u06A9\u200C\u0644\u06CC\u0633\u062A \u0639\u0645\u0644\u06CC \u0627\u0635\u0644\u0627\u062D\xBB \u0627\u0631\u0627\u0626\u0647 \u0628\u062F\u0647:

${text}`;
  } else if (mode === "write_section") {
    prompt = `\u0628\u0631\u0627\u06CC \u0628\u062E\u0634 \xAB${sectionHeading || "\u0628\u062E\u0634 \u0645\u0642\u0627\u0644\u0647"}\xBB${journalName ? ` \u0645\u062A\u0646\u0627\u0633\u0628 \u0628\u0627 \u0645\u062C\u0644\u0647 ${journalName}` : ""} \u06CC\u06A9 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0639\u0644\u0645\u06CC \u0648 \u0627\u0633\u062A\u0627\u0646\u062F\u0627\u0631\u062F \u0628\u0627 \u062D\u0641\u0638 \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0627\u0631\u0627\u0626\u0647\u200C\u0634\u062F\u0647 \u0628\u0646\u0648\u06CC\u0633. \u0628\u0631\u0627\u06CC \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0645\u0641\u0642\u0648\u062F \u0627\u0632 [\u0645\u0642\u062F\u0627\u0631] \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u06A9\u0646.${contextBlock}
\u0645\u062A\u0646 \u0641\u0639\u0644\u06CC / \u0632\u0645\u06CC\u0646\u0647 \u0645\u0642\u0627\u0644\u0647:
${text}`;
  } else {
    prompt = `\u0645\u062A\u0646 \u0632\u06CC\u0631 \u0631\u0627 \u0627\u0632 \u0646\u0638\u0631 \u0644\u062D\u0646 \u0639\u0644\u0645\u06CC\u060C \u0648\u0636\u0648\u062D \u062C\u0645\u0644\u0627\u062A\u060C \u0646\u06CC\u0645\u200C\u0641\u0627\u0635\u0644\u0647 \u0648 \u0648\u06CC\u0631\u0627\u0633\u062A\u0627\u0631\u06CC \u0641\u0627\u0631\u0633\u06CC/\u0627\u0646\u06AF\u0644\u06CC\u0633\u06CC \u0645\u0637\u0627\u0628\u0642 \u062A\u0646\u0638\u06CC\u0645\u0627\u062A \u0627\u0631\u0632\u06CC\u0627\u0628\u06CC \u0632\u06CC\u0631 \u0627\u0635\u0644\u0627\u062D \u06A9\u0646.${contextBlock}\u0627\u062F\u0639\u0627\u0647\u0627\u060C \u0627\u0639\u062F\u0627\u062F \u0648 \u0627\u0631\u062C\u0627\u0639\u200C\u0647\u0627 \u0631\u0627 \u062A\u063A\u06CC\u06CC\u0631 \u0646\u062F\u0647 \u0648 \u0641\u0642\u0637 \u0646\u0633\u062E\u0647 \u0627\u0635\u0644\u0627\u062D\u200C\u0634\u062F\u0647 \u06A9\u0627\u0645\u0644 \u0631\u0627 \u0628\u0631\u06AF\u0631\u062F\u0627\u0646:

${text}`;
  }
  const model = GAPGPT_CHAT_MODELS.get(modelId);
  if (!model) {
    res.status(400).json({ error: "\u0645\u062F\u0644 \u062F\u0633\u062A\u06CC\u0627\u0631 \u0645\u0642\u0627\u0644\u0647 \u062F\u0631 \u0641\u0647\u0631\u0633\u062A \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A." });
    return;
  }
  const input = [{ type: "user_input", content: [{ type: "text", text: prompt }] }];
  const guard = await reserveModelCall(req, res, {
    displayModelId: modelId,
    model,
    systemInstruction,
    inputSteps: input,
    chatId: `assist-${mode}`,
    chatTitle: mode === "peer_review" ? "\u06AF\u0632\u0627\u0631\u0634 \u062F\u0627\u0648\u0631\u06CC AI" : "\u062F\u0633\u062A\u06CC\u0627\u0631 \u0645\u0642\u0627\u0644\u0647"
  });
  if (!guard) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12e4);
  let reported;
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  try {
    let output = "";
    for await (const delta of streamGapGptChat(
      gapGptApiKey,
      model,
      systemInstruction,
      input,
      guard.outputLimit,
      (usage2) => {
        reported = usage2;
      },
      controller.signal
    )) {
      output += delta;
    }
    const usage = guard.settle("completed", reported);
    if (!res.destroyed) res.json({ result: output.trim(), usage });
  } catch {
    try {
      guard.settle(controller.signal.aborted ? "aborted" : "error", reported);
    } catch (err) {
      console.error("AI cost settlement failed", err);
    }
    if (!res.destroyed) res.status(502).json({ error: "\u062E\u0637\u0627 \u062F\u0631 \u0627\u062C\u0631\u0627\u06CC \u062F\u0633\u062A\u06CC\u0627\u0631 \u0647\u0648\u0634 \u0645\u0635\u0646\u0648\u0639\u06CC\u061B \u062A\u0644\u0627\u0634 \u0645\u062C\u062F\u062F \u062E\u0648\u062F\u06A9\u0627\u0631 \u0627\u0646\u062C\u0627\u0645 \u0646\u0634\u062F." });
  } finally {
    clearTimeout(timer);
  }
});
app.post("/api/files/parse", requireAuth, async (req, res) => {
  try {
    const rawName = sanitizeFileName(req.body?.name);
    const mimeType = String(req.body?.mimeType || "").toLowerCase();
    const base64Data = String(req.body?.data || "");
    if (!base64Data) {
      res.status(400).json({ error: "\u062F\u0627\u062F\u0647 \u0641\u0627\u06CC\u0644 \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." });
      return;
    }
    const buffer = Buffer.from(base64Data, "base64");
    if (buffer.byteLength > 15 * 1024 * 1024) {
      res.status(413).json({ error: "\u062D\u062C\u0645 \u0641\u0627\u06CC\u0644 \u0628\u06CC\u0634\u062A\u0631 \u0627\u0632 \u06F1\u06F5 \u0645\u06AF\u0627\u0628\u0627\u06CC\u062A \u0627\u0633\u062A." });
      return;
    }
    const ext = path6.extname(rawName).toLowerCase();
    if (ext === ".docx" || mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value.trim().slice(0, 12e4);
      res.json({
        name: rawName,
        kind: "document",
        extractedText: text || "\u0645\u062A\u0646\u06CC \u0627\u0632 \u0627\u06CC\u0646 \u0641\u0627\u06CC\u0644 Word \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0646\u0634\u062F."
      });
      return;
    }
    if (ext === ".xlsx" || ext === ".xls" || ext === ".csv" || mimeType.includes("spreadsheet") || mimeType === "application/vnd.ms-excel" || mimeType === "text/csv") {
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const sheetSections = [];
      for (const sheetName of workbook.SheetNames.slice(0, 6)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
        const md = buildMarkdownTable(rows);
        if (md) {
          sheetSections.push(`### \u0628\u0631\u06AF\u0647: ${sheetName}

${md}`);
        }
      }
      const extractedText = sheetSections.join("\n\n").slice(0, 12e4);
      res.json({
        name: rawName,
        kind: "spreadsheet",
        extractedText: extractedText || "\u062C\u062F\u0648\u0644\u06CC \u062F\u0631 \u0641\u0627\u06CC\u0644 \u0627\u06A9\u0633\u0644 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F."
      });
      return;
    }
    if (ext === ".txt" || ext === ".md" || ext === ".markdown" || ext === ".json" || ext === ".rtf" || ext === ".tex" || mimeType.startsWith("text/")) {
      const text = buffer.toString("utf8").replace(/\0/g, "").trim().slice(0, 12e4);
      res.json({
        name: rawName,
        kind: "note",
        extractedText: text
      });
      return;
    }
    res.status(415).json({ error: "\u0641\u0631\u0645\u062A \u0641\u0627\u06CC\u0644 \u0628\u0631\u0627\u06CC \u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0645\u062A\u0646\u06CC \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0646\u0645\u06CC\u200C\u0634\u0648\u062F." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "\u062E\u0637\u0627 \u062F\u0631 \u062E\u0648\u0627\u0646\u062F\u0646 \u0641\u0627\u06CC\u0644.";
    res.status(500).json({ error: `\u062E\u0637\u0627 \u062F\u0631 \u067E\u0631\u062F\u0627\u0632\u0634 \u0641\u0627\u06CC\u0644: ${message}` });
  }
});
function buildContentBlocks(msg, imageMimes = ALLOWED_IMAGE_MIMES) {
  const blocks = [];
  const textParts = [];
  if (Array.isArray(msg.attachments)) {
    for (const att of msg.attachments.slice(0, 8)) {
      const safeName = sanitizeFileName(att.name);
      const mime = String(att.mimeType || "").toLowerCase();
      if (att.kind === "image" && att.data && imageMimes.has(mime)) {
        blocks.push({
          type: "image",
          mime_type: mime,
          data: att.data
        });
        textParts.push(`[\u062A\u0635\u0648\u06CC\u0631 \u067E\u06CC\u0648\u0633\u062A\u200C\u0634\u062F\u0647: ${safeName}]`);
      } else if (att.kind === "pdf" && att.data && ALLOWED_DOC_MIMES.has(mime)) {
        blocks.push({
          type: "document",
          mime_type: "application/pdf",
          data: att.data
        });
        textParts.push(`[\u0641\u0627\u06CC\u0644 PDF \u067E\u06CC\u0648\u0633\u062A\u200C\u0634\u062F\u0647: ${safeName}]`);
      } else if (att.extractedText) {
        textParts.push(
          `--- \u067E\u06CC\u0648\u0633\u062A: ${safeName} ---
${String(att.extractedText).slice(0, 8e4)}
--- \u067E\u0627\u06CC\u0627\u0646 \u067E\u06CC\u0648\u0633\u062A ---`
        );
      }
    }
  }
  const combinedText = [msg.content || "", ...textParts].filter(Boolean).join("\n\n").trim();
  if (combinedText) {
    blocks.push({
      type: "text",
      text: combinedText
    });
  }
  return blocks;
}
var GEMMA_MODEL = "gapgpt-gemma-26b-a4b";
var DEEPSEEK_FLASH_MODEL = "gapgpt/deepseek-v4.1-flash";
var ASTRA_MODEL = "gpt-6.3-astra";
var HAIKU_MODEL = "claude-haiku-5-5";
var GAPGPT_TEXT_ONLY_MODELS = /* @__PURE__ */ new Set([
  GEMMA_MODEL,
  DEEPSEEK_FLASH_MODEL,
  "qwen3.8-flash",
  "kimi-3",
  "glm-5.4",
  "deepseek-v4-pro",
  "deepseek-v4.1-flash",
  ASTRA_MODEL,
  HAIKU_MODEL,
  "claude-fable-5-2",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-helium",
  "gemini-3.1-pro-preview",
  "gemini-4-argon",
  "gemini-4-carbon",
  "grok-4.7"
]);
var GAPGPT_CHAT_MODELS = new Map(AI_MODELS.map(({ id, apiModel }) => [id, apiModel]));
var GAPGPT_IMAGE_MIMES = /* @__PURE__ */ new Set([...ALLOWED_IMAGE_MIMES, "image/webp", "image/gif"]);
function requireGapGptKey(adminCfg, res) {
  const provider = adminCfg.providers.find((entry) => entry.id === "gapgpt");
  if (!provider?.enabled) {
    res.status(503).json({ error: "\u062F\u0631\u06AF\u0627\u0647 GapGPT \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A." });
    return null;
  }
  const gapGptApiKey = getGapGptApiKey();
  if (!gapGptApiKey) {
    res.status(503).json({ error: "\u06A9\u0644\u06CC\u062F API \u062F\u0631\u06AF\u0627\u0647 GapGPT \u062F\u0631 \u067E\u0646\u0644 \u0645\u062F\u06CC\u0631\u06CC\u062A \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A." });
    return null;
  }
  if (!isSupportedGapUrl(provider.baseUrl)) {
    res.status(503).json({ error: "\u0646\u0634\u0627\u0646\u06CC \u062F\u0631\u06AF\u0627\u0647 GapGPT \u0628\u0627\u06CC\u062F https://api.gapgpt.ir/v1 \u0628\u0627\u0634\u062F." });
    return null;
  }
  return gapGptApiKey;
}
async function* streamGapGptChat(apiKey, model, systemInstruction, inputSteps, maxOutputTokens, onUsage, signal) {
  const messages = inputSteps.map((step) => {
    const blocks = step.content;
    return {
      role: step.type === "user_input" ? "user" : "assistant",
      content: blocks.length === 1 && blocks[0].type === "text" ? blocks[0].text : blocks.map(
        (block) => block.type === "image" ? { type: "image_url", image_url: { url: `data:${block.mime_type};base64,${block.data}` } } : { type: "text", text: block.text }
      )
    };
  });
  const response = await fetch(`${GAPGPT_BASE_URL}/chat/completions`, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: systemInstruction ? [{ role: "system", content: systemInstruction }, ...messages] : messages,
      stream: true,
      max_tokens: maxOutputTokens,
      stream_options: { include_usage: true }
    }),
    signal
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0628\u0647 GapGPT \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062F (${response.status}).`);
  }
  const body = Readable.fromWeb(response.body);
  const lines = createInterface({ input: body, crlfDelay: Infinity });
  try {
    let completed = false;
    let outputBytes = 0;
    for await (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      if (!data) continue;
      const event = JSON.parse(data);
      if (event.error) throw new Error("GapGPT \u0647\u0646\u06AF\u0627\u0645 \u062A\u0648\u0644\u06CC\u062F \u067E\u0627\u0633\u062E \u062E\u0637\u0627 \u062F\u0627\u062F.");
      const choice = event.choices?.[0];
      const usage = parseProviderUsage(event.usage);
      if (usage && (!event.choices?.length || choice?.finish_reason || completed)) onUsage(usage);
      if (choice?.delta?.content) {
        outputBytes += Buffer.byteLength(choice.delta.content, "utf8");
        if (outputBytes > maxOutputTokens * 64) throw new Error("\u067E\u0627\u0633\u062E \u0645\u062F\u0644 \u0627\u0632 \u0633\u0642\u0641 \u0627\u06CC\u0645\u0646 \u062F\u0627\u062F\u0647 \u0639\u0628\u0648\u0631 \u06A9\u0631\u062F.");
        yield choice.delta.content;
      }
      if (choice?.finish_reason) completed = true;
    }
    if (!completed) throw new Error("\u067E\u0627\u0633\u062E \u062C\u0631\u06CC\u0627\u0646\u06CC GapGPT \u067E\u06CC\u0634 \u0627\u0632 \u062A\u06A9\u0645\u06CC\u0644 \u0642\u0637\u0639 \u0634\u062F.");
  } finally {
    lines.close();
    body.destroy();
  }
}
app.post("/api/article/chat", requireAuth, async (req, res) => {
  const adminCfg = readAdminConfig();
  if (adminCfg.platform.maintenanceMode && req.authUser?.role !== "admin") {
    res.status(503).json({ error: adminCfg.platform.maintenanceMessage });
    return;
  }
  const displayModelId = String(req.body?.modelId || DEFAULT_MODEL_ID).slice(0, 64);
  if (isModelDisabledByAdmin(displayModelId)) {
    res.status(403).json({
      error: `\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 (${displayModelId}) \u0645\u0648\u0642\u062A\u0627\u064B \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631 \u0633\u06CC\u0633\u062A\u0645 \u063A\u06CC\u0631\u0641\u0639\u0627\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0645\u062F\u0644 \u062F\u06CC\u06AF\u0631\u06CC \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F.`
    });
    return;
  }
  const userSubSummary = req.authUser?.subscriptionSummary ?? (req.authUser ? resolveUserSubscriptionSummary(req.authUser) : void 0);
  const modelPowerRank = getModelPowerRankServer(displayModelId);
  if (req.authUser?.role !== "admin" && userSubSummary && modelPowerRank > userSubSummary.allowedPowerRank) {
    res.status(403).json({
      error: `\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 (${displayModelId}) \u062F\u0631 \u0627\u0634\u062A\u0631\u0627\u06A9 \u0641\u0639\u0644\u06CC \u0634\u0645\u0627 (${userSubSummary.badgeLabel}) \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A. \u0628\u0631\u0627\u06CC \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0627\u0632 \u0627\u06CC\u0646 \u0645\u062F\u0644\u060C \u0627\u0632 \u0628\u062E\u0634 \u0627\u0634\u062A\u0631\u0627\u06A9\u200C\u0647\u0627 \u067E\u0644\u0646 \u062E\u0648\u062F \u0631\u0627 \u0627\u0631\u062A\u0642\u0627 \u062F\u0647\u06CC\u062F \u06CC\u0627 \u0645\u062F\u0644 \u0633\u0627\u0632\u06AF\u0627\u0631 \u062F\u06CC\u06AF\u0631\u06CC \u0628\u0631\u06AF\u0632\u06CC\u0646\u06CC\u062F.`
    });
    return;
  }
  const model = GAPGPT_CHAT_MODELS.get(displayModelId);
  if (!model) {
    res.status(400).json({ error: "\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u062F\u0631 \u0641\u0647\u0631\u0633\u062A \u0645\u062F\u0644\u200C\u0647\u0627\u06CC \u0641\u0639\u0627\u0644 \u062F\u0627\u0646\u0648\u0631\u0627 \u0646\u06CC\u0633\u062A." });
    return;
  }
  const systemInstruction = String(req.body?.systemInstruction || "").slice(0, 32e3);
  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-24) : [];
  if (messages.length === 0) {
    res.status(400).json({ error: "\u067E\u06CC\u0627\u0645\u06CC \u0628\u0631\u0627\u06CC \u0627\u0631\u0633\u0627\u0644 \u0648\u062C\u0648\u062F \u0646\u062F\u0627\u0631\u062F." });
    return;
  }
  const gapGptApiKey = requireGapGptKey(adminCfg, res);
  if (!gapGptApiKey) return;
  const inputSteps = [];
  for (const msg of messages) {
    if (msg.role === "user") {
      if (GAPGPT_TEXT_ONLY_MODELS.has(model) && Array.isArray(msg.attachments) && msg.attachments.some((attachment) => attachment.data && (attachment.kind === "image" || attachment.kind === "pdf"))) {
        res.status(400).json({ error: "\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0641\u0642\u0637 \u0645\u062A\u0646 \u0645\u06CC\u200C\u067E\u0630\u06CC\u0631\u062F. \u0645\u062A\u0646 \u067E\u06CC\u0648\u0633\u062A \u0631\u0627 \u062F\u0631 \u067E\u06CC\u0627\u0645 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F." });
        return;
      }
      const content = buildContentBlocks(msg, GAPGPT_IMAGE_MIMES);
      if (content.some((block) => block.type === "document")) {
        res.status(400).json({ error: "\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 \u0641\u0627\u06CC\u0644 PDF \u0646\u0645\u06CC\u200C\u067E\u0630\u06CC\u0631\u062F. \u0645\u062A\u0646 \u0641\u0627\u06CC\u0644 \u0631\u0627 \u062F\u0631 \u067E\u06CC\u0627\u0645 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F." });
        return;
      }
      if (content.length > 0) {
        inputSteps.push({ type: "user_input", content });
      }
    } else if (msg.role === "assistant" && typeof msg.content === "string" && msg.content.trim()) {
      inputSteps.push({
        type: "model_output",
        content: [{ type: "text", text: msg.content }]
      });
    }
  }
  if (inputSteps.length === 0) {
    res.status(400).json({ error: "\u0645\u062D\u062A\u0648\u0627\u06CC \u0645\u0639\u062A\u0628\u0631\u06CC \u0628\u0631\u0627\u06CC \u067E\u0631\u062F\u0627\u0632\u0634 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F." });
    return;
  }
  const guard = await reserveModelCall(req, res, {
    displayModelId,
    model,
    systemInstruction,
    inputSteps,
    chatId: String(req.body?.chatId || "chat"),
    chatTitle: String(req.body?.chatTitle || "\u06AF\u0641\u062A\u200C\u0648\u06AF\u0648\u06CC \u0645\u0642\u0627\u0644\u0647")
  });
  if (!guard) return;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  const sendEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}

`);
  };
  let closed = false;
  let providerUsage;
  const upstreamAbort = new AbortController();
  const timer = setTimeout(() => upstreamAbort.abort(), 12e4);
  res.on("close", () => {
    if (res.writableEnded) return;
    closed = true;
    upstreamAbort.abort();
  });
  const emitDelta = (delta) => {
    sendEvent({ type: "delta", text: delta });
  };
  try {
    for await (const delta of streamGapGptChat(gapGptApiKey, model, systemInstruction, inputSteps, guard.outputLimit, (usage2) => {
      providerUsage = usage2;
    }, upstreamAbort.signal)) {
      if (closed) break;
      emitDelta(delta);
    }
    const usage = guard.settle(closed ? "aborted" : "completed", providerUsage);
    if (!closed) {
      sendEvent({ type: "done", usage });
      res.end();
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "\u062E\u0637\u0627\u06CC \u0646\u0627\u0645\u0634\u062E\u0635 \u062F\u0631 \u0627\u0631\u062A\u0628\u0627\u0637 \u0628\u0627 \u0645\u062F\u0644.";
    let userMsg = rawMsg;
    if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
      userMsg = "\u0633\u0647\u0645\u06CC\u0647 \u0645\u0635\u0631\u0641\u06CC \u0645\u062F\u0644 \u0645\u0648\u0642\u062A\u0627\u064B \u062A\u06A9\u0645\u06CC\u0644 \u0634\u062F\u0647 \u0627\u0633\u062A (429). \u0644\u0637\u0641\u0627\u064B \u0645\u062F\u0644 \u0633\u0628\u06A9\u200C\u062A\u0631 \u0631\u0627 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646\u06CC\u062F \u06CC\u0627 \u0633\u0647\u0645\u06CC\u0647 \u06A9\u0644\u06CC\u062F \u0631\u0627 \u0628\u0631\u0631\u0633\u06CC \u0646\u0645\u0627\u06CC\u06CC\u062F.";
    } else if (/401|403|PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
      userMsg = "\u062F\u0633\u062A\u0631\u0633\u06CC \u06A9\u0644\u06CC\u062F API \u0631\u062F \u0634\u062F. \u0644\u0637\u0641\u0627\u064B \u0648\u0636\u0639\u06CC\u062A \u06A9\u0644\u06CC\u062F \u0631\u0627 \u062F\u0631 \u0628\u062E\u0634 Settings > Secrets \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646\u06CC\u062F.";
    } else if (/404|NOT_FOUND/i.test(rawMsg)) {
      userMsg = `\u0645\u062F\u0644 \u0627\u0646\u062A\u062E\u0627\u0628\u200C\u0634\u062F\u0647 (${model}) \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A. \u0644\u0637\u0641\u0627\u064B \u0645\u062F\u0644 \u062F\u06CC\u06AF\u0631\u06CC \u0631\u0627 \u0627\u0646\u062A\u062E\u0627\u0628 \u06A9\u0646\u06CC\u062F.`;
    }
    try {
      guard.settle(upstreamAbort.signal.aborted ? "aborted" : "error", providerUsage);
    } catch (settlementError) {
      console.error("AI cost settlement failed", settlementError);
    }
    if (!closed) {
      sendEvent({ type: "error", error: userMsg });
      res.end();
    }
  } finally {
    clearTimeout(timer);
  }
});
async function startServer() {
  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path6.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexHtml = path6.join(distPath, "index.html");
      if (fs6.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
  app.listen(PORT, process.env.HOST || "0.0.0.0", () => {
    console.log(`DANORA Research Studio server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
