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

// Server session token is held strictly in JS memory (never localStorage/sessionStorage)
let inMemoryServerToken: string | null = null;

export function setServerAuthToken(token: string | null): void {
  inMemoryServerToken = token;
}

export function getServerAuthToken(): string | null {
  return inMemoryServerToken;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  // Prefer in-memory server token if active (e.g. Admin Gmail+Pass or Server Student)
  if (inMemoryServerToken) {
    return { Authorization: `Bearer ${inMemoryServerToken}` };
  }
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }
  throw new Error('Please log in to perform this action.');
}

export async function fetchPublicServerConfig(): Promise<PublicServerConfig> {
  try {
    const res = await fetch('/api/config/public');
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
    const res = await fetch('/api/catalog');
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
    const res = await fetch('/api/stats/public-extra');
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
    const res = await fetch('/api/auth/admin-status');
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

export async function serverUpdateStudentProfile(updates: {
  fullName: string;
  phone: string;
  departmentId: string;
  semester: number;
}): Promise<UserProfile> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update profile.');
  }
  return data.profile as UserProfile;
}

export async function serverFetchStudentDownloads(): Promise<DownloadLog[]> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/auth/downloads', { headers });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.downloads) ? (data.downloads as DownloadLog[]) : [];
  } catch {
    return [];
  }
}

export async function serverRecordNoteDownload(note: NoteRecord): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch('/api/auth/downloads', {
    method: 'POST',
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
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/students', { headers });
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
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/students/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update student status.');
  }
}

export async function adminDeleteServerStudent(uid: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/students/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete student.');
  }
}

export async function adminServerInitDepartments(): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/departments/init', { method: 'POST', headers });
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/departments', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save department.');
  }
}

export async function adminServerDeleteDepartment(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/departments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/subjects', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to add subject.');
  }
}

export async function adminServerDeleteSubject(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/subjects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/notes', {
    method: 'POST',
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
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to update study material.');
  }
}

export async function adminServerDeleteNote(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/teachers', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save teacher profile.');
  }
}

export async function adminServerDeleteTeacher(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/teachers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error('Failed to delete teacher profile.');
}

export async function adminFetchServerFeedback(): Promise<FeedbackMessage[]> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/feedback', { headers });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.feedback) ? (data.feedback as FeedbackMessage[]) : [];
  } catch {
    return [];
  }
}

export async function adminServerMarkFeedbackRead(id: string, isRead: boolean): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ isRead }),
  });
}

export async function adminServerDeleteFeedback(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
}

export async function verifyServerSession(): Promise<{
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
} | null> {
  if (!auth.currentUser && !inMemoryServerToken) return null;
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/auth/me', { headers });
    if (!res.ok) return null;
    return await res.json();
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
  const headers = await getAuthHeaders();
  const form = new FormData();
  form.append('file', file);

  const res = await fetch('/api/admin/upload-note', {
    method: 'POST',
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
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/admin/files/notes/${encodeURIComponent(storedFileId)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok && res.status !== 404) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete stored file.');
  }
}

export async function uploadTeacherPhotoToServer(file: File): Promise<{ photoUrl: string }> {
  const headers = await getAuthHeaders();
  const form = new FormData();
  form.append('photo', file);

  const res = await fetch('/api/admin/upload-teacher-photo', {
    method: 'POST',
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
  const headers = await getAuthHeaders();
  const params = new URLSearchParams({ filename: fileName, mode });
  const res = await fetch(`/api/files/notes/${encodeURIComponent(storedFileId)}?${params.toString()}`, {
    headers,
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/site-profile', {
    method: 'PUT',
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/aurora-settings', {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Only administrators can update Aurora Glow settings.');
  }
  return data.auroraSettings as AuroraSettings;
}
