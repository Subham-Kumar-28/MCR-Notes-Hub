import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  AuthRateLimiter,
  buildAdminPublicProfile,
  derivePersistentSessionSecret,
  parseCookieHeader,
  PERSISTENT_SESSION_TTL_SECONDS,
  type PublicStudentProfile,
  signSessionToken,
  StudentAuthStore,
  verifySessionToken,
} from './src/server/studentAuthStore.ts';
import { CatalogStore } from './src/server/catalogStore.ts';
import { normalizeLinkedInProfile } from './src/utils/academicUtils.ts';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const SESSION_COOKIE_NAME = 'mcr_session';

function resolveStorageRoot(): string {
  const preferred = path.resolve(ROOT_DIR, 'storage');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'mcr-notes-hub-storage');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

interface FirebaseAppletConfigLite {
  projectId?: string;
  appId?: string;
  apiKey?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfigLite {
  try {
    const cfgPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfigLite;
  } catch {
    return {
      projectId: process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT,
    };
  }
}

const STORAGE_ROOT = resolveStorageRoot();
const NOTES_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'notes');
const TEACHERS_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'teachers');
const AUTH_STORE_FILE = path.resolve(STORAGE_ROOT, 'auth-store.json');
const CATALOG_STORE_FILE = path.resolve(STORAGE_ROOT, 'catalog-store.json');

fs.mkdirSync(NOTES_STORAGE_DIR, { recursive: true });
fs.mkdirSync(TEACHERS_STORAGE_DIR, { recursive: true });

const studentAuthStore = new StudentAuthStore(AUTH_STORE_FILE);
const catalogStore = new CatalogStore(CATALOG_STORE_FILE);
const authRateLimiter = new AuthRateLimiter(25, 15 * 60 * 1000);
const feedbackRateLimiter = new AuthRateLimiter(15, 15 * 60 * 1000);

// Initialize Firebase Admin purely for cryptographic ID token verification (requires no IAM role)
const firebaseAppletCfg = loadFirebaseAppletConfig();
const firebaseProjectId = firebaseAppletCfg.projectId;
const adminApp = getApps().length
  ? getApp()
  : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
const adminAuth = getAuth(adminApp);

const DEFAULT_ADMIN_EMAIL = 'myselfsubhamkumar@gmail.com';
function getPrimaryAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
}

const SESSION_SECRET = derivePersistentSessionSecret({
  envSessionSecret: process.env.SESSION_SECRET,
  firebaseProjectId: firebaseAppletCfg.projectId,
  firebaseAppId: firebaseAppletCfg.appId,
  firebaseApiKey: firebaseAppletCfg.apiKey,
  primaryAdminEmail: getPrimaryAdminEmail(),
  envAdminPassword: process.env.ADMIN_PASSWORD,
});

function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const forwarded = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return forwarded.split(',')[0]?.trim() === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${PERSISTENT_SESSION_TTL_SECONDS}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getAuthorizedAdminEmails(): Set<string> {
  const set = new Set<string>([getPrimaryAdminEmail()]);
  const extra = process.env.ADMIN_EMAILS || '';
  for (const raw of extra.split(',')) {
    const cleaned = raw.trim().toLowerCase();
    if (cleaned) set.add(cleaned);
  }
  return set;
}

function isFirebasePasswordAdmin(decoded?: DecodedIdToken): boolean {
  if (!decoded) return false;
  const email = decoded.email?.toLowerCase() || '';
  const signInProvider = decoded.firebase?.sign_in_provider;
  return (
    decoded.email_verified === true &&
    signInProvider === 'password' &&
    getAuthorizedAdminEmails().has(email)
  );
}

