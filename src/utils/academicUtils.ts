import type { AllowedFileType, Department, NoteRecord } from '../types.ts';

export const ALLOWED_FILE_TYPES: AllowedFileType[] = [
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
];

export const MAX_NOTE_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const INITIAL_DEPARTMENTS: Omit<Department, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'bsc-aiml',
    name: 'B.Sc. Artificial Intelligence & Machine Learning',
    shortCode: 'AI & ML',
    description:
      'Foundations of intelligent systems, Python programming, neural networks, statistics, data structures, and applied machine learning.',
    accentColor: 'violet',
    semesters: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'bsc-cs',
    name: 'B.Sc. Computer Science',
    shortCode: 'Comp Sci',
    description:
      'Core computer science curriculum covering algorithms, operating systems, DBMS, computer networks, and software engineering.',
    accentColor: 'cyan',
    semesters: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'information-technology',
    name: 'Information Technology',
    shortCode: 'Info Tech',
    description:
      'Web application development, database administration, cloud fundamentals, cybersecurity basics, and practical lab files.',
    accentColor: 'blue',
    semesters: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'commerce',
    name: 'Commerce',
    shortCode: 'Commerce',
    description:
      'Financial accounting, business economics, corporate law, taxation, auditing, and management studies resources.',
    accentColor: 'emerald',
    semesters: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'arts-humanities',
    name: 'Arts & Humanities',
    shortCode: 'Humanities',
    description:
      'Literature, history, political science, sociology, economics, and interdisciplinary semester-wise reading materials.',
    accentColor: 'pink',
    semesters: [1, 2, 3, 4, 5, 6],
  },
];

export function slugifyId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `item-${Date.now()}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestampDate(ts: unknown): string {
  if (!ts) return 'Just now';
  try {
    let date: Date;
    if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    } else if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
      date = new Date((ts as { seconds: number }).seconds * 1000);
    } else if (typeof ts === 'string' || typeof ts === 'number') {
      date = new Date(ts);
    } else if (ts instanceof Date) {
      date = ts;
    } else {
      return 'Recently';
    }
    if (Number.isNaN(date.getTime())) return 'Recently';
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'Recently';
  }
}

export function timestampToMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function validateNoteUploadFile(
  fileName: string,
  fileSizeBytes: number
): { valid: boolean; fileType?: AllowedFileType; error?: string } {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please select a file before uploading.' };
  }
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx === -1) {
    return { valid: false, error: 'File must have a valid extension (e.g. .pdf, .docx, .pptx).' };
  }
  const ext = trimmed.slice(dotIdx + 1).toUpperCase();
  const normalized = (ext === 'JPEG' ? 'JPG' : ext) as AllowedFileType;
  if (!ALLOWED_FILE_TYPES.includes(normalized)) {
    return {
      valid: false,
      error: `Unsupported file type ".${ext.toLowerCase()}". Allowed: ${ALLOWED_FILE_TYPES.join(', ')}.`,
    };
  }
  if (fileSizeBytes <= 0) {
    return { valid: false, error: 'Selected file appears to be empty.' };
  }
  if (fileSizeBytes > MAX_NOTE_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File exceeds the 25 MB maximum upload limit.' };
  }
  return { valid: true, fileType: normalized };
}

export interface NotesFilterOptions {
  search: string;
  departmentId: string;
  semester: number | 'all';
  subject: string;
  sortBy: 'newest' | 'popular' | 'title';
}

export function filterAndSortNotes(notes: NoteRecord[], options: NotesFilterOptions): NoteRecord[] {
  const q = options.search.trim().toLowerCase();
  const subj = options.subject.trim().toLowerCase();

  const filtered = notes.filter((note) => {
    if (options.departmentId && options.departmentId !== 'all' && note.departmentId !== options.departmentId) {
      return false;
    }
    if (options.semester !== 'all' && note.semester !== options.semester) {
      return false;
    }
    if (subj && subj !== 'all' && note.subject.toLowerCase() !== subj) {
      return false;
    }
    if (q) {
      const hay = `${note.title} ${note.subject} ${note.departmentName} ${note.description} ${note.fileType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'popular') {
      return b.downloadCount - a.downloadCount || timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt);
    }
    if (options.sortBy === 'title') {
      return a.title.localeCompare(b.title);
    }
    return timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt);
  });
}

export function parseSemestersInput(raw: string): number[] {
  const nums = raw
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [1, 2, 3, 4, 5, 6];
}

export function validateEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidHttpOrMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/api/media/teachers/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isMobileViewportOrAgent(width: number, userAgent: string): boolean {
  if (width > 0 && width <= 768) return true;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
}

export function normalizeLinkedInProfile(
  raw: string
): { url: string; handle: string } | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;

  // Reject any dangerous schemes
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;

  let candidateHandle = trimmed;
  if (/^https?:\/\//i.test(trimmed) || /^(www\.)?linkedin\.com\//i.test(trimmed)) {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(withProtocol);
      const host = parsed.hostname.toLowerCase();
      if (host !== 'linkedin.com' && host !== 'www.linkedin.com' && !host.endsWith('.linkedin.com')) {
        return null;
      }
      const match = parsed.pathname.match(/^\/in\/([a-zA-Z0-9._%\-]{2,100})\/?$/);
      if (!match) return null;
      candidateHandle = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
  } else {
    candidateHandle = trimmed.replace(/^@/, '').replace(/^\/?in\//i, '').replace(/\/+$/, '');
  }

  if (!/^[a-zA-Z0-9._\-]{2,100}$/.test(candidateHandle)) {
    return null;
  }

  return {
    handle: candidateHandle,
    url: `https://www.linkedin.com/in/${encodeURIComponent(candidateHandle)}`,
  };
}
