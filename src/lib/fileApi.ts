import { auth } from './firebase';
import { DEFAULT_AURORA_SETTINGS, type AuroraSettings } from '../utils/auroraConfig';
import type {
  AccentColor,
  AllowedFileType,
  Department,
  DownloadLog,
  FeedbackMessage,
  NoteRecord,
  PublicServerConfig,
  SubjectRecord,
  TeacherProfile,
  UserProfile,
} from '../types';

const SERVER_SESSION_STORAGE_KEY = 'mcr_server_session_v1';

function readPersistedServerToken(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SERVER_SESSION_STORAGE_KEY);
    return raw && raw.startsWith('mcr1.') ? raw : null;
  } catch {
    return null;
  }
}

function writePersistedServerToken(token: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (token) {
      window.localStorage.setItem(SERVER_SESSION_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restrictions (e.g. private browsing / blocked third-party storage)
  }
}

// Persistent server session token (backed by localStorage + HttpOnly cookie on the server)
let inMemoryServerToken: string | null = readPersistedServerToken();

export function setServerAuthToken(token: string | null): void {
  inMemoryServerToken = token;
  writePersistedServerToken(token);
}

export function getServerAuthToken(): string | null {
  if (!inMemoryServerToken) {
    inMemoryServerToken = readPersistedServerToken();
  }
  return inMemoryServerToken;
}

async function getAuthHeaders(optional = false): Promise<Record<string, string>> {
  const activeServerToken = getServerAuthToken();
  if (activeServerToken) {
    return { Authorization: `Bearer ${activeServerToken}` };
  }
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }
  if (optional) {
    return {};
  }
  throw new Error('Please log in to perform this action.');
}

export async function fetchPublicServerConfig(): Promise<PublicServerConfig> {
  try {
    const res = await fetch('/api/config/public', { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load config');
    return (await res.json()) as PublicServerConfig;
  } catch {
    return {
      adminContactEmail: null,
      adminLinkedInUrl: null,
      adminLinkedInHandle: null,
      auroraSettings: { ...DEFAULT_AURORA_SETTINGS },
      maxNoteFileSizeMb: 25,
      allowedFileTypes: ['PDF', 'DOC', 'DOCX', 'PPT', 'PPTX', 'XLS', 'XLSX', 'TXT', 'JPG', 'PNG', 'ZIP'],
    };
  }
}

export async function fetchServerCatalog(): Promise<{
  departments: Department[];
  subjects: SubjectRecord[];
  notes: NoteRecord[];
  teachers: TeacherProfile[];
}> {
  try {
    const res = await fetch('/api/catalog', { credentials: 'include' });
    if (!res.ok) return { departments: [], subjects: [], notes: [], teachers: [] };
    return await res.json();
  } catch {
    return { departments: [], subjects: [], notes: [], teachers: [] };
  }
}

export async function fetchServerPublicStats(): Promise<{
  serverStudentCount: number;
  serverDownloadCount: number;
}> {
  try {
    const res = await fetch('/api/stats/public-extra', { credentials: 'include' });
    if (!res.ok) return { serverStudentCount: 0, serverDownloadCount: 0 };
    return await res.json();
  } catch {
    return { serverStudentCount: 0, serverDownloadCount: 0 };
  }
}

export async function fetchAdminSetupStatus(): Promise<{
  adminPasswordConfigured: boolean;
  needsFirstRunClaim: boolean;
}> {
  try {
    const res = await fetch('/api/auth/admin-status', { credentials: 'include' });
    if (!res.ok) return { adminPasswordConfigured: true, needsFirstRunClaim: false };
    return await res.json();
  } catch {
    return { adminPasswordConfigured: true, needsFirstRunClaim: false };
  }
}

export async function claimServerAdminPassword(
  email: string,
  password: string
): Promise<{ token: string; isAdmin: true; profile: UserProfile }> {
  const res = await fetch('/api/auth/admin-claim', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not set up administrator password.');
  }
  return data as { token: string; isAdmin: true; profile: UserProfile };
}

export async function serverRegisterStudent(payload: {
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  semester: number;
  password: string;
}): Promise<{ token: string; isAdmin: boolean; profile: UserProfile }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not create student account.');
  }
  return data as { token: string; isAdmin: boolean; profile: UserProfile };
}

