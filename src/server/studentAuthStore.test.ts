import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AuthRateLimiter,
  derivePersistentSessionSecret,
  hashPassword,
  parseCookieHeader,
  PERSISTENT_SESSION_TTL_SECONDS,
  signSessionToken,
  StudentAuthStore,
  verifyPassword,
  verifySessionToken,
} from './studentAuthStore';

const TEST_ADMIN_EMAIL = 'myselfsubhamkumar@gmail.com';

test('hashPassword uses unique salts and verifies accurately', () => {
  const h1 = hashPassword('MySecurePass123!');
  const h2 = hashPassword('MySecurePass123!');
  assert.notEqual(h1, h2);
  assert.ok(h1.startsWith('scrypt$'));
  assert.equal(verifyPassword('MySecurePass123!', h1), true);
  assert.equal(verifyPassword('WrongPassword!', h1), false);
});

test('signSessionToken and verifySessionToken support student and admin roles and reject tampering', () => {
  const secret = 'test-signing-secret-0123456789abcdef';
  const studentTok = signSessionToken(
    { uid: 'srv_abc123', email: 'student@gmail.com', role: 'student' },
    secret,
    1000,
    3600
  );
  const adminTok = signSessionToken(
    { uid: 'admin_primary', email: TEST_ADMIN_EMAIL, role: 'admin' },
    secret,
    1000,
    3600
  );

  assert.equal(verifySessionToken(studentTok, secret, 2000)?.role, 'student');
  assert.equal(verifySessionToken(adminTok, secret, 2000)?.role, 'admin');

  // Expired token rejected
  assert.equal(verifySessionToken(adminTok, secret, 5000), null);

  // Tampered token rejected
  const tampered = `${adminTok.slice(0, -4)}AAAA`;
  assert.equal(verifySessionToken(tampered, secret, 2000), null);

  // Wrong secret rejected
  assert.equal(verifySessionToken(adminTok, 'other-secret', 2000), null);
});