const ALLOWED_NOTE_EXTENSIONS: Record<string, { fileType: string; mime: string }> = {
  '.pdf': { fileType: 'PDF', mime: 'application/pdf' },
  '.doc': { fileType: 'DOC', mime: 'application/msword' },
  '.docx': {
    fileType: 'DOCX',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  '.ppt': { fileType: 'PPT', mime: 'application/vnd.ms-powerpoint' },
  '.pptx': {
    fileType: 'PPTX',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  '.xls': { fileType: 'XLS', mime: 'application/vnd.ms-excel' },
  '.xlsx': {
    fileType: 'XLSX',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  '.txt': { fileType: 'TXT', mime: 'text/plain; charset=utf-8' },
  '.jpg': { fileType: 'JPG', mime: 'image/jpeg' },
  '.jpeg': { fileType: 'JPG', mime: 'image/jpeg' },
  '.png': { fileType: 'PNG', mime: 'image/png' },
  '.zip': { fileType: 'ZIP', mime: 'application/zip' },
};

const ALLOWED_PHOTO_EXTENSIONS: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const SAFE_FILE_ID_REGEX = /^[a-zA-Z0-9_.\-]{4,128}$/;

function resolveConfinedPath(baseDir: string, fileId: string): string | null {
  if (!SAFE_FILE_ID_REGEX.test(fileId) || fileId.includes('..') || fileId.includes('/') || fileId.includes('\\')) {
    return null;
  }
  const resolved = path.resolve(baseDir, fileId);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function sanitizeDownloadFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\s()]/g, '_').slice(0, 180) || 'study-material';
}

interface AuthRequest extends Request {
  user?: DecodedIdToken;
  serverStudent?: PublicStudentProfile;
  serverAdmin?: PublicStudentProfile;
}

function extractRequestAuthToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME]?.trim();
  return cookieToken || null;
}

