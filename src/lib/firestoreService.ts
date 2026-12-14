import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AccentColor,
  AllowedFileType,
  Department,
  DownloadLog,
  FeedbackMessage,
  NoteRecord,
  PublicStats,
  SubjectRecord,
  TeacherProfile,
  UserProfile,
} from '../types';
import { INITIAL_DEPARTMENTS, slugifyId } from '../utils/academicUtils';
import { normalizeAuroraSettings, type AuroraSettings } from '../utils/auroraConfig';

export interface FirestoreSiteConfig {
  adminLinkedInUrl: string;
  adminLinkedInHandle: string;
  auroraSettings: AuroraSettings;
}

function generateRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function subscribeDepartments(
  onData: (items: Department[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'departments';
  const q = query(collection(db, path), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Department);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller fallback
      }
    }
  );
}

export function subscribeSubjects(
  onData: (items: SubjectRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'subjects';
  const q = query(collection(db, path), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as SubjectRecord));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    }
  );
}

export function subscribeNotes(
  onData: (items: NoteRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'notes';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NoteRecord));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    }
  );
}

export function subscribeTeachers(
  onData: (items: TeacherProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'teachers';
  const q = query(collection(db, path), orderBy('fullName', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as TeacherProfile));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    }
  );
}

export function subscribePublicStats(
  onData: (stats: PublicStats) => void
): Unsubscribe {
  const path = 'stats/public';
  return onSnapshot(
    doc(db, 'stats', 'public'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as PublicStats);
      } else {
        onData({ totalStudents: 0, totalDownloads: 0 });
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        onData({ totalStudents: 0, totalDownloads: 0 });
      }
    }
  );
}