test('Admin first-run claim locks once claimed, blocks non-admin emails, and respects ADMIN_PASSWORD env override', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcr-admin-test-'));
  const storePath = path.join(tmpDir, 'auth-store.json');
  try {
    const store = new StudentAuthStore(storePath);

    // Initially needs first-run claim when env password is empty
    assert.equal(store.getAdminSetupStatus('').needsFirstRunClaim, true);

    // Non-admin email (including sg4566745@gmail.com) cannot claim admin
    const badClaim = store.claimAdminPassword(TEST_ADMIN_EMAIL, 'sg4566745@gmail.com', 'StrongPass@123');
    assert.equal(badClaim.ok, false);
    if (!badClaim.ok) assert.equal(badClaim.status, 403);

    // sg4566745@gmail.com can register and log in cleanly as a normal student
    const normalStudentReg = store.registerStudent(
      { fullName: 'Normal Student', email: 'sg4566745@gmail.com', password: 'StudentPass@123' },
      TEST_ADMIN_EMAIL
    );
    assert.equal(normalStudentReg.ok, true);
    if (normalStudentReg.ok) {
      assert.equal(normalStudentReg.student.role, 'student');
      assert.equal(normalStudentReg.student.email, 'sg4566745@gmail.com');
    }

    // Reserved admin email cannot be registered as a normal student
    const regReserved = store.registerStudent(
      { fullName: 'Fake Admin', email: TEST_ADMIN_EMAIL, password: 'Password@123' },
      TEST_ADMIN_EMAIL
    );
    assert.equal(regReserved.ok, false);
    if (!regReserved.ok) assert.equal(regReserved.status, 403);

    // Authorized admin claims password once
    const claimed = store.claimAdminPassword(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'AdminPass@2026');
    assert.equal(claimed.ok, true);
    assert.equal(store.getAdminSetupStatus('').needsFirstRunClaim, false);

    // Second claim attempt is locked
    const repeatClaim = store.claimAdminPassword(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'OtherPass@2026');
    assert.equal(repeatClaim.ok, false);
    if (!repeatClaim.ok) assert.equal(repeatClaim.status, 409);

    // Admin login succeeds with claimed password and fails with wrong password
    assert.equal(store.authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'AdminPass@2026').ok, true);
    assert.equal(store.authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'WrongPass').ok, false);

    // Configured env ADMIN_PASSWORD always overrides claimed fallback hash
    assert.equal(
      store.authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'AdminPass@2026', 'EnvSecret@999').ok,
      false
    );
    assert.equal(
      store.authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_EMAIL, 'EnvSecret@999', 'EnvSecret@999').ok,
      true
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('StudentAuthStore registers, authenticates, blocks duplicates/suspensions, and never leaks passwordHash', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcr-auth-test-'));
  const storePath = path.join(tmpDir, 'auth-store.json');
  try {
    const store = new StudentAuthStore(storePath);

    const reg = store.registerStudent(
      {
        fullName: 'Ananya Kumari',
        email: 'Ananya.Student@gmail.com',
        phone: '+919876543210',
        departmentId: 'bsc-cs',
        semester: 3,
        password: 'Password@123',
      },
      TEST_ADMIN_EMAIL
    );
    assert.equal(reg.ok, true);
    if (reg.ok) {
      assert.equal(reg.student.email, 'ananya.student@gmail.com');
      assert.equal(reg.student.role, 'student');
      assert.equal('passwordHash' in reg.student, false);
    }

    // Duplicate email rejected
    const dup = store.registerStudent(
      {
        fullName: 'Duplicate User',
        email: 'ananya.student@gmail.com',
        password: 'Password@456',
      },
      TEST_ADMIN_EMAIL
    );
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.status, 409);

    // Unregistered student receives explicit registration-required message
    const unregistered = store.authenticateStudent('brandnew.student@gmail.com', 'Password@123');
    assert.equal(unregistered.ok, false);
    if (!unregistered.ok) {
      assert.equal(unregistered.status, 404);
      assert.equal(unregistered.code, 'ACCOUNT_NOT_REGISTERED');
      assert.match(unregistered.error, /register/i);
    }

    // Valid login succeeds
    const loginOk = store.authenticateStudent('ananya.student@gmail.com', 'Password@123');
    assert.equal(loginOk.ok, true);

    // Wrong password fails with 401 (not ACCOUNT_NOT_REGISTERED)
    const loginBad = store.authenticateStudent('ananya.student@gmail.com', 'WrongPass');
    assert.equal(loginBad.ok, false);
    if (!loginBad.ok) {
      assert.equal(loginBad.status, 401);
      assert.notEqual(loginBad.code, 'ACCOUNT_NOT_REGISTERED');
    }

    // Suspended account blocked from login and active lookup
    if (reg.ok) {
      store.updateStudentStatus(reg.student.uid, 'suspended');
      const suspendedLogin = store.authenticateStudent('ananya.student@gmail.com', 'Password@123');
      assert.equal(suspendedLogin.ok, false);
      if (!suspendedLogin.ok) assert.equal(suspendedLogin.status, 403);
      assert.equal(store.getActiveStudentByUid(reg.student.uid), null);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AuthRateLimiter blocks requests beyond threshold within window', () => {
  const limiter = new AuthRateLimiter(3, 60_000);
  assert.equal(limiter.check('127.0.0.1', 1000), true);
  assert.equal(limiter.check('127.0.0.1', 2000), true);
  assert.equal(limiter.check('127.0.0.1', 3000), true);
  assert.equal(limiter.check('127.0.0.1', 4000), false);
  // Allowed again after window expires
  assert.equal(limiter.check('127.0.0.1', 62_000), true);
});