async function requireVerifiedAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = extractRequestAuthToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in to access study materials.' });
    return;
  }

  // Signed server-issued session tokens (Admin Gmail+Pass or Student Gmail+Pass)
  if (token.startsWith('mcr1.')) {
    const payload = verifySessionToken(token, SESSION_SECRET);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
      return;
    }

    if (payload.role === 'admin') {
      if (!getAuthorizedAdminEmails().has(payload.email.toLowerCase())) {
        res.status(403).json({ error: 'Administrator session is not authorized.' });
        return;
      }
      req.serverAdmin = buildAdminPublicProfile(payload.email.toLowerCase());
      next();
      return;
    }

    const existingStudent = studentAuthStore.getStudentByUid(payload.uid);
    if (existingStudent) {
      if (existingStudent.status !== 'active') {
        res.status(403).json({ error: 'Student account is inactive or suspended.' });
        return;
      }
      req.serverStudent = existingStudent;
      next();
      return;
    }

    // If the container restarted and local auth-store.json was fresh, preserve the cryptographically verified student session
    const synced = studentAuthStore.syncExternalStudent({
      uid: payload.uid,
      email: payload.email,
      fullName: payload.fullName || payload.email.split('@')[0] || 'MCR Student',
      departmentId: payload.departmentId || 'bsc-aiml',
      semester: payload.semester || 1,
      authProvider: 'email-password',
    });
    req.serverStudent = synced.student;
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const isVerified = decoded.email_verified === true || Boolean(decoded.phone_number);
    if (!isVerified) {
      res.status(403).json({ error: 'Please verify your email address or phone number before downloading notes.' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

async function requireVerifiedAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  await requireVerifiedAuth(req, res, () => {
    if (req.serverAdmin || isFirebasePasswordAdmin(req.user)) {
      next();
      return;
    }
    res.status(403).json({ error: 'Administrator Gmail & Password authentication is required for this action.' });
  });
}

const noteUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB limit
    files: 1,
  },
});

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit
    files: 1,
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public runtime configuration
  app.get('/api/config/public', (_req, res) => {
    const contactEmail = process.env.ADMIN_CONTACT_EMAIL?.trim() || '';
    const storedProfile = catalogStore.getSiteProfile();
    const envLinkedIn = normalizeLinkedInProfile(
      process.env.ADMIN_LINKEDIN_URL || process.env.LINKEDIN_ID || ''
    );
    const adminLinkedInUrl = storedProfile.adminLinkedInUrl || envLinkedIn?.url || null;
    const adminLinkedInHandle = storedProfile.adminLinkedInHandle || envLinkedIn?.handle || null;

    res.json({
      adminContactEmail: contactEmail || null,
      adminLinkedInUrl,
      adminLinkedInHandle,
      auroraSettings: catalogStore.getAuroraSettings(),
      maxNoteFileSizeMb: 25,
      allowedFileTypes: ['PDF', 'DOC', 'DOCX', 'PPT', 'PPTX', 'XLS', 'XLSX', 'TXT', 'JPG', 'PNG', 'ZIP'],
    });
  });

  app.put('/api/admin/site-profile', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as { adminLinkedIn?: string };
    const result = catalogStore.updateSiteProfile(String(body.adminLinkedIn ?? ''));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      adminLinkedInUrl: result.siteProfile.adminLinkedInUrl,
      adminLinkedInHandle: result.siteProfile.adminLinkedInHandle,
    });
  });

  app.put('/api/admin/aurora-settings', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const updated = catalogStore.updateAuroraSettings(req.body);
    res.json({
      ok: true,
      auroraSettings: updated,
    });
  });

  // Public non-PII catalog & counts
  app.get('/api/catalog', (_req, res) => {
    res.json(catalogStore.getPublicCatalog());
  });

  app.get('/api/stats/public-extra', (_req, res) => {
    res.json(studentAuthStore.getPublicCounts());
  });

  // Public write-only private feedback submission (never returned publicly)
  app.post('/api/feedback', (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!feedbackRateLimiter.check(`fb:${clientKey}`)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a few minutes and try again.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = catalogStore.submitFeedback({
      studentName: typeof body.studentName === 'string' ? body.studentName : '',
      email: typeof body.email === 'string' ? body.email : '',
      subject: typeof body.subject === 'string' ? body.subject : '',
      message: typeof body.message === 'string' ? body.message : '',
      userUid: typeof body.userUid === 'string' ? body.userUid : 'guest',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ id: result.feedback.id });
  });

  // Admin setup status (never exposes email or password hash)
  app.get('/api/auth/admin-status', (_req, res) => {
    res.json(studentAuthStore.getAdminSetupStatus(process.env.ADMIN_PASSWORD));
  });

  // One-time first-run Admin password claim (locks itself immediately once claimed or when ADMIN_PASSWORD is set)
  app.post('/api/auth/admin-claim', (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!authRateLimiter.check(`admin-claim:${clientKey}`)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const inputEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const inputPassword = typeof body.password === 'string' ? body.password : '';
    const authorizedEmail = getAuthorizedAdminEmails().has(inputEmail) ? inputEmail : getPrimaryAdminEmail();

    const result = studentAuthStore.claimAdminPassword(
      authorizedEmail,
      inputEmail,
      inputPassword,
      process.env.ADMIN_PASSWORD
    );

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(
      { uid: result.profile.uid, email: result.profile.email, role: 'admin' },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    res.status(201).json({ token, isAdmin: true, profile: result.profile });
  });

  // Server-backed Email + Password Student Registration (blocks reserved Admin emails)
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!authRateLimiter.check(`register:${clientKey}`)) {
      res.status(429).json({ error: 'Too many registration attempts. Please wait a few minutes and try again.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const reservedMatch = getAuthorizedAdminEmails().has(rawEmail) ? rawEmail : getPrimaryAdminEmail();

    const result = studentAuthStore.registerStudent(
      {
        fullName: typeof body.fullName === 'string' ? body.fullName : '',
        email: rawEmail,
        phone: typeof body.phone === 'string' ? body.phone : '',
        departmentId: typeof body.departmentId === 'string' ? body.departmentId : 'bsc-aiml',
        semester: typeof body.semester === 'number' ? body.semester : Number(body.semester) || 1,
        password: typeof body.password === 'string' ? body.password : '',
      },
      reservedMatch
    );

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(
      {
        uid: result.student.uid,
        email: result.student.email,
        role: 'student',
        fullName: result.student.fullName,
        departmentId: result.student.departmentId,
        semester: result.student.semester,
      },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    res.status(201).json({ token, isAdmin: false, profile: result.student });
  });

  // Server-backed Email + Password Login (Admin Gmail+Pass -> Admin role; Student Gmail+Pass -> Student role)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!authRateLimiter.check(`login:${clientKey}`)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes and try again.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    // Check if logging in with an authorized Admin Gmail
    if (getAuthorizedAdminEmails().has(email)) {
      const adminRes = studentAuthStore.authenticateAdmin(
        email,
        email,
        password,
        process.env.ADMIN_PASSWORD
      );
      if (!adminRes.ok) {
        res.status(adminRes.status).json({ error: adminRes.error, code: adminRes.code });
        return;
      }
      const token = signSessionToken(
        { uid: adminRes.profile.uid, email: adminRes.profile.email, role: 'admin' },
        SESSION_SECRET
      );
      setSessionCookie(req, res, token);
      res.json({ token, isAdmin: true, profile: adminRes.profile });
      return;
    }

    const result = studentAuthStore.authenticateStudent(email, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, code: result.code });
      return;
    }

    const token = signSessionToken(
      {
        uid: result.student.uid,
        email: result.student.email,
        role: 'student',
        fullName: result.student.fullName,
        departmentId: result.student.departmentId,
        semester: result.student.semester,
      },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    res.json({ token, isAdmin: false, profile: result.student });
  });

  // Explicit logout clears persistent HttpOnly session cookie
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Silent session restoration endpoint (returns 200 { authenticated: false } for guests so browser console stays clean)
  app.get('/api/auth/session', async (req: AuthRequest, res: Response) => {
    const token = extractRequestAuthToken(req);
    if (!token) {
      res.json({ authenticated: false });
      return;
    }

    if (token.startsWith('mcr1.')) {
      const payload = verifySessionToken(token, SESSION_SECRET);
      if (!payload) {
        clearSessionCookie(req, res);
        res.json({ authenticated: false });
        return;
      }

      if (payload.role === 'admin') {
        if (!getAuthorizedAdminEmails().has(payload.email.toLowerCase())) {
          clearSessionCookie(req, res);
          res.json({ authenticated: false });
          return;
        }
        const adminProfile = buildAdminPublicProfile(payload.email.toLowerCase());
        const refreshedToken = signSessionToken(
          { uid: adminProfile.uid, email: adminProfile.email, role: 'admin' },
          SESSION_SECRET
        );
        setSessionCookie(req, res, refreshedToken);
        res.json({
          authenticated: true,
          uid: adminProfile.uid,
          email: adminProfile.email,
          emailVerified: true,
          phoneNumber: null,
          isAdmin: true,
          profile: adminProfile,
          token: refreshedToken,
        });
        return;
      }

      let student = studentAuthStore.getStudentByUid(payload.uid);
      if (student && student.status !== 'active') {
        clearSessionCookie(req, res);
        res.json({ authenticated: false });
        return;
      }
      if (!student) {
        student = studentAuthStore.syncExternalStudent({
          uid: payload.uid,
          email: payload.email,
          fullName: payload.fullName || payload.email.split('@')[0] || 'MCR Student',
          departmentId: payload.departmentId || 'bsc-aiml',
          semester: payload.semester || 1,
          authProvider: 'email-password',
        }).student;
      }
      const refreshedToken = signSessionToken(
        {
          uid: student.uid,
          email: student.email,
          role: 'student',
          fullName: student.fullName,
          departmentId: student.departmentId,
          semester: student.semester,
        },
        SESSION_SECRET
      );
      setSessionCookie(req, res, refreshedToken);
      res.json({
        authenticated: true,
        uid: student.uid,
        email: student.email,
        emailVerified: true,
        phoneNumber: student.phone || null,
        isAdmin: false,
        profile: student,
        token: refreshedToken,
      });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const isVerified = decoded.email_verified === true || Boolean(decoded.phone_number);
      if (!isVerified) {
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        uid: decoded.uid,
        email: decoded.email || null,
        emailVerified: Boolean(decoded.email_verified),
        phoneNumber: decoded.phone_number || null,
        isAdmin: isFirebasePasswordAdmin(decoded),
      });
    } catch {
      res.json({ authenticated: false });
    }
  });

  // Server-side verified session & role inspection (with sliding persistent session renewal)
  app.get('/api/auth/me', requireVerifiedAuth, (req: AuthRequest, res) => {
    if (req.serverAdmin) {
      const refreshedToken = signSessionToken(
        { uid: req.serverAdmin.uid, email: req.serverAdmin.email, role: 'admin' },
        SESSION_SECRET
      );
      setSessionCookie(req, res, refreshedToken);
      res.json({
        uid: req.serverAdmin.uid,
        email: req.serverAdmin.email,
        emailVerified: true,
        phoneNumber: null,
        isAdmin: true,
        profile: req.serverAdmin,
        token: refreshedToken,
      });
      return;
    }
    if (req.serverStudent) {
      const refreshedToken = signSessionToken(
        {
          uid: req.serverStudent.uid,
          email: req.serverStudent.email,
          role: 'student',
          fullName: req.serverStudent.fullName,
          departmentId: req.serverStudent.departmentId,
          semester: req.serverStudent.semester,
        },
        SESSION_SECRET
      );
      setSessionCookie(req, res, refreshedToken);
      res.json({
        uid: req.serverStudent.uid,
        email: req.serverStudent.email,
        emailVerified: true,
        phoneNumber: req.serverStudent.phone || null,
        isAdmin: false,
        profile: req.serverStudent,
        token: refreshedToken,
      });
      return;
    }

    res.json({
      uid: req.user?.uid,
      email: req.user?.email || null,
      emailVerified: Boolean(req.user?.email_verified),
      phoneNumber: req.user?.phone_number || null,
      isAdmin: isFirebasePasswordAdmin(req.user),
    });
  });

  // Server-auth student profile update
  app.patch('/api/auth/profile', requireVerifiedAuth, (req: AuthRequest, res: Response) => {
    if (req.serverAdmin) {
      res.json({ profile: req.serverAdmin });
      return;
    }
    if (!req.serverStudent) {
      res.status(400).json({ error: 'Firebase-authenticated profiles are updated directly in Firestore.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = studentAuthStore.updateStudentProfile(req.serverStudent.uid, {
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      departmentId: typeof body.departmentId === 'string' ? body.departmentId : undefined,
      semester: typeof body.semester === 'number' ? body.semester : Number(body.semester) || undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }
    const refreshedToken = signSessionToken(
      {
        uid: updated.uid,
        email: updated.email,
        role: 'student',
        fullName: updated.fullName,
        departmentId: updated.departmentId,
        semester: updated.semester,
      },
      SESSION_SECRET
    );
    setSessionCookie(req, res, refreshedToken);
    res.json({ profile: updated, token: refreshedToken });
  });

  // Sync verified Firebase student (Google Sign-In, Firebase Email, Phone OTP) into the Admin Database
  app.post('/api/auth/sync-student', requireVerifiedAuth, (req: AuthRequest, res: Response) => {
    if (req.serverAdmin) {
      res.json({ student: req.serverAdmin, created: false });
      return;
    }
    if (req.serverStudent) {
      res.json({ student: req.serverStudent, created: false });
      return;
    }
    if (!req.user) {
      res.status(401).json({ error: 'Verified user session required.' });
      return;
    }

    const tokenEmail = (req.user.email || '').trim().toLowerCase();
    // Never register an authorized admin email as a normal student
    if (tokenEmail && getAuthorizedAdminEmails().has(tokenEmail)) {
      res.json({ student: null, created: false });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const providerFromToken = req.user.firebase?.sign_in_provider || 'firebase';
    const rawProvider =
      typeof body.authProvider === 'string' && body.authProvider.trim().length > 0
        ? body.authProvider.trim()
        : providerFromToken;

    const synced = studentAuthStore.syncExternalStudent({
      uid: req.user.uid,
      fullName:
        typeof body.fullName === 'string' && body.fullName.trim().length >= 2
          ? body.fullName.trim()
          : typeof req.user.name === 'string'
          ? req.user.name
          : undefined,
      email: tokenEmail,
      phone:
        typeof body.phone === 'string' && body.phone.trim().length > 0
          ? body.phone.trim()
          : req.user.phone_number || '',
      departmentId: typeof body.departmentId === 'string' ? body.departmentId : undefined,
      semester: typeof body.semester === 'number' ? body.semester : Number(body.semester) || undefined,
      authProvider: rawProvider,
      photoUrl:
        typeof req.user.picture === 'string' && req.user.picture.trim().length > 0
          ? req.user.picture
          : typeof body.photoUrl === 'string'
          ? body.photoUrl
          : undefined,
    });

    res.json(synced);
  });

  // Server-auth student download history (supports both server-auth and Firebase-synced students)
  app.get('/api/auth/downloads', requireVerifiedAuth, (req: AuthRequest, res: Response) => {
    const uid = req.serverStudent?.uid || req.serverAdmin?.uid || req.user?.uid;
    if (!uid) {
      res.json({ downloads: [] });
      return;
    }
    res.json({ downloads: studentAuthStore.getDownloadsForUser(uid) });
  });

  app.post('/api/auth/downloads', requireVerifiedAuth, (req: AuthRequest, res: Response) => {
    const uid = req.serverStudent?.uid || req.serverAdmin?.uid || req.user?.uid;
    if (!uid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const noteId = typeof body.noteId === 'string' ? body.noteId : '';
    const record = studentAuthStore.recordDownload({
      userUid: uid,
      noteId,
      noteTitle: typeof body.noteTitle === 'string' ? body.noteTitle : 'Study Material',
      departmentId: typeof body.departmentId === 'string' ? body.departmentId : '',
    });
    if (noteId) {
      catalogStore.incrementNoteDownload(noteId);
    }
    res.status(201).json({ download: record });
  });

  // ===== ADMIN-ONLY CATALOG, FEEDBACK & STUDENT ROUTES =====

  app.get('/api/admin/students', requireVerifiedAdmin, (_req: AuthRequest, res: Response) => {
    res.json({ students: studentAuthStore.listAllStudents() });
  });

  app.patch('/api/admin/students/:uid', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const uid = String(req.params.uid || '');
    const status = (req.body as { status?: unknown })?.status;
    if (status !== 'active' && status !== 'suspended') {
      res.status(400).json({ error: 'Status must be either active or suspended.' });
      return;
    }
    const updated = studentAuthStore.updateStudentStatus(uid, status);
    if (!updated) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    res.json({ student: updated });
  });

  app.delete('/api/admin/students/:uid', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const uid = String(req.params.uid || '');
    const removed = studentAuthStore.deleteStudent(uid);
    if (!removed) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/admin/departments/init', requireVerifiedAdmin, (_req: AuthRequest, res: Response) => {
    res.status(201).json({ departments: catalogStore.initDefaultDepartments() });
  });

  app.post('/api/admin/departments', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = catalogStore.upsertDepartment({
      id: typeof body.id === 'string' ? body.id : undefined,
      name: typeof body.name === 'string' ? body.name : '',
      shortCode: typeof body.shortCode === 'string' ? body.shortCode : '',
      description: typeof body.description === 'string' ? body.description : '',
      accentColor: typeof body.accentColor === 'string' ? body.accentColor : 'violet',
      semesters: Array.isArray(body.semesters) ? body.semesters.map(Number) : [1, 2, 3, 4, 5, 6],
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ department: result.department });
  });

  app.delete('/api/admin/departments/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    catalogStore.deleteDepartment(String(req.params.id || ''));
    res.json({ deleted: true });
  });

  app.post('/api/admin/subjects', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = catalogStore.createSubject({
      departmentId: typeof body.departmentId === 'string' ? body.departmentId : '',
      semester: Number(body.semester),
      name: typeof body.name === 'string' ? body.name : '',
      code: typeof body.code === 'string' ? body.code : '',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ subject: result.subject });
  });

  app.delete('/api/admin/subjects/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    catalogStore.deleteSubject(String(req.params.id || ''));
    res.json({ deleted: true });
  });

  app.post('/api/admin/notes', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const uploaderUid = req.serverAdmin?.uid || req.user?.uid || 'admin_primary';
    const result = catalogStore.createNote(
      {
        title: typeof body.title === 'string' ? body.title : '',
        description: typeof body.description === 'string' ? body.description : '',
        departmentId: typeof body.departmentId === 'string' ? body.departmentId : '',
        departmentName: typeof body.departmentName === 'string' ? body.departmentName : '',
        semester: Number(body.semester),
        subject: typeof body.subject === 'string' ? body.subject : '',
        fileType: typeof body.fileType === 'string' ? body.fileType : '',
        fileSize: Number(body.fileSize),
        fileName: typeof body.fileName === 'string' ? body.fileName : '',
        storedFileId: typeof body.storedFileId === 'string' ? body.storedFileId : '',
      },
      uploaderUid
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ note: result.note });
  });

  app.patch('/api/admin/notes/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = catalogStore.updateNote(String(req.params.id || ''), {
      title: typeof body.title === 'string' ? body.title : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      departmentId: typeof body.departmentId === 'string' ? body.departmentId : undefined,
      departmentName: typeof body.departmentName === 'string' ? body.departmentName : undefined,
      semester: body.semester !== undefined ? Number(body.semester) : undefined,
      subject: typeof body.subject === 'string' ? body.subject : undefined,
      fileType: typeof body.fileType === 'string' ? body.fileType : undefined,
      fileSize: body.fileSize !== undefined ? Number(body.fileSize) : undefined,
      fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
      storedFileId: typeof body.storedFileId === 'string' ? body.storedFileId : undefined,
    });
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ note: result.note });
  });

  app.delete('/api/admin/notes/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    catalogStore.deleteNote(String(req.params.id || ''));
    res.json({ deleted: true });
  });

  app.post('/api/admin/teachers', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = catalogStore.upsertTeacher({
      id: typeof body.id === 'string' ? body.id : undefined,
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      department: typeof body.department === 'string' ? body.department : '',
      designation: typeof body.designation === 'string' ? body.designation : '',
      bio: typeof body.bio === 'string' ? body.bio : '',
      photoUrl: typeof body.photoUrl === 'string' ? body.photoUrl : '',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ teacher: result.teacher });
  });

  app.delete('/api/admin/teachers/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    catalogStore.deleteTeacher(String(req.params.id || ''));
    res.json({ deleted: true });
  });

  app.get('/api/admin/feedback', requireVerifiedAdmin, (_req: AuthRequest, res: Response) => {
    res.json({ feedback: catalogStore.listFeedback() });
  });

  app.patch('/api/admin/feedback/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const isRead = Boolean((req.body as { isRead?: unknown })?.isRead);
    catalogStore.markFeedbackRead(String(req.params.id || ''), isRead);
    res.json({ updated: true });
  });

  app.delete('/api/admin/feedback/:id', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    catalogStore.deleteFeedback(String(req.params.id || ''));
    res.json({ deleted: true });
  });

  // Admin-only study note binary upload
  app.post(
    '/api/admin/upload-note',
    requireVerifiedAdmin,
    noteUpload.single('file'),
    (req: AuthRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a file to upload.' });
        return;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      const allowed = ALLOWED_NOTE_EXTENSIONS[ext];
      if (!allowed) {
        res.status(400).json({
          error:
            'Unsupported file format. Allowed formats: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, JPG, PNG, ZIP.',
        });
        return;
      }

      const storedFileId = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      const targetPath = resolveConfinedPath(NOTES_STORAGE_DIR, storedFileId);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid generated file identifier.' });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);
      res.status(201).json({
        storedFileId,
        fileName: sanitizeDownloadFilename(file.originalname),
        fileType: allowed.fileType,
        fileSize: file.size,
      });
    }
  );

  // Admin-only delete note binary
  app.delete('/api/admin/files/notes/:fileId', requireVerifiedAdmin, (req: AuthRequest, res: Response) => {
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedPath(NOTES_STORAGE_DIR, fileId);
    if (!targetPath) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    res.json({ deleted: true });
  });

  // Authenticated student & admin protected note download / PDF preview
  app.get('/api/files/notes/:fileId', requireVerifiedAuth, (req: AuthRequest, res: Response) => {
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedPath(NOTES_STORAGE_DIR, fileId);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Study material file not found on the server.' });
      return;
    }

    const ext = path.extname(fileId).toLowerCase();
    const meta = ALLOWED_NOTE_EXTENSIONS[ext];
    const mime = meta?.mime || 'application/octet-stream';
    const requestedName =
      typeof req.query.filename === 'string' && req.query.filename.trim()
        ? sanitizeDownloadFilename(req.query.filename)
        : fileId;
    const isPreview = req.query.mode === 'preview' && (ext === '.pdf' || ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.txt');

    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `${isPreview ? 'inline' : 'attachment'}; filename="${requestedName}"`
    );
    fs.createReadStream(targetPath).pipe(res);
  });

  // Admin-only teacher photograph upload
  app.post(
    '/api/admin/upload-teacher-photo',
    requireVerifiedAdmin,
    photoUpload.single('photo'),
    (req: AuthRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a teacher photograph (JPG, PNG, or WEBP).' });
        return;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_PHOTO_EXTENSIONS[ext]) {
        res.status(400).json({ error: 'Invalid image format. Only JPG, PNG, and WEBP photos are allowed.' });
        return;
      }

      const fileId = `teacher-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const targetPath = resolveConfinedPath(TEACHERS_STORAGE_DIR, fileId);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid photo filename.' });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);
      res.status(201).json({
        photoUrl: `/api/media/teachers/${fileId}`,
      });
    }
  );

  // Publicly readable teacher photo delivery (confined strictly to TEACHERS_STORAGE_DIR)
  app.get('/api/media/teachers/:fileId', (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedPath(TEACHERS_STORAGE_DIR, fileId);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Photo not found.' });
      return;
    }
    const ext = path.extname(fileId).toLowerCase();
    const mime = ALLOWED_PHOTO_EXTENSIONS[ext] || 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(targetPath).pipe(res);
  });

  // Multer error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Uploaded file exceeds the maximum allowed size limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MCR Notes Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
