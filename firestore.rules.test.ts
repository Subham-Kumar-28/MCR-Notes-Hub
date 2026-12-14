import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));

test('rules start with rules_version 2 and default-deny catch-all', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const collections = Object.keys(blueprint.firestore);
  for (const colPath of collections) {
    const expectedMatch = `match ${colPath}`;
    assert.ok(rulesContent.includes(expectedMatch), `Missing match block for ${colPath}`);
  }
});

test('admin access strictly requires email_verified == true (Email Spoofing Guard)', () => {
  assert.match(rulesContent, /function isVerifiedEmail\(\)[\s\S]*request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /function isAdmin\(\)[\s\S]*isVerifiedEmail\(\)/);
});

test('PII collections restrict reads to owner or admin only', () => {
  const usersBlock = rulesContent.match(/match \/users\/\{userId\}[\s\S]*?match \/admins\/\{adminId\}/)?.[0] ?? '';
  assert.match(usersBlock, /allow get: if isSignedIn\(\) && isValidId\(userId\) && \(request\.auth\.uid == userId \|\| isAdmin\(\)\);/);
  assert.match(usersBlock, /allow list: if isAdmin\(\);/);

  const feedbackBlock = rulesContent.match(/match \/feedback\/\{feedbackId\}[\s\S]*?match \/downloads\/\{downloadId\}/)?.[0] ?? '';
  assert.match(feedbackBlock, /allow get: if isAdmin\(\) && isValidId\(feedbackId\);/);
  assert.match(feedbackBlock, /allow list: if isAdmin\(\);/);
});

test('Dirty Dozen protections: no self-assigned admin role, shadow field guards, temporal integrity, and relational checks', () => {
  assert.match(rulesContent, /incoming\(\)\.role == 'student' && incoming\(\)\.status == 'active'/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /exists\(\/databases\/\$\(database\)\/documents\/departments\/\$\(incoming\(\)\.departmentId\)\)/);
  assert.match(rulesContent, /exists\(\/databases\/\$\(database\)\/documents\/notes\/\$\(incoming\(\)\.noteId\)\)/);
  assert.match(rulesContent, /incoming\(\)\.downloadCount == existing\(\)\.downloadCount \+ 1/);
  assert.match(rulesContent, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)/);
});

test('siteConfig collection enforces public get on public doc and strict admin-only writes', () => {
  const siteConfigBlock = rulesContent.match(/match \/siteConfig\/\{configId\}[\s\S]*?\}\s*\}\s*$/)?.[0] ?? '';
  assert.match(siteConfigBlock, /allow get: if configId == 'public';/);
  assert.match(siteConfigBlock, /allow list: if false;/);
  assert.match(siteConfigBlock, /allow create: if configId == 'public' &&\s*isAdmin\(\)/);
  assert.match(siteConfigBlock, /allow update: if configId == 'public' &&\s*isAdmin\(\)/);
  assert.match(siteConfigBlock, /allow delete: if false;/);
});
