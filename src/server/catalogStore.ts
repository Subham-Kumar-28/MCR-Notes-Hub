import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { INITIAL_DEPARTMENTS, normalizeLinkedInProfile, slugifyId } from '../utils/academicUtils.ts';
import {
  DEFAULT_AURORA_SETTINGS,
  normalizeAuroraSettings,
  type AuroraSettings,
} from '../utils/auroraConfig.ts';
import type {
  AccentColor,
  AllowedFileType,
  Department,
  FeedbackMessage,
  NoteRecord,
  SubjectRecord,
  TeacherProfile,
} from '../types.ts';

interface SiteProfileData {
  adminLinkedInUrl: string | null;
  adminLinkedInHandle: string | null;
}

interface CatalogStoreData {
  departments: Department[];
  subjects: SubjectRecord[];
  notes: NoteRecord[];
  teachers: TeacherProfile[];
  feedback: FeedbackMessage[];
  siteProfile?: SiteProfileData;
  auroraSettings?: AuroraSettings;
}

const VALID_ACCENTS = new Set<AccentColor>(['violet', 'cyan', 'blue', 'emerald', 'amber', 'pink']);
const VALID_FILE_TYPES = new Set<AllowedFileType>([
  'PDF',
  'DOC',
  'DOCX',
  'PPT',
  'PPTX',
  'XLS',
  'XLSX',
  'TXT',
  'JPG',
  'PNG',
  'ZIP',
]);
const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;
const SAFE_FILE_ID_REGEX = /^[a-zA-Z0-9_.\-]{4,128}$/;

export class CatalogStore {
  private readonly filePath: string;
  private data: CatalogStoreData;

  constructor(storeFilePath: string) {
    this.filePath = storeFilePath;
    fs.mkdirSync(path.dirname(storeFilePath), { recursive: true });
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): CatalogStoreData {
    if (!fs.existsSync(this.filePath)) {
      return {
        departments: [],
        subjects: [],
        notes: [],
        teachers: [],
        feedback: [],
        siteProfile: { adminLinkedInUrl: null, adminLinkedInHandle: null },
        auroraSettings: { ...DEFAULT_AURORA_SETTINGS },
      };
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<CatalogStoreData>;
      return {
        departments: Array.isArray(parsed.departments) ? parsed.departments : [],
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
        feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
        siteProfile: {
          adminLinkedInUrl:
            typeof parsed.siteProfile?.adminLinkedInUrl === 'string'
              ? parsed.siteProfile.adminLinkedInUrl
              : null,
          adminLinkedInHandle:
            typeof parsed.siteProfile?.adminLinkedInHandle === 'string'
              ? parsed.siteProfile.adminLinkedInHandle
              : null,
        },
        auroraSettings: normalizeAuroraSettings(parsed.auroraSettings),
      };
    } catch {
      return {
        departments: [],
        subjects: [],
        notes: [],
        teachers: [],
        feedback: [],
        siteProfile: { adminLinkedInUrl: null, adminLinkedInHandle: null },
        auroraSettings: { ...DEFAULT_AURORA_SETTINGS },
      };
    }
  }

