import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AuthRateLimiter,
  hashPassword,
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