export async function serverLoginAccount(
  email: string,
  password: string
): Promise<{ token: string; isAdmin: boolean; profile: UserProfile }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Incorrect email or password.') as Error & { code?: string };
    if (typeof data.code === 'string') err.code = data.code;
    throw err;
  }
  return data as { token: string; isAdmin: boolean; profile: UserProfile };
}

export async function serverLogoutSession(): Promise<void> {
  setServerAuthToken(null);
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors during logout cleanup
  }
}

export async function serverUpdateStudentProfile(updates: {
  fullName: string;
  phone: string;
  departmentId: string;
  semester: number;
}): Promise<UserProfile> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update profile.');
  }
  if (typeof data.token === 'string' && data.token.startsWith('mcr1.')) {
    setServerAuthToken(data.token);
  }
  return data.profile as UserProfile;
}

export async function syncFirebaseStudentToServer(payload: {
  fullName?: string;
  phone?: string;
  departmentId?: string;
  semester?: number;
  authProvider?: string;
  photoUrl?: string;
}): Promise<UserProfile | null> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/auth/sync-student', {
      method: 'POST',
      credentials: 'include',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data.student as UserProfile) || null;
  } catch {
    return null;
  }
}

export async function serverFetchStudentDownloads(): Promise<DownloadLog[]> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/auth/downloads', { headers, credentials: 'include' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.downloads) ? (data.downloads as DownloadLog[]) : [];
  } catch {
    return [];
  }
}

export async function serverRecordNoteDownload(note: NoteRecord): Promise<void> {
  const headers = await getAuthHeaders(true);
  await fetch('/api/auth/downloads', {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      noteId: note.id,
      noteTitle: note.title,
      departmentId: note.departmentId,
    }),
  });
}

export async function serverSubmitPrivateFeedback(input: {
  studentName: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to submit feedback.');
  }
}

// ===== ADMIN SERVER API HELPERS =====

export async function adminFetchServerStudents(): Promise<UserProfile[]> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/admin/students', { headers, credentials: 'include' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.students) ? (data.students as UserProfile[]) : [];
  } catch {
    return [];
  }
}

export async function adminUpdateServerStudentStatus(
  uid: string,
  status: 'active' | 'suspended'
): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/students/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update student status.');
  }
}

export async function adminDeleteServerStudent(uid: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/students/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete student.');
  }
}

export async function adminServerInitDepartments(): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/departments/init', {
    method: 'POST',
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to initialize departments.');
  }
}

export async function adminServerUpsertDepartment(input: {
  id?: string;
  name: string;
  shortCode: string;
  description: string;
  accentColor: AccentColor;
  semesters: number[];
}): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/departments', {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save department.');
  }
}

export async function adminServerDeleteDepartment(id: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/departments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error('Failed to delete department.');
}

export async function adminServerCreateSubject(input: {
  departmentId: string;
  semester: number;
  name: string;
  code: string;
}): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/subjects', {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add subject.');
  }
}

export async function adminServerDeleteSubject(id: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/subjects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error('Failed to remove subject.');
}

export async function adminServerCreateNote(input: {
  title: string;
  description: string;
  departmentId: string;
  departmentName: string;
  semester: number;
  subject: string;
  fileType: AllowedFileType;
  fileSize: number;
  fileName: string;
  storedFileId: string;
}): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/notes', {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to publish study material.');
  }
}

export async function adminServerUpdateNote(
  id: string,
  updates: Partial<{
    title: string;
    description: string;
    departmentId: string;
    departmentName: string;
    semester: number;
    subject: string;
    fileType: AllowedFileType;
    fileSize: number;
    fileName: string;
    storedFileId: string;
  }>
): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update study material.');
  }
}