  private persist(): void {
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  getPublicCatalog(): {
    departments: Department[];
    subjects: SubjectRecord[];
    notes: NoteRecord[];
    teachers: TeacherProfile[];
  } {
    return {
      departments: [...this.data.departments].sort((a, b) => a.name.localeCompare(b.name)),
      subjects: [...this.data.subjects].sort((a, b) => a.name.localeCompare(b.name)),
      notes: [...this.data.notes],
      teachers: [...this.data.teachers].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    };
  }

  initDefaultDepartments(): Department[] {
    const now = new Date().toISOString();
    for (const d of INITIAL_DEPARTMENTS) {
      if (!this.data.departments.some((existing) => existing.id === d.id)) {
        this.data.departments.push({
          ...d,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    this.persist();
    return this.getPublicCatalog().departments;
  }

  upsertDepartment(input: {
    id?: string;
    name: string;
    shortCode: string;
    description: string;
    accentColor: string;
    semesters: number[];
  }): { ok: true; department: Department } | { ok: false; error: string } {
    const name = String(input.name || '').trim().slice(0, 140);
    const shortCode = String(input.shortCode || '').trim().slice(0, 24);
    const description = String(input.description || '').trim().slice(0, 600);
    const accent = VALID_ACCENTS.has(input.accentColor as AccentColor)
      ? (input.accentColor as AccentColor)
      : 'violet';
    const semesters = Array.isArray(input.semesters)
      ? Array.from(new Set(input.semesters.filter((n) => Number.isInteger(n) && n >= 1 && n <= 12))).sort((a, b) => a - b)
      : [1, 2, 3, 4, 5, 6];

    if (name.length < 2 || shortCode.length < 2) {
      return { ok: false, error: 'Department name and short code must be at least 2 characters.' };
    }
    if (semesters.length === 0) {
      return { ok: false, error: 'Provide at least one valid semester number (1–12).' };
    }

    const id = input.id && SAFE_ID_REGEX.test(input.id) ? input.id : slugifyId(name);
    const now = new Date().toISOString();
    const idx = this.data.departments.findIndex((d) => d.id === id);

    if (idx >= 0) {
      const updated: Department = {
        ...this.data.departments[idx],
        name,
        shortCode,
        description,
        accentColor: accent,
        semesters,
        updatedAt: now,
      };
      this.data.departments[idx] = updated;
      this.persist();
      return { ok: true, department: updated };
    }

    const created: Department = {
      id,
      name,
      shortCode,
      description,
      accentColor: accent,
      semesters,
      createdAt: now,
      updatedAt: now,
    };
    this.data.departments.push(created);
    this.persist();
    return { ok: true, department: created };
  }

  deleteDepartment(id: string): boolean {
    const before = this.data.departments.length;
    this.data.departments = this.data.departments.filter((d) => d.id !== id);
    if (this.data.departments.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  createSubject(input: {
    departmentId: string;
    semester: number;
    name: string;
    code?: string;
  }): { ok: true; subject: SubjectRecord } | { ok: false; error: string } {
    const departmentId = String(input.departmentId || '').trim();
    const semester = Number(input.semester);
    const name = String(input.name || '').trim().slice(0, 140);
    const code = String(input.code || '').trim().slice(0, 32);

    if (!SAFE_ID_REGEX.test(departmentId)) {
      return { ok: false, error: 'Valid department is required.' };
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 12) {
      return { ok: false, error: 'Semester must be between 1 and 12.' };
    }
    if (name.length < 2) {
      return { ok: false, error: 'Subject name must be at least 2 characters.' };
    }

    const subject: SubjectRecord = {
      id: `subj_${crypto.randomBytes(8).toString('hex')}`,
      departmentId,
      semester,
      name,
      code,
      createdAt: new Date().toISOString(),
    };
    this.data.subjects.push(subject);
    this.persist();
    return { ok: true, subject };
  }

  deleteSubject(id: string): boolean {
    const before = this.data.subjects.length;
    this.data.subjects = this.data.subjects.filter((s) => s.id !== id);
    if (this.data.subjects.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  createNote(
    input: {
      title: string;
      description: string;
      departmentId: string;
      departmentName: string;
      semester: number;
      subject: string;
      fileType: string;
      fileSize: number;
      fileName: string;
      storedFileId: string;
    },
    uploadedByUid: string
  ): { ok: true; note: NoteRecord } | { ok: false; error: string } {
    const title = String(input.title || '').trim().slice(0, 180);
    const description = String(input.description || '').trim().slice(0, 1200);
    const departmentId = String(input.departmentId || '').trim();
    const departmentName = String(input.departmentName || '').trim().slice(0, 140);
    const semester = Number(input.semester);
    const subject = String(input.subject || '').trim().slice(0, 140);
    const fileType = String(input.fileType || '').toUpperCase() as AllowedFileType;
    const fileSize = Math.max(0, Math.round(Number(input.fileSize) || 0));
    const fileName = String(input.fileName || '').trim().slice(0, 255);
    const storedFileId = String(input.storedFileId || '').trim();

    if (title.length < 2 || subject.length < 2 || departmentName.length < 2) {
      return { ok: false, error: 'Title, department, and subject are required.' };
    }
    if (!SAFE_ID_REGEX.test(departmentId)) {
      return { ok: false, error: 'Invalid department ID.' };
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 12) {
      return { ok: false, error: 'Semester must be between 1 and 12.' };
    }
    if (!VALID_FILE_TYPES.has(fileType) || !SAFE_FILE_ID_REGEX.test(storedFileId) || fileName.length < 1) {
      return { ok: false, error: 'Valid uploaded study file metadata is required.' };
    }

    const now = new Date().toISOString();
    const note: NoteRecord = {
      id: `note_${crypto.randomBytes(8).toString('hex')}`,
      title,
      description,
      departmentId,
      departmentName,
      semester,
      subject,
      fileType,
      fileSize,
      fileName,
      storedFileId,
      downloadCount: 0,
      uploadedByUid,
      createdAt: now,
      updatedAt: now,
    };
    this.data.notes.unshift(note);
    this.persist();
    return { ok: true, note };
  }

  updateNote(
    id: string,
    updates: Partial<{
      title: string;
      description: string;
      departmentId: string;
      departmentName: string;
      semester: number;
      subject: string;
      fileType: string;
      fileSize: number;
      fileName: string;
      storedFileId: string;
    }>
  ): { ok: true; note: NoteRecord } | { ok: false; error: string } {
    const idx = this.data.notes.findIndex((n) => n.id === id);
    if (idx === -1) return { ok: false, error: 'Note record not found.' };

    const cur = this.data.notes[idx];
    const nextFileType =
      updates.fileType && VALID_FILE_TYPES.has(updates.fileType.toUpperCase() as AllowedFileType)
        ? (updates.fileType.toUpperCase() as AllowedFileType)
        : cur.fileType;
    const nextSem =
      updates.semester !== undefined && Number.isInteger(Number(updates.semester)) && Number(updates.semester) >= 1 && Number(updates.semester) <= 12
        ? Number(updates.semester)
        : cur.semester;

    const updated: NoteRecord = {
      ...cur,
      title: updates.title ? String(updates.title).trim().slice(0, 180) : cur.title,
      description: updates.description !== undefined ? String(updates.description).trim().slice(0, 1200) : cur.description,
      departmentId: updates.departmentId && SAFE_ID_REGEX.test(updates.departmentId) ? updates.departmentId : cur.departmentId,
      departmentName: updates.departmentName ? String(updates.departmentName).trim().slice(0, 140) : cur.departmentName,
      semester: nextSem,
      subject: updates.subject ? String(updates.subject).trim().slice(0, 140) : cur.subject,
      fileType: nextFileType,
      fileSize: updates.fileSize !== undefined ? Math.max(0, Math.round(Number(updates.fileSize) || 0)) : cur.fileSize,
      fileName: updates.fileName ? String(updates.fileName).trim().slice(0, 255) : cur.fileName,
      storedFileId:
        updates.storedFileId && SAFE_FILE_ID_REGEX.test(updates.storedFileId)
          ? updates.storedFileId
          : cur.storedFileId,
      updatedAt: new Date().toISOString(),
    };
    this.data.notes[idx] = updated;
    this.persist();
    return { ok: true, note: updated };
  }

  incrementNoteDownload(noteId: string): void {
    const idx = this.data.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) return;
    this.data.notes[idx] = {
      ...this.data.notes[idx],
      downloadCount: (this.data.notes[idx].downloadCount || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
  }

  deleteNote(id: string): boolean {
    const before = this.data.notes.length;
    this.data.notes = this.data.notes.filter((n) => n.id !== id);
    if (this.data.notes.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  upsertTeacher(input: {
    id?: string;
    fullName: string;
    department: string;
    designation: string;
    bio?: string;
    photoUrl?: string;
  }): { ok: true; teacher: TeacherProfile } | { ok: false; error: string } {
    const fullName = String(input.fullName || '').trim().slice(0, 140);
    const department = String(input.department || '').trim().slice(0, 140);
    const designation = String(input.designation || '').trim().slice(0, 140);
    const bio = String(input.bio || '').trim().slice(0, 1000);
    const photoUrl = String(input.photoUrl || '').trim().slice(0, 500);

    if (fullName.length < 2 || department.length < 2 || designation.length < 2) {
      return { ok: false, error: 'Teacher name, department, and designation are required.' };
    }

    const now = new Date().toISOString();
    const id = input.id && SAFE_ID_REGEX.test(input.id) ? input.id : `tchr_${crypto.randomBytes(8).toString('hex')}`;
    const idx = this.data.teachers.findIndex((t) => t.id === id);

    if (idx >= 0) {
      const updated: TeacherProfile = {
        ...this.data.teachers[idx],
        fullName,
        department,
        designation,
        bio,
        photoUrl,
        updatedAt: now,
      };
      this.data.teachers[idx] = updated;
      this.persist();
      return { ok: true, teacher: updated };
    }

    const created: TeacherProfile = {
      id,
      fullName,
      department,
      designation,
      bio,
      photoUrl,
      createdAt: now,
      updatedAt: now,
    };
    this.data.teachers.push(created);
    this.persist();
    return { ok: true, teacher: created };
  }

  deleteTeacher(id: string): boolean {
    const before = this.data.teachers.length;
    this.data.teachers = this.data.teachers.filter((t) => t.id !== id);
    if (this.data.teachers.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  submitFeedback(input: {
    studentName: string;
    email: string;
    subject: string;
    message: string;
    userUid?: string;
  }): { ok: true; feedback: FeedbackMessage } | { ok: false; error: string } {
    const studentName = String(input.studentName || '').trim().slice(0, 120);
    const email = String(input.email || '').trim().slice(0, 200);
    const subject = String(input.subject || '').trim().slice(0, 180);
    const message = String(input.message || '').trim().slice(0, 2500);
    const userUid = String(input.userUid || 'guest').trim().slice(0, 128) || 'guest';

    if (studentName.length < 2 || email.length < 3 || subject.length < 2 || message.length < 5) {
      return { ok: false, error: 'Please complete all required fields.' };
    }

    const record: FeedbackMessage = {
      id: `fb_${crypto.randomBytes(8).toString('hex')}`,
      studentName,
      email,
      subject,
      message,
      userUid,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    this.data.feedback.unshift(record);
    this.persist();
    return { ok: true, feedback: record };
  }

  listFeedback(): FeedbackMessage[] {
    return [...this.data.feedback];
  }

  markFeedbackRead(id: string, isRead: boolean): boolean {
    const idx = this.data.feedback.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    this.data.feedback[idx] = { ...this.data.feedback[idx], isRead };
    this.persist();
    return true;
  }

  deleteFeedback(id: string): boolean {
    const before = this.data.feedback.length;
    this.data.feedback = this.data.feedback.filter((f) => f.id !== id);
    if (this.data.feedback.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  getSiteProfile(): SiteProfileData {
    return {
      adminLinkedInUrl: this.data.siteProfile?.adminLinkedInUrl || null,
      adminLinkedInHandle: this.data.siteProfile?.adminLinkedInHandle || null,
    };
  }

  updateSiteProfile(rawLinkedIn: string):
    | { ok: true; siteProfile: SiteProfileData }
    | { ok: false; error: string } {
    const trimmed = String(rawLinkedIn || '').trim();
    if (!trimmed) {
      this.data.siteProfile = { adminLinkedInUrl: null, adminLinkedInHandle: null };
      this.persist();
      return { ok: true, siteProfile: this.getSiteProfile() };
    }

    const normalized = normalizeLinkedInProfile(trimmed);
    if (!normalized) {
      return {
        ok: false,
        error: 'Enter a valid LinkedIn ID (e.g. your-name) or full https://www.linkedin.com/in/your-name URL.',
      };
    }

    this.data.siteProfile = {
      adminLinkedInUrl: normalized.url,
      adminLinkedInHandle: normalized.handle,
    };
    this.persist();
    return { ok: true, siteProfile: this.getSiteProfile() };
  }

  getAuroraSettings(): AuroraSettings {
    return normalizeAuroraSettings(this.data.auroraSettings);
  }

  updateAuroraSettings(raw: unknown): AuroraSettings {
    const normalized = normalizeAuroraSettings(raw);
    this.data.auroraSettings = normalized;
    this.persist();
    return normalized;
  }
}
