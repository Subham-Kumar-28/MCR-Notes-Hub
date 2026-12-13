import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortNotes,
  formatFileSize,
  isMobileViewportOrAgent,
  isValidHttpOrMediaUrl,
  normalizeLinkedInProfile,
  parseSemestersInput,
  slugifyId,
  validateEmailAddress,
  validateNoteUploadFile,
} from './academicUtils';
import type { NoteRecord } from '../types';

const sampleNotes: NoteRecord[] = [
  {
    id: 'n1',
    title: 'Python Programming Unit 1',
    description: 'Intro to Python syntax and data types',
    departmentId: 'bsc-aiml',
    departmentName: 'B.Sc. Artificial Intelligence & Machine Learning',
    semester: 1,
    subject: 'Programming',
    fileType: 'PDF',
    fileSize: 1024 * 500,
    fileName: 'python-u1.pdf',
    storedFileId: 'file-1.pdf',
    downloadCount: 12,
    uploadedByUid: 'admin1',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-01T10:00:00Z',
  },
  {
    id: 'n2',
    title: 'Financial Accounting Ledger Notes',
    description: 'Trial balance and journal entries',
    departmentId: 'commerce',
    departmentName: 'Commerce',
    semester: 2,
    subject: 'Accounting',
    fileType: 'DOCX',
    fileSize: 1024 * 2048,
    fileName: 'accounting.docx',
    storedFileId: 'file-2.docx',
    downloadCount: 25,
    uploadedByUid: 'admin1',
    createdAt: '2026-11-15T10:00:00Z',
    updatedAt: '2026-11-15T10:00:00Z',
  },
];

test('validateNoteUploadFile accepts allowed formats and rejects disallowed or oversized files', () => {
  assert.deepEqual(validateNoteUploadFile('syllabus.pdf', 1024), { valid: true, fileType: 'PDF' });
  assert.deepEqual(validateNoteUploadFile('slides.pptx', 5000), { valid: true, fileType: 'PPTX' });
  assert.deepEqual(validateNoteUploadFile('diagram.jpeg', 4000), { valid: true, fileType: 'JPG' });
  assert.equal(validateNoteUploadFile('script.exe', 1024).valid, false);
  assert.equal(validateNoteUploadFile('huge.pdf', 30 * 1024 * 1024).valid, false);
  assert.equal(validateNoteUploadFile('empty.txt', 0).valid, false);
});

test('filterAndSortNotes filters by department, semester, subject, search and sorts correctly', () => {
  const newest = filterAndSortNotes(sampleNotes, {
    search: '',
    departmentId: 'all',
    semester: 'all',
    subject: 'all',
    sortBy: 'newest',
  });
  assert.equal(newest[0].id, 'n2');

  const aimlSem1 = filterAndSortNotes(sampleNotes, {
    search: 'python',
    departmentId: 'bsc-aiml',
    semester: 1,
    subject: 'Programming',
    sortBy: 'popular',
  });
  assert.equal(aimlSem1.length, 1);
  assert.equal(aimlSem1[0].id, 'n1');
});

test('formatFileSize and slugifyId format values cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
  assert.equal(slugifyId('B.Sc. AI & ML!'), 'b-sc-ai-ml');
});

test('parseSemestersInput parses bounded deduplicated semester numbers', () => {
  assert.deepEqual(parseSemestersInput('3, 1, 2, 2, 15, -1'), [1, 2, 3]);
  assert.deepEqual(parseSemestersInput('invalid'), [1, 2, 3, 4, 5, 6]);
});

test('URL, email, and mobile detection guards work accurately', () => {
  assert.equal(validateEmailAddress('student@example.com'), true);
  assert.equal(validateEmailAddress('not-an-email'), false);
  assert.equal(isValidHttpOrMediaUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpOrMediaUrl('https://marwaricollegeranchi.ac.in/photo.jpg'), true);
  assert.equal(isValidHttpOrMediaUrl('/api/media/teachers/t1.jpg'), true);
  assert.equal(isMobileViewportOrAgent(390, 'Mozilla/5.0'), true);
  assert.equal(isMobileViewportOrAgent(1440, 'Mozilla/5.0 (X11; Linux x86_64)'), false);
});

test('normalizeLinkedInProfile safely parses LinkedIn IDs and URLs while blocking unsafe schemes', () => {
  assert.deepEqual(normalizeLinkedInProfile('subham-kumar-123'), {
    handle: 'subham-kumar-123',
    url: 'https://www.linkedin.com/in/subham-kumar-123',
  });
  assert.deepEqual(normalizeLinkedInProfile('https://www.linkedin.com/in/subham-kumar/'), {
    handle: 'subham-kumar',
    url: 'https://www.linkedin.com/in/subham-kumar',
  });
  assert.deepEqual(normalizeLinkedInProfile('in/subham-kumar'), {
    handle: 'subham-kumar',
    url: 'https://www.linkedin.com/in/subham-kumar',
  });
  assert.equal(normalizeLinkedInProfile('javascript:alert(1)'), null);
  assert.equal(normalizeLinkedInProfile('https://evil.example.com/in/subham'), null);
  assert.equal(normalizeLinkedInProfile(''), null);
});
