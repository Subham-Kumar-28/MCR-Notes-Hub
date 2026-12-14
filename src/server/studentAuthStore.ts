import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface ServerStudentRecord {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  semester: number;
  role: 'student';
  status: 'active' | 'suspended';
  authProvider: string;
  photoUrl?: string;
  passwordHash: string | null;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerDownloadRecord {
  id: string;
  noteId: string;
  noteTitle: string;
  departmentId: string;
  userUid: string;
  downloadedAt: string;
}

export interface PublicStudentProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  semester: number;
  role: 'student' | 'admin';
  status: 'active' | 'suspended';
  authProvider: string;
  photoUrl?: string;
  lastLoginAt?: string;
  downloadCount?: number;
  createdAt: string;
  updatedAt: string;
}

interface AuthStoreData {
  adminPasswordHash: string | null;
  adminClaimedAt: string | null;
  students: ServerStudentRecord[];
  downloads: ServerDownloadRecord[];
}

export interface SessionTokenPayload {
  uid: string;
  email: string;
  role: 'student' | 'admin';
  fullName?: string;
  departmentId?: string;
  semester?: number;
  iat: number;
  exp: number;
}

const TOKEN_PREFIX = 'mcr1';
export const PERSISTENT_SESSION_TTL_SECONDS = 365 * 24 * 60 * 60; // 365 days (sliding renewal until manual logout)
const SESSION_TTL_SECONDS = PERSISTENT_SESSION_TTL_SECONDS;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_DEPT_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;