export function subscribeSiteConfig(
  onData: (cfg: FirestoreSiteConfig | null) => void
): Unsubscribe {
  const path = 'siteConfig/public';
  return onSnapshot(
    doc(db, 'siteConfig', 'public'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Partial<FirestoreSiteConfig>;
      onData({
        adminLinkedInUrl: typeof data.adminLinkedInUrl === 'string' ? data.adminLinkedInUrl : '',
        adminLinkedInHandle: typeof data.adminLinkedInHandle === 'string' ? data.adminLinkedInHandle : '',
        auroraSettings: normalizeAuroraSettings(data.auroraSettings),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        onData(null);
      }
    }
  );
}

export async function adminSaveSiteConfig(input: {
  adminLinkedInUrl: string | null;
  adminLinkedInHandle: string | null;
  auroraSettings: AuroraSettings;
}): Promise<void> {
  const path = 'siteConfig/public';
  const normalizedAurora = normalizeAuroraSettings(input.auroraSettings);
  try {
    await setDoc(doc(db, 'siteConfig', 'public'), {
      adminLinkedInUrl: (input.adminLinkedInUrl || '').trim().slice(0, 200),
      adminLinkedInHandle: (input.adminLinkedInHandle || '').trim().slice(0, 100),
      auroraSettings: {
        enabled: normalizedAurora.enabled,
        preset: normalizedAurora.preset,
        darkIntensity: Math.trunc(normalizedAurora.darkIntensity),
        lightIntensity: Math.trunc(normalizedAurora.lightIntensity),
        motionSpeed: normalizedAurora.motionSpeed,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrSyncStudentProfile(input: {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  semester: number;
  authProvider: string;
  isAdminAccount?: boolean;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', input.uid);
  const statsRef = doc(db, 'stats', 'public');
  const existing = await getDoc(userRef);

  if (existing.exists()) {
    return existing.data() as UserProfile;
  }

  const profilePayload = {
    uid: input.uid,
    fullName: input.fullName.trim().slice(0, 120) || 'MCR Student',
    email: input.email.trim().slice(0, 200),
    phone: input.phone.trim().slice(0, 25),
    departmentId: input.departmentId.trim().slice(0, 128),
    semester: Math.min(12, Math.max(1, Math.trunc(input.semester || 1))),
    role: input.isAdminAccount ? ('admin' as const) : ('student' as const),
    status: 'active' as const,
    authProvider: input.authProvider.slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (tx) => {
      const statsSnap = await tx.get(statsRef);
      tx.set(userRef, profilePayload);
      if (statsSnap.exists()) {
        const current = statsSnap.data() as PublicStats;
        tx.update(statsRef, {
          totalStudents: (current.totalStudents || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(statsRef, {
          totalStudents: 1,
          totalDownloads: 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
    const created = await getDoc(userRef);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${input.uid}`);
  }
}

export async function updateOwnStudentProfile(
  uid: string,
  updates: {
    fullName: string;
    phone: string;
    departmentId: string;
    semester: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim().slice(0, 120),
      phone: updates.phone.trim().slice(0, 25),
      departmentId: updates.departmentId.trim().slice(0, 128),
      semester: Math.min(12, Math.max(1, Math.trunc(updates.semester || 1))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateStudentStatus(
  uid: string,
  status: 'active' | 'suspended'
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteStudent(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitPrivateFeedback(input: {
  studentName: string;
  email: string;
  subject: string;
  message: string;
}): Promise<string> {
  const id = generateRecordId('fb');
  const path = `feedback/${id}`;
  const uid = auth.currentUser?.uid || 'guest';
  try {
    await setDoc(doc(db, 'feedback', id), {
      id,
      studentName: input.studentName.trim().slice(0, 120),
      email: input.email.trim().slice(0, 200),
      subject: input.subject.trim().slice(0, 180),
      message: input.message.trim().slice(0, 2500),
      userUid: uid,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordNoteDownload(note: NoteRecord): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');
  const dlId = generateRecordId('dl');
  const noteRef = doc(db, 'notes', note.id);
  const dlRef = doc(db, 'downloads', dlId);
  const statsRef = doc(db, 'stats', 'public');

  try {
    await runTransaction(db, async (tx) => {
      const [noteSnap, statsSnap] = await Promise.all([tx.get(noteRef), tx.get(statsRef)]);
      if (!noteSnap.exists()) throw new Error('Note not found');
      const currentNote = noteSnap.data() as NoteRecord;
      tx.update(noteRef, {
        downloadCount: (currentNote.downloadCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      tx.set(dlRef, {
        id: dlId,
        noteId: note.id,
        noteTitle: note.title.slice(0, 180),
        departmentId: note.departmentId,
        userUid: uid,
        downloadedAt: serverTimestamp(),
      });
      if (statsSnap.exists()) {
        const currentStats = statsSnap.data() as PublicStats;
        tx.update(statsRef, {
          totalDownloads: (currentStats.totalDownloads || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notes/${note.id}`);
  }
}

// Admin-only operations
export async function adminInitializeDefaultDepartments(): Promise<void> {
  const path = 'departments';
  try {
    const existingSnap = await getDocs(collection(db, path));
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const dept of INITIAL_DEPARTMENTS) {
      batch.set(doc(db, path, dept.id), {
        ...dept,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveDepartment(input: {
  id?: string;
  name: string;
  shortCode: string;
  description: string;
  accentColor: AccentColor;
  semesters: number[];
}): Promise<string> {
  const isEdit = Boolean(input.id);
  const id = input.id || slugifyId(input.name);
  const path = `departments/${id}`;
  try {
    if (isEdit) {
      await updateDoc(doc(db, 'departments', id), {
        name: input.name.trim().slice(0, 140),
        shortCode: input.shortCode.trim().slice(0, 24),
        description: input.description.trim().slice(0, 600),
        accentColor: input.accentColor,
        semesters: input.semesters,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'departments', id), {
        id,
        name: input.name.trim().slice(0, 140),
        shortCode: input.shortCode.trim().slice(0, 24),
        description: input.description.trim().slice(0, 600),
        accentColor: input.accentColor,
        semesters: input.semesters,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adminDeleteDepartment(departmentId: string): Promise<void> {
  const path = `departments/${departmentId}`;
  try {
    await deleteDoc(doc(db, 'departments', departmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminCreateSubject(input: {
  departmentId: string;
  semester: number;
  name: string;
  code: string;
}): Promise<string> {
  const id = generateRecordId('subj');
  const path = `subjects/${id}`;
  try {
    await setDoc(doc(db, 'subjects', id), {
      id,
      departmentId: input.departmentId,
      semester: Math.min(12, Math.max(1, Math.trunc(input.semester))),
      name: input.name.trim().slice(0, 140),
      code: input.code.trim().slice(0, 32),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminSaveNote(input: {
  id?: string;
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
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin sign-in required');
  const isEdit = Boolean(input.id);
  const id = input.id || generateRecordId('note');
  const path = `notes/${id}`;

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'notes', id), {
        title: input.title.trim().slice(0, 180),
        description: input.description.trim().slice(0, 1200),
        departmentId: input.departmentId,
        departmentName: input.departmentName.trim().slice(0, 140),
        semester: Math.min(12, Math.max(1, Math.trunc(input.semester))),
        subject: input.subject.trim().slice(0, 140),
        fileType: input.fileType,
        fileSize: Math.max(0, Math.trunc(input.fileSize)),
        fileName: input.fileName.trim().slice(0, 255),
        storedFileId: input.storedFileId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'notes', id), {
        id,
        title: input.title.trim().slice(0, 180),
        description: input.description.trim().slice(0, 1200),
        departmentId: input.departmentId,
        departmentName: input.departmentName.trim().slice(0, 140),
        semester: Math.min(12, Math.max(1, Math.trunc(input.semester))),
        subject: input.subject.trim().slice(0, 140),
        fileType: input.fileType,
        fileSize: Math.max(0, Math.trunc(input.fileSize)),
        fileName: input.fileName.trim().slice(0, 255),
        storedFileId: input.storedFileId,
        downloadCount: 0,
        uploadedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adminDeleteNote(noteId: string): Promise<void> {
  const path = `notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveTeacher(input: {
  id?: string;
  fullName: string;
  department: string;
  designation: string;
  bio: string;
  photoUrl: string;
}): Promise<string> {
  const isEdit = Boolean(input.id);
  const id = input.id || generateRecordId('teacher');
  const path = `teachers/${id}`;
  try {
    if (isEdit) {
      await updateDoc(doc(db, 'teachers', id), {
        fullName: input.fullName.trim().slice(0, 140),
        department: input.department.trim().slice(0, 140),
        designation: input.designation.trim().slice(0, 140),
        bio: input.bio.trim().slice(0, 1000),
        photoUrl: input.photoUrl.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'teachers', id), {
        id,
        fullName: input.fullName.trim().slice(0, 140),
        department: input.department.trim().slice(0, 140),
        designation: input.designation.trim().slice(0, 140),
        bio: input.bio.trim().slice(0, 1000),
        photoUrl: input.photoUrl.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adminDeleteTeacher(teacherId: string): Promise<void> {
  const path = `teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAllStudentsAdmin(
  onData: (items: UserProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as UserProfile)),
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    }
  );
}

export function subscribeAllFeedbackAdmin(
  onData: (items: FeedbackMessage[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'feedback';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as FeedbackMessage)),
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    }
  );
}

export function subscribeStudentDownloads(
  uid: string,
  onData: (items: DownloadLog[]) => void
): Unsubscribe {
  const path = 'downloads';
  const q = query(
    collection(db, path),
    where('userUid', '==', uid),
    orderBy('downloadedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as DownloadLog)),
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        onData([]);
      }
    }
  );
}

export async function adminMarkFeedbackRead(id: string, isRead: boolean): Promise<void> {
  const path = `feedback/${id}`;
  try {
    await updateDoc(doc(db, 'feedback', id), { isRead });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteFeedback(id: string): Promise<void> {
  const path = `feedback/${id}`;
  try {
    await deleteDoc(doc(db, 'feedback', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