test('StudentAuthStore syncs Google and Phone OTP students with full details, preserves suspension, and lists all students for Admin', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcr-sync-test-'));
  const storePath = path.join(tmpDir, 'auth-store.json');
  try {
    const store = new StudentAuthStore(storePath);

    // 1. Register a regular Gmail & Password student
    const emailReg = store.registerStudent(
      {
        fullName: 'Riya Verma',
        email: 'riya@gmail.com',
        phone: '+919111222333',
        departmentId: 'bsc-cs',
        semester: 2,
        password: 'Password@123',
      },
      TEST_ADMIN_EMAIL
    );
    assert.equal(emailReg.ok, true);

    // 2. Sync a Google Sign-In student
    const googleSync = store.syncExternalStudent({
      uid: 'fb_google_uid_001',
      fullName: 'Subham Student',
      email: 'sg4566745@gmail.com',
      phone: '+919876500001',
      departmentId: 'bsc-aiml',
      semester: 4,
      authProvider: 'google.com',
      photoUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
    });
    assert.equal(googleSync.created, true);
    assert.equal(googleSync.student.authProvider, 'google.com');
    assert.equal(googleSync.student.photoUrl, 'https://lh3.googleusercontent.com/avatar.jpg');
    assert.equal('passwordHash' in googleSync.student, false);

    // 3. Record a download for the Google student and sync a Phone OTP student
    store.recordDownload({
      userUid: 'fb_google_uid_001',
      noteId: 'note-1',
      noteTitle: 'AI Unit 1 Notes',
      departmentId: 'bsc-aiml',
    });
    const phoneSync = store.syncExternalStudent({
      uid: 'fb_phone_uid_002',
      fullName: 'Aarav Kumar',
      phone: '+919999888777',
      departmentId: 'commerce',
      semester: 1,
      authProvider: 'phone',
    });
    assert.equal(phoneSync.created, true);

    // 4. Admin lists ALL students (Email + Google + Phone) with download counts
    const all = store.listAllStudents();
    assert.equal(all.length, 3);
    const googleRow = all.find((s) => s.uid === 'fb_google_uid_001');
    assert.equal(googleRow?.downloadCount, 1);
    assert.equal(googleRow?.email, 'sg4566745@gmail.com');
    assert.equal(googleRow?.departmentId, 'bsc-aiml');

    // 5. Google-registered student trying Gmail+Pass gets USE_PROVIDER_LOGIN hint
    const wrongMethod = store.authenticateStudent('sg4566745@gmail.com', 'SomePassword123');
    assert.equal(wrongMethod.ok, false);
    if (!wrongMethod.ok) {
      assert.equal(wrongMethod.code, 'USE_PROVIDER_LOGIN');
    }

    // 6. Admin suspending a Google student persists across future syncs
    store.updateStudentStatus('fb_google_uid_001', 'suspended');
    const resync = store.syncExternalStudent({
      uid: 'fb_google_uid_001',
      fullName: 'Subham Updated',
      email: 'sg4566745@gmail.com',
      semester: 5,
      authProvider: 'google.com',
    });
    assert.equal(resync.created, false);
    assert.equal(resync.student.status, 'suspended');
    assert.equal(resync.student.semester, 5);
    assert.equal(resync.student.fullName, 'Subham Updated');

    // 7. Admin can delete Google student cleanly
    assert.equal(store.deleteStudent('fb_google_uid_001'), true);
    assert.equal(store.listAllStudents().length, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Persistent sessions stay valid for 365 days and survive deterministic server restarts', () => {
  assert.equal(PERSISTENT_SESSION_TTL_SECONDS, 365 * 24 * 60 * 60);

  const secretBoot1 = derivePersistentSessionSecret({
    firebaseProjectId: 'fluted-booth-s5wls',
    firebaseAppId: '1:123:web:abc',
    firebaseApiKey: 'AIzaTestKey',
    primaryAdminEmail: TEST_ADMIN_EMAIL,
  });
  const secretBoot2 = derivePersistentSessionSecret({
    firebaseProjectId: 'fluted-booth-s5wls',
    firebaseAppId: '1:123:web:abc',
    firebaseApiKey: 'AIzaTestKey',
    primaryAdminEmail: TEST_ADMIN_EMAIL,
  });
  assert.equal(secretBoot1, secretBoot2);
  assert.equal(secretBoot1.length, 64);

  const explicit = derivePersistentSessionSecret({
    envSessionSecret: 'explicit-production-secret-123456',
    firebaseProjectId: 'fluted-booth-s5wls',
  });
  assert.equal(explicit, 'explicit-production-secret-123456');

  const nowSec = 1_700_000_000;
  const token = signSessionToken(
    {
      uid: 'srv_persist_1',
      email: 'persist@gmail.com',
      role: 'student',
      fullName: 'Persistent Student',
      departmentId: 'bsc-cs',
      semester: 4,
    },
    secretBoot1,
    nowSec
  );

  // Valid after 30 days on a restarted server using deterministic secretBoot2
  const verifiedAfter30Days = verifySessionToken(token, secretBoot2, nowSec + 30 * 24 * 60 * 60);
  assert.ok(verifiedAfter30Days);
  assert.equal(verifiedAfter30Days?.uid, 'srv_persist_1');
  assert.equal(verifiedAfter30Days?.fullName, 'Persistent Student');
  assert.equal(verifiedAfter30Days?.semester, 4);

  // Cookie header parsing handles multiple cookies & URL-encoded values
  const parsed = parseCookieHeader(`theme=dark; mcr_session=${encodeURIComponent(token)}; foo=bar`);
  assert.equal(parsed.mcr_session, token);
  assert.equal(parsed.theme, 'dark');
});