export function derivePersistentSessionSecret(options: {
  envSessionSecret?: string;
  firebaseProjectId?: string;
  firebaseAppId?: string;
  firebaseApiKey?: string;
  primaryAdminEmail?: string;
  envAdminPassword?: string;
}): string {
  const explicit = options.envSessionSecret?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }
  const seedMaterial = [
    'mcr-notes-hub-persistent-session-v1',
    options.firebaseProjectId || '',
    options.firebaseAppId || '',
    options.firebaseApiKey || '',
    (options.primaryAdminEmail || '').trim().toLowerCase(),
    options.envAdminPassword?.trim() || '',
  ].join('|');
  return crypto.createHash('sha256').update(seedMaterial, 'utf8').digest('hex');
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signSessionToken(
  data: {
    uid: string;
    email: string;
    role: 'student' | 'admin';
    fullName?: string;
    departmentId?: string;
    semester?: number;
  },
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
  ttlSec = SESSION_TTL_SECONDS
): string {
  const payload: SessionTokenPayload = {
    uid: data.uid,
    email: data.email,
    role: data.role,
    ...(data.fullName ? { fullName: data.fullName.slice(0, 120) } : {}),
    ...(data.departmentId ? { departmentId: data.departmentId.slice(0, 128) } : {}),
    ...(typeof data.semester === 'number' ? { semester: data.semester } : {}),
    iat: nowSec,
    exp: nowSec + ttlSec,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingInput = `${TOKEN_PREFIX}.${encodedPayload}`;
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;
  const [prefix, encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const signingInput = `${prefix}.${encodedPayload}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      (parsed.role !== 'student' && parsed.role !== 'admin') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicStudentProfile(
  rec: ServerStudentRecord,
  downloadCount?: number
): PublicStudentProfile {
  return {
    uid: rec.uid,
    fullName: rec.fullName,
    email: rec.email,
    phone: rec.phone,
    departmentId: rec.departmentId,
    semester: rec.semester,
    role: 'student',
    status: rec.status,
    authProvider: rec.authProvider || 'email-password',
    photoUrl: rec.photoUrl || undefined,
    lastLoginAt: rec.lastLoginAt || rec.updatedAt || rec.createdAt,
    downloadCount: typeof downloadCount === 'number' ? downloadCount : undefined,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

export function buildAdminPublicProfile(adminEmail: string, claimedAt?: string | null): PublicStudentProfile {
  const ts = claimedAt || new Date().toISOString();
  return {
    uid: 'admin_primary',
    fullName: 'Administrator',
    email: adminEmail,
    phone: '',
    departmentId: 'bsc-aiml',
    semester: 1,
    role: 'admin',
    status: 'active',
    authProvider: 'email-password',
    createdAt: ts,
    updatedAt: ts,
  };
}

export class StudentAuthStore {
  private readonly filePath: string;
  private data: AuthStoreData;

  constructor(storeFilePath: string) {
    this.filePath = storeFilePath;
    fs.mkdirSync(path.dirname(storeFilePath), { recursive: true });
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): AuthStoreData {
    if (!fs.existsSync(this.filePath)) {
      return { adminPasswordHash: null, adminClaimedAt: null, students: [], downloads: [] };
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AuthStoreData>;
      return {
        adminPasswordHash: typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
        adminClaimedAt: typeof parsed.adminClaimedAt === 'string' ? parsed.adminClaimedAt : null,
        students: Array.isArray(parsed.students) ? parsed.students : [],
        downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
      };
    } catch {
      return { adminPasswordHash: null, adminClaimedAt: null, students: [], downloads: [] };
    }
  }

  private persist(): void {
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  getAdminSetupStatus(envAdminPassword?: string): {
    adminPasswordConfigured: boolean;
    needsFirstRunClaim: boolean;
  } {
    const hasEnvPass = Boolean(envAdminPassword && envAdminPassword.trim().length > 0);
    const hasClaimed = Boolean(this.data.adminPasswordHash);
    return {
      adminPasswordConfigured: hasEnvPass || hasClaimed,
      needsFirstRunClaim: !hasEnvPass && !hasClaimed,
    };
  }

  claimAdminPassword(
    authorizedAdminEmail: string,
    inputEmail: string,
    inputPassword: string,
    envAdminPassword?: string
  ): { ok: true; profile: PublicStudentProfile } | { ok: false; status: number; error: string } {
    if (envAdminPassword && envAdminPassword.trim().length > 0) {
      return {
        ok: false,
        status: 409,
        error: 'Admin password is already configured via environment secrets.',
      };
    }
    if (this.data.adminPasswordHash) {
      return {
        ok: false,
        status: 409,
        error: 'Admin password has already been claimed. Please log in with your Admin Gmail and password.',
      };
    }

    const email = String(inputEmail || '').trim().toLowerCase();
    const expectedEmail = authorizedAdminEmail.trim().toLowerCase();
    if (!email || email !== expectedEmail) {
      return {
        ok: false,
        status: 403,
        error: 'Only the authorized Admin Gmail address can claim administrator access.',
      };
    }

    const password = String(inputPassword || '');
    if (password.length < 8 || password.length > 128) {
      return {
        ok: false,
        status: 400,
        error: 'Admin password must be between 8 and 128 characters long.',
      };
    }

    const now = new Date().toISOString();
    this.data.adminPasswordHash = hashPassword(password);
    this.data.adminClaimedAt = now;
    // Remove any conflicting student entry with the admin email if one ever existed
    this.data.students = this.data.students.filter((s) => s.email !== expectedEmail);
    this.persist();

    return { ok: true, profile: buildAdminPublicProfile(expectedEmail, now) };
  }

  authenticateAdmin(
    authorizedAdminEmail: string,
    rawEmail: string,
    rawPassword: string,
    envAdminPassword?: string
  ):
    | { ok: true; profile: PublicStudentProfile }
    | { ok: false; status: number; code?: string; error: string } {
    const email = String(rawEmail || '').trim().toLowerCase();
    const expectedEmail = authorizedAdminEmail.trim().toLowerCase();
    const password = String(rawPassword || '');

    if (email !== expectedEmail) {
      return { ok: false, status: 401, error: 'Incorrect email or password.' };
    }

    // Configured envAdminPassword ALWAYS overrides any claimed fallback hash
    if (envAdminPassword && envAdminPassword.trim().length > 0) {
      if (!timingSafeCompareStrings(password, envAdminPassword.trim())) {
        return { ok: false, status: 401, error: 'Incorrect admin email or password.' };
      }
      return { ok: true, profile: buildAdminPublicProfile(expectedEmail, this.data.adminClaimedAt) };
    }

    if (!this.data.adminPasswordHash) {
      return {
        ok: false,
        status: 403,
        code: 'ADMIN_SETUP_REQUIRED',
        error: 'Admin password has not been set yet. Set your Admin password once using First-Time Admin Setup.',
      };
    }

    if (!verifyPassword(password, this.data.adminPasswordHash)) {
      return { ok: false, status: 401, error: 'Incorrect admin email or password.' };
    }

    return { ok: true, profile: buildAdminPublicProfile(expectedEmail, this.data.adminClaimedAt) };
  }

  registerStudent(
    input: {
      fullName: string;
      email: string;
      phone?: string;
      departmentId?: string;
      semester?: number;
      password: string;
    },
    reservedAdminEmail?: string
  ): { ok: true; student: PublicStudentProfile } | { ok: false; status: number; error: string } {
    const fullName = String(input.fullName || '').trim().slice(0, 120);
    const email = String(input.email || '').trim().toLowerCase().slice(0, 200);
    const phone = String(input.phone || '').trim().slice(0, 25);
    const rawDept = String(input.departmentId || 'bsc-aiml').trim();
    const departmentId = SAFE_DEPT_REGEX.test(rawDept) ? rawDept : 'bsc-aiml';
    const rawSem = Number(input.semester);
    const semester = Number.isInteger(rawSem) && rawSem >= 1 && rawSem <= 12 ? rawSem : 1;
    const password = String(input.password || '');

    if (reservedAdminEmail && email === reservedAdminEmail.trim().toLowerCase()) {
      return {
        ok: false,
        status: 403,
        error: 'This Gmail address is reserved for the Administrator. Please use Login → Gmail & Pass (or First-Time Admin Setup).',
      };
    }

    if (fullName.length < 2) {
      return { ok: false, status: 400, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (!EMAIL_REGEX.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    if (password.length < 6 || password.length > 128) {
      return { ok: false, status: 400, error: 'Password must be between 6 and 128 characters long.' };
    }

    const exists = this.data.students.some((s) => s.email === email);
    if (exists) {
      return {
        ok: false,
        status: 409,
        error: 'An account with this email address already exists. Please log in instead.',
      };
    }

    const now = new Date().toISOString();
    const record: ServerStudentRecord = {
      uid: `srv_${crypto.randomBytes(12).toString('hex')}`,
      fullName,
      email,
      phone,
      departmentId,
      semester,
      role: 'student',
      status: 'active',
      authProvider: 'email-password',
      passwordHash: hashPassword(password),
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.data.students.unshift(record);
    this.persist();
    return { ok: true, student: toPublicStudentProfile(record, 0) };
  }

  syncExternalStudent(input: {
    uid: string;
    fullName?: string;
    email?: string;
    phone?: string;
    departmentId?: string;
    semester?: number;
    authProvider?: string;
    photoUrl?: string;
  }): { student: PublicStudentProfile; created: boolean } {
    const uid = String(input.uid || '').trim().slice(0, 128);
    const email = String(input.email || '').trim().toLowerCase().slice(0, 200);
    const rawProvider = String(input.authProvider || 'google.com').trim().slice(0, 40) || 'google.com';
    const safePhoto =
      typeof input.photoUrl === 'string' && /^https?:\/\//i.test(input.photoUrl.trim())
        ? input.photoUrl.trim().slice(0, 500)
        : '';
    const now = new Date().toISOString();

    const idx = this.data.students.findIndex(
      (s) => s.uid === uid || (email.length > 0 && s.email === email && s.passwordHash === null)
    );

    if (idx !== -1) {
      const existing = this.data.students[idx];
      const nextName =
        typeof input.fullName === 'string' && input.fullName.trim().length >= 2
          ? input.fullName.trim().slice(0, 120)
          : existing.fullName;
      const nextPhone =
        typeof input.phone === 'string' && input.phone.trim().length > 0
          ? input.phone.trim().slice(0, 25)
          : existing.phone;
      const nextDept =
        typeof input.departmentId === 'string' && SAFE_DEPT_REGEX.test(input.departmentId.trim())
          ? input.departmentId.trim()
          : existing.departmentId;
      const rawSem = Number(input.semester);
      const nextSem =
        Number.isInteger(rawSem) && rawSem >= 1 && rawSem <= 12 ? rawSem : existing.semester;

      const updated: ServerStudentRecord = {
        ...existing,
        uid: uid || existing.uid,
        fullName: nextName,
        email: email || existing.email,
        phone: nextPhone,
        departmentId: nextDept,
        semester: nextSem,
        authProvider: rawProvider || existing.authProvider,
        photoUrl: safePhoto || existing.photoUrl,
        lastLoginAt: now,
        updatedAt: now,
      };
      this.data.students[idx] = updated;
      this.persist();
      const dlCount = this.data.downloads.filter((d) => d.userUid === updated.uid).length;
      return { student: toPublicStudentProfile(updated, dlCount), created: false };
    }

    const fallbackName =
      typeof input.fullName === 'string' && input.fullName.trim().length >= 2
        ? input.fullName.trim().slice(0, 120)
        : email
        ? email.split('@')[0].slice(0, 120)
        : 'MCR Student';
    const rawDept = String(input.departmentId || 'bsc-aiml').trim();
    const departmentId = SAFE_DEPT_REGEX.test(rawDept) ? rawDept : 'bsc-aiml';
    const rawSem = Number(input.semester);
    const semester = Number.isInteger(rawSem) && rawSem >= 1 && rawSem <= 12 ? rawSem : 1;

    const record: ServerStudentRecord = {
      uid,
      fullName: fallbackName,
      email,
      phone: String(input.phone || '').trim().slice(0, 25),
      departmentId,
      semester,
      role: 'student',
      status: 'active',
      authProvider: rawProvider,
      photoUrl: safePhoto || undefined,
      passwordHash: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.data.students.unshift(record);
    this.persist();
    return { student: toPublicStudentProfile(record, 0), created: true };
  }

  authenticateStudent(
    rawEmail: string,
    rawPassword: string
  ):
    | { ok: true; student: PublicStudentProfile }
    | { ok: false; status: number; code?: string; error: string } {
    const email = String(rawEmail || '').trim().toLowerCase();
    const password = String(rawPassword || '');

    if (!EMAIL_REGEX.test(email) || password.length < 1 || password.length > 128) {
      return { ok: false, status: 401, error: 'Incorrect email or password.' };
    }

    const idx = this.data.students.findIndex((s) => s.email === email);
    const found = idx !== -1 ? this.data.students[idx] : undefined;
    if (!found) {
      return {
        ok: false,
        status: 404,
        code: 'ACCOUNT_NOT_REGISTERED',
        error:
          'You are not registered yet. New students must register on MCR Notes Hub first before logging in.',
      };
    }

    if (!found.passwordHash) {
      return {
        ok: false,
        status: 400,
        code: 'USE_PROVIDER_LOGIN',
        error:
          'This email is registered with Google Sign-In. Please click the Google tab to log in.',
      };
    }

    if (!verifyPassword(password, found.passwordHash)) {
      return { ok: false, status: 401, error: 'Incorrect email or password.' };
    }

    if (found.status !== 'active') {
      return {
        ok: false,
        status: 403,
        error: 'Your student account is currently suspended. Please contact the administrator.',
      };
    }

    const now = new Date().toISOString();
    this.data.students[idx] = { ...found, lastLoginAt: now };
    this.persist();

    const dlCount = this.data.downloads.filter((d) => d.userUid === found.uid).length;
    return { ok: true, student: toPublicStudentProfile(this.data.students[idx], dlCount) };
  }

  getStudentByUid(uid: string): PublicStudentProfile | null {
    const found = this.data.students.find((s) => s.uid === uid);
    if (!found) return null;
    const dlCount = this.data.downloads.filter((d) => d.userUid === found.uid).length;
    return toPublicStudentProfile(found, dlCount);
  }

  getActiveStudentByUid(uid: string): PublicStudentProfile | null {
    const found = this.data.students.find((s) => s.uid === uid && s.status === 'active');
    if (!found) return null;
    const dlCount = this.data.downloads.filter((d) => d.userUid === found.uid).length;
    return toPublicStudentProfile(found, dlCount);
  }

  updateStudentProfile(
    uid: string,
    updates: { fullName?: string; phone?: string; departmentId?: string; semester?: number }
  ): PublicStudentProfile | null {
    const idx = this.data.students.findIndex((s) => s.uid === uid && s.status === 'active');
    if (idx === -1) return null;

    const current = this.data.students[idx];
    const nextName =
      typeof updates.fullName === 'string' && updates.fullName.trim().length >= 2
        ? updates.fullName.trim().slice(0, 120)
        : current.fullName;
    const nextPhone =
      typeof updates.phone === 'string' ? updates.phone.trim().slice(0, 25) : current.phone;
    const nextDept =
      typeof updates.departmentId === 'string' && SAFE_DEPT_REGEX.test(updates.departmentId.trim())
        ? updates.departmentId.trim()
        : current.departmentId;
    const semNum = Number(updates.semester);
    const nextSem = Number.isInteger(semNum) && semNum >= 1 && semNum <= 12 ? semNum : current.semester;

    const updated: ServerStudentRecord = {
      ...current,
      fullName: nextName,
      phone: nextPhone,
      departmentId: nextDept,
      semester: nextSem,
      updatedAt: new Date().toISOString(),
    };
    this.data.students[idx] = updated;
    this.persist();
    return toPublicStudentProfile(updated);
  }

  listAllStudents(): PublicStudentProfile[] {
    const counts = new Map<string, number>();
    for (const dl of this.data.downloads) {
      counts.set(dl.userUid, (counts.get(dl.userUid) || 0) + 1);
    }
    return this.data.students.map((rec) => toPublicStudentProfile(rec, counts.get(rec.uid) || 0));
  }

  updateStudentStatus(uid: string, status: 'active' | 'suspended'): PublicStudentProfile | null {
    const idx = this.data.students.findIndex((s) => s.uid === uid);
    if (idx === -1) return null;
    this.data.students[idx] = {
      ...this.data.students[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return toPublicStudentProfile(this.data.students[idx]);
  }

  deleteStudent(uid: string): boolean {
    const before = this.data.students.length;
    this.data.students = this.data.students.filter((s) => s.uid !== uid);
    this.data.downloads = this.data.downloads.filter((d) => d.userUid !== uid);
    if (this.data.students.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  recordDownload(input: {
    userUid: string;
    noteId: string;
    noteTitle: string;
    departmentId: string;
  }): ServerDownloadRecord {
    const rec: ServerDownloadRecord = {
      id: `dl_${crypto.randomBytes(8).toString('hex')}`,
      noteId: String(input.noteId || '').slice(0, 128),
      noteTitle: String(input.noteTitle || 'Study Material').slice(0, 180),
      departmentId: String(input.departmentId || '').slice(0, 128),
      userUid: input.userUid,
      downloadedAt: new Date().toISOString(),
    };
    this.data.downloads.unshift(rec);
    if (this.data.downloads.length > 1000) {
      this.data.downloads = this.data.downloads.slice(0, 1000);
    }
    this.persist();
    return rec;
  }

  getDownloadsForUser(userUid: string): ServerDownloadRecord[] {
    return this.data.downloads.filter((d) => d.userUid === userUid).slice(0, 25);
  }

  getPublicCounts(): { serverStudentCount: number; serverDownloadCount: number } {
    return {
      serverStudentCount: this.data.students.length,
      serverDownloadCount: this.data.downloads.length,
    };
  }
}

export class AuthRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(maxAttempts = 20, windowMs = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxAttempts) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}