export async function adminServerDeleteNote(id: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error('Failed to delete study material.');
}

export async function adminServerUpsertTeacher(input: {
  id?: string;
  fullName: string;
  department: string;
  designation: string;
  bio: string;
  photoUrl: string;
}): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/teachers', {
    method: 'POST',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save teacher profile.');
  }
}

export async function adminServerDeleteTeacher(id: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/teachers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error('Failed to delete teacher profile.');
}

export async function adminFetchServerFeedback(): Promise<FeedbackMessage[]> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/admin/feedback', { headers, credentials: 'include' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.feedback) ? (data.feedback as FeedbackMessage[]) : [];
  } catch {
    return [];
  }
}

export async function adminServerMarkFeedbackRead(id: string, isRead: boolean): Promise<void> {
  const headers = await getAuthHeaders(true);
  await fetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ isRead }),
  });
}

export async function adminServerDeleteFeedback(id: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  await fetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
}

export async function verifyServerSession(): Promise<{
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
  profile?: UserProfile;
  token?: string;
} | null> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/auth/session', {
      headers,
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      authenticated?: boolean;
      uid?: string;
      email?: string | null;
      emailVerified?: boolean;
      isAdmin?: boolean;
      profile?: UserProfile;
      token?: string;
    };
    if (!data.authenticated || !data.uid) {
      return null;
    }
    if (data.token && data.token.startsWith('mcr1.')) {
      setServerAuthToken(data.token);
    }
    return {
      uid: data.uid,
      email: data.email ?? null,
      emailVerified: Boolean(data.emailVerified),
      isAdmin: Boolean(data.isAdmin),
      profile: data.profile,
      token: data.token,
    };
  } catch {
    return null;
  }
}

export async function uploadNoteFileToServer(file: File): Promise<{
  storedFileId: string;
  fileName: string;
  fileType: AllowedFileType;
  fileSize: number;
}> {
  const headers = await getAuthHeaders(true);
  const form = new FormData();
  form.append('file', file);

  const res = await fetch('/api/admin/upload-note', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload study material.');
  }
  return data;
}

export async function deleteNoteFileFromServer(storedFileId: string): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/files/notes/${encodeURIComponent(storedFileId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  if (!res.ok && res.status !== 404) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete stored file.');
  }
}

export async function uploadTeacherPhotoToServer(file: File): Promise<{ photoUrl: string }> {
  const headers = await getAuthHeaders(true);
  const form = new FormData();
  form.append('photo', file);

  const res = await fetch('/api/admin/upload-teacher-photo', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload teacher photograph.');
  }
  return data;
}

export async function fetchProtectedNoteBlob(
  storedFileId: string,
  fileName: string,
  mode: 'download' | 'preview'
): Promise<Blob> {
  const headers = await getAuthHeaders(true);
  const params = new URLSearchParams({ filename: fileName, mode });
  const res = await fetch(`/api/files/notes/${encodeURIComponent(storedFileId)}?${params.toString()}`, {
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Unable to access protected note file.');
  }
  return await res.blob();
}

export async function adminServerUpdateSiteProfile(adminLinkedIn: string): Promise<{
  adminLinkedInUrl: string | null;
  adminLinkedInHandle: string | null;
}> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/site-profile', {
    method: 'PUT',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminLinkedIn }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save LinkedIn profile.');
  }
  return {
    adminLinkedInUrl: data.adminLinkedInUrl || null,
    adminLinkedInHandle: data.adminLinkedInHandle || null,
  };
}

export async function adminServerUpdateAuroraSettings(
  settings: AuroraSettings
): Promise<AuroraSettings> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/aurora-settings', {
    method: 'PUT',
    credentials: 'include',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Only administrators can update Aurora Glow settings.');
  }
  return data.auroraSettings as AuroraSettings;
}
