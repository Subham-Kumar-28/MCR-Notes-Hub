import type { AuroraSettings } from './utils/auroraConfig';

export type AccentColor = 'violet' | 'cyan' | 'blue' | 'emerald' | 'amber' | 'pink';

export type AllowedFileType =
  | 'PDF'
  | 'DOC'
  | 'DOCX'
  | 'PPT'
  | 'PPTX'
  | 'XLS'
  | 'XLSX'
  | 'TXT'
  | 'JPG'
  | 'PNG'
  | 'ZIP';

export type PageRoute =
  | 'home'
  | 'explore'
  | 'departments'
  | 'teachers'
  | 'about-website'
  | 'about-college'
  | 'contact'
  | 'student-dashboard'
  | 'admin-dashboard';

export interface UserProfile {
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Department {
  id: string;
  name: string;
  shortCode: string;
  description: string;
  accentColor: AccentColor;
  semesters: number[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectRecord {
  id: string;
  departmentId: string;
  semester: number;
  name: string;
  code: string;
  createdAt?: unknown;
}

export interface NoteRecord {
  id: string;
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
  downloadCount: number;
  uploadedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherProfile {
  id: string;
  fullName: string;
  department: string;
  designation: string;
  bio: string;
  photoUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeedbackMessage {
  id: string;
  studentName: string;
  email: string;
  subject: string;
  message: string;
  userUid: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface DownloadLog {
  id: string;
  noteId: string;
  noteTitle: string;
  departmentId: string;
  userUid: string;
  downloadedAt?: unknown;
}

export interface PublicStats {
  totalStudents: number;
  totalDownloads: number;
  updatedAt?: unknown;
}

export interface PublicServerConfig {
  adminContactEmail: string | null;
  adminLinkedInUrl: string | null;
  adminLinkedInHandle: string | null;
  auroraSettings: AuroraSettings;
  maxNoteFileSizeMb: number;
  allowedFileTypes: AllowedFileType[];
}
