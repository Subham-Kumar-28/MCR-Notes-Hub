import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileUp,
  FolderPlus,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Linkedin,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  AccentColor,
  Department,
  FeedbackMessage,
  NoteRecord,
  PublicServerConfig,
  PublicStats,
  SubjectRecord,
  TeacherProfile,
  UserProfile,
} from '../types';
import type { AuroraSettings, ThemeMode } from '../utils/auroraConfig';
import { AuroraControlPopover } from '../components/AuroraControlPopover';
import { useAuth } from '../context/AuthContext';
import {
  adminCreateSubject,
  adminDeleteDepartment,
  adminDeleteFeedback,
  adminDeleteNote,
  adminDeleteStudent,
  adminDeleteTeacher,
  adminInitializeDefaultDepartments,
  adminMarkFeedbackRead,
  adminSaveDepartment,
  adminSaveNote,
  adminSaveSiteConfig,
  adminSaveTeacher,
  adminUpdateStudentStatus,
  subscribeAllFeedbackAdmin,
  subscribeAllStudentsAdmin,
} from '../lib/firestoreService';
import {
  adminDeleteServerStudent,
  adminFetchServerFeedback,
  adminFetchServerStudents,
  adminServerCreateNote,
  adminServerCreateSubject,
  adminServerDeleteDepartment,
  adminServerDeleteFeedback,
  adminServerDeleteNote,
  adminServerDeleteTeacher,
  adminServerInitDepartments,
  adminServerMarkFeedbackRead,
  adminServerUpdateNote,
  adminServerUpdateSiteProfile,
  adminServerUpsertDepartment,
  adminServerUpsertTeacher,
  adminUpdateServerStudentStatus,
  deleteNoteFileFromServer,
  uploadNoteFileToServer,
  uploadTeacherPhotoToServer,
} from '../lib/fileApi';
import {
  formatFileSize,
  formatTimestampDate,
  isValidHttpOrMediaUrl,
  parseSemestersInput,
  validateNoteUploadFile,
} from '../utils/academicUtils';

interface AdminDashboardPageProps {
  departments: Department[];
  dbDepartments: Department[];
  subjects: SubjectRecord[];
  notes: NoteRecord[];
  teachers: TeacherProfile[];
  stats: PublicStats;
  serverConfig: PublicServerConfig;
  theme: ThemeMode;
  onToggleTheme: () => void;
  auroraSettings: AuroraSettings;
  onChangeAuroraSettings: (next: AuroraSettings) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onRefreshCatalog: () => void;
  onRefreshConfig: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

type AdminTab = 'overview' | 'students' | 'notes' | 'departments' | 'teachers' | 'feedback';

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  departments,
  dbDepartments,
  subjects,
  notes,
  teachers,
  stats,
  serverConfig,
  theme,
  onToggleTheme,
  auroraSettings,
  onChangeAuroraSettings,
  onNotify,
  onRefreshCatalog,
  onRefreshConfig,
  onOpenAuth,
}) => {
  const { isAdmin, firebaseUser, profile, authSource } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [firestoreStudents, setFirestoreStudents] = useState<UserProfile[]>([]);
  const [serverStudents, setServerStudents] = useState<UserProfile[]>([]);
  const [firestoreFeedback, setFirestoreFeedback] = useState<FeedbackMessage[]>([]);
  const [serverFeedback, setServerFeedback] = useState<FeedbackMessage[]>([]);
  const [linkedInInput, setLinkedInInput] = useState(
    serverConfig.adminLinkedInHandle || serverConfig.adminLinkedInUrl || ''
  );
  const [savingLinkedIn, setSavingLinkedIn] = useState(false);

  useEffect(() => {
    setLinkedInInput(serverConfig.adminLinkedInHandle || serverConfig.adminLinkedInUrl || '');
  }, [serverConfig.adminLinkedInHandle, serverConfig.adminLinkedInUrl]);

  // Student filters & details modal
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('all');
  const [studentProviderFilter, setStudentProviderFilter] = useState('all');
  const [refreshingStudents, setRefreshingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);

  // Note form state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDesc, setNoteDesc] = useState('');
  const [noteDeptId, setNoteDeptId] = useState(dbDepartments[0]?.id || departments[0]?.id || 'bsc-aiml');
  const [noteSemester, setNoteSemester] = useState(1);
  const [noteSubject, setNoteSubject] = useState('');
  const [noteFile, setNoteFile] = useState<File | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  // Department form state
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptShortCode, setDeptShortCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptAccent, setDeptAccent] = useState<AccentColor>('violet');
  const [deptSemesters, setDeptSemesters] = useState('1, 2, 3, 4, 5, 6');
  const [savingDept, setSavingDept] = useState(false);

  // Quick Subject form state
  const [subjDeptId, setSubjDeptId] = useState(dbDepartments[0]?.id || 'bsc-aiml');
  const [subjSem, setSubjSem] = useState(1);
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');

  // Teacher form state
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState('');
  const [teacherDept, setTeacherDept] = useState('');
  const [teacherDesig, setTeacherDesig] = useState('');
  const [teacherBio, setTeacherBio] = useState('');
  const [teacherPhotoUrl, setTeacherPhotoUrl] = useState('');
  const [teacherPhotoFile, setTeacherPhotoFile] = useState<File | null>(null);
  const [savingTeacher, setSavingTeacher] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    void adminFetchServerStudents().then(setServerStudents);
    void adminFetchServerFeedback().then(setServerFeedback);

    if (authSource === 'firebase' && firebaseUser) {
      const unsubStudents = subscribeAllStudentsAdmin(setFirestoreStudents);
      const unsubFeedback = subscribeAllFeedbackAdmin(setFirestoreFeedback);
      return () => {
        unsubStudents();
        unsubFeedback();
      };
    }
    return undefined;
  }, [isAdmin, authSource, firebaseUser]);

  const students = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const s of firestoreStudents) map.set(s.uid, s);
    for (const s of serverStudents) map.set(s.uid, s);
    return Array.from(map.values());
  }, [firestoreStudents, serverStudents]);

  const feedbackList = useMemo(() => {
    const map = new Map<string, FeedbackMessage>();
    for (const f of firestoreFeedback) map.set(f.id, f);
    for (const f of serverFeedback) map.set(f.id, f);
    return Array.from(map.values());
  }, [firestoreFeedback, serverFeedback]);

  useEffect(() => {
    if (dbDepartments.length > 0 && !dbDepartments.some((d) => d.id === noteDeptId)) {
      setNoteDeptId(dbDepartments[0].id);
      setSubjDeptId(dbDepartments[0].id);
    }
  }, [dbDepartments, noteDeptId]);

  const formatProviderLabel = (provider?: string): string => {
    const p = (provider || '').toLowerCase();
    if (p.includes('google')) return 'Google';
    if (p.includes('phone')) return 'Phone OTP';
    return 'Gmail & Pass';
  };

  const serverStudentUidSet = useMemo(
    () => new Set(serverStudents.map((s) => s.uid)),
    [serverStudents]
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentDeptFilter !== 'all' && s.departmentId !== studentDeptFilter) return false;
      if (studentProviderFilter !== 'all') {
        const label = formatProviderLabel(s.authProvider);
        if (studentProviderFilter === 'google' && label !== 'Google') return false;
        if (studentProviderFilter === 'email' && label !== 'Gmail & Pass') return false;
        if (studentProviderFilter === 'phone' && label !== 'Phone OTP') return false;
      }
      if (q) {
        const hay = `${s.fullName} ${s.email} ${s.phone} ${s.uid} ${formatProviderLabel(s.authProvider)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, studentSearch, studentDeptFilter, studentProviderFilter]);

  const handleRefreshStudents = async () => {
    setRefreshingStudents(true);
    try {
      const list = await adminFetchServerStudents();
      setServerStudents(list);
      onNotify(`Synced ${list.length} student record${list.length === 1 ? '' : 's'}.`, 'success');
    } catch {
      onNotify('Could not refresh student list.', 'error');
    } finally {
      setRefreshingStudents(false);
    }
  };

  const totalDownloadsCount = useMemo(
    () => Math.max(stats.totalDownloads, notes.reduce((acc, n) => acc + (n.downloadCount || 0), 0)),
    [stats.totalDownloads, notes]
  );

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl glass-surface-elevated p-8 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Authorized Admin Access Only
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Only the authorized Administrator Gmail &amp; Password account can view the Admin button and access this dashboard.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110"
            >
              Admin Login (Gmail &amp; Pass)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const useServerAdminApi = authSource === 'server';

  const handleInitDefaultDepartments = async () => {
    try {
      if (useServerAdminApi) {
        await adminServerInitDepartments();
        onRefreshCatalog();
      } else {
        await adminInitializeDefaultDepartments();
      }
      onNotify('5 initial departments initialized.', 'success');
    } catch {
      onNotify('Could not initialize departments. Please try again.', 'error');
    }
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deptName.trim().length < 2 || deptShortCode.trim().length < 2) {
      onNotify('Department name and short code are required.', 'error');
      return;
    }
    setSavingDept(true);
    try {
      const payload = {
        id: editingDeptId || undefined,
        name: deptName,
        shortCode: deptShortCode,
        description: deptDesc,
        accentColor: deptAccent,
        semesters: parseSemestersInput(deptSemesters),
      };
      if (useServerAdminApi) {
        await adminServerUpsertDepartment(payload);
        onRefreshCatalog();
      } else {
        await adminSaveDepartment(payload);
      }
      setEditingDeptId(null);
      setDeptName('');
      setDeptShortCode('');
      setDeptDesc('');
      setDeptSemesters('1, 2, 3, 4, 5, 6');
      onNotify(editingDeptId ? 'Department updated.' : 'Department added.', 'success');
    } catch {
      onNotify('Failed to save department.', 'error');
    } finally {
      setSavingDept(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dbDepartments.length === 0) {
      onNotify('Initialize or add at least one department first.', 'error');
      return;
    }
    if (subjName.trim().length < 2) {
      onNotify('Enter a valid subject name.', 'error');
      return;
    }
    try {
      const payload = {
        departmentId: subjDeptId,
        semester: subjSem,
        name: subjName,
        code: subjCode,
      };
      if (useServerAdminApi) {
        await adminServerCreateSubject(payload);
        onRefreshCatalog();
      } else {
        await adminCreateSubject(payload);
      }
      setSubjName('');
      setSubjCode('');
      onNotify('Subject added to department catalog.', 'success');
    } catch {
      onNotify('Could not save subject.', 'error');
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dbDepartments.length === 0) {
      onNotify('Please initialize departments first before uploading notes.', 'error');
      return;
    }
    if (noteTitle.trim().length < 2 || noteSubject.trim().length < 2) {
      onNotify('Please provide a note title and subject.', 'error');
      return;
    }

    const existingNote = editingNoteId ? notes.find((n) => n.id === editingNoteId) || null : null;
    if (!existingNote && !noteFile) {
      onNotify('Please attach a study material file to upload.', 'error');
      return;
    }

    if (noteFile) {
      const check = validateNoteUploadFile(noteFile.name, noteFile.size);
      if (!check.valid) {
        onNotify(check.error || 'Invalid file selected.', 'error');
        return;
      }
    }

    const deptObj = dbDepartments.find((d) => d.id === noteDeptId);
    if (!deptObj) {
      onNotify('Please select a valid saved department.', 'error');
      return;
    }

    setSavingNote(true);
    try {
      let storedFileId = existingNote?.storedFileId || '';
      let fileName = existingNote?.fileName || '';
      let fileType = existingNote?.fileType || 'PDF';
      let fileSize = existingNote?.fileSize || 0;

      if (noteFile) {
        const uploaded = await uploadNoteFileToServer(noteFile);
        if (existingNote?.storedFileId && existingNote.storedFileId !== uploaded.storedFileId) {
          await deleteNoteFileFromServer(existingNote.storedFileId).catch(() => undefined);
        }
        storedFileId = uploaded.storedFileId;
        fileName = uploaded.fileName;
        fileType = uploaded.fileType;
        fileSize = uploaded.fileSize;
      }

      const notePayload = {
        title: noteTitle,
        description: noteDesc,
        departmentId: deptObj.id,
        departmentName: deptObj.name,
        semester: noteSemester,
        subject: noteSubject,
        fileType,
        fileSize,
        fileName,
        storedFileId,
      };
      if (useServerAdminApi) {
        if (editingNoteId) {
          await adminServerUpdateNote(editingNoteId, notePayload);
        } else {
          await adminServerCreateNote(notePayload);
        }
        onRefreshCatalog();
      } else {
        await adminSaveNote({ id: editingNoteId || undefined, ...notePayload });
      }

      setEditingNoteId(null);
      setNoteTitle('');
      setNoteDesc('');
      setNoteSubject('');
      setNoteFile(null);
      onNotify(editingNoteId ? 'Note updated successfully.' : 'Note uploaded and published.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save note.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (note: NoteRecord) => {
    try {
      if (useServerAdminApi) {
        await adminServerDeleteNote(note.id);
        onRefreshCatalog();
      } else {
        await adminDeleteNote(note.id);
      }
      await deleteNoteFileFromServer(note.storedFileId).catch(() => undefined);
      onNotify('Note deleted permanently.', 'success');
    } catch {
      onNotify('Could not delete note.', 'error');
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teacherName.trim().length < 2 || teacherDept.trim().length < 2 || teacherDesig.trim().length < 2) {
      onNotify('Teacher name, department, and designation are required.', 'error');
      return;
    }
    if (!isValidHttpOrMediaUrl(teacherPhotoUrl)) {
      onNotify('Photo URL must be a valid https:// URL or uploaded photo.', 'error');
      return;
    }

    setSavingTeacher(true);
    try {
      let finalPhotoUrl = teacherPhotoUrl.trim();
      if (teacherPhotoFile) {
        const res = await uploadTeacherPhotoToServer(teacherPhotoFile);
        finalPhotoUrl = res.photoUrl;
      }

      const teacherPayload = {
        id: editingTeacherId || undefined,
        fullName: teacherName,
        department: teacherDept,
        designation: teacherDesig,
        bio: teacherBio,
        photoUrl: finalPhotoUrl,
      };
      if (useServerAdminApi) {
        await adminServerUpsertTeacher(teacherPayload);
        onRefreshCatalog();
      } else {
        await adminSaveTeacher(teacherPayload);
      }

      setEditingTeacherId(null);
      setTeacherName('');
      setTeacherDept('');
      setTeacherDesig('');
      setTeacherBio('');
      setTeacherPhotoUrl('');
      setTeacherPhotoFile(null);
      onNotify(editingTeacherId ? 'Teacher profile updated.' : 'Teacher profile added.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save teacher profile.', 'error');
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleSaveLinkedIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLinkedIn(true);
    try {
      const saved = await adminServerUpdateSiteProfile(linkedInInput);
      if (authSource === 'firebase') {
        await adminSaveSiteConfig({
          adminLinkedInUrl: saved.adminLinkedInUrl,
          adminLinkedInHandle: saved.adminLinkedInHandle,
          auroraSettings,
        }).catch(() => undefined);
      }
      onRefreshConfig();
      onNotify(
        saved.adminLinkedInHandle
          ? `LinkedIn profile linked (/in/${saved.adminLinkedInHandle}).`
          : 'LinkedIn profile cleared.',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update LinkedIn profile.', 'error');
    } finally {
      setSavingLinkedIn(false);
    }
  };

  const unreadFeedbackCount = feedbackList.filter((f) => !f.isRead).length;

  const navItems: { id: AdminTab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users, count: students.length },
    { id: 'notes', label: 'Notes', icon: FileUp, count: notes.length },
    { id: 'departments', label: 'Departments', icon: Layers, count: dbDepartments.length },
    { id: 'teachers', label: 'Teachers', icon: GraduationCap, count: teachers.length },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare, count: unreadFeedbackCount },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Admin Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 rounded-2xl glass-surface-elevated p-4 space-y-2">
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-violet-600 dark:text-cyan-400">
              Admin Console
            </p>
            <h1 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              MCR Notes Hub
            </h1>
          </div>

          <nav aria-label="Admin sections" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1 pt-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono-num text-xs opacity-80">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {dbDepartments.length === 0 && (
            <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 space-y-2.5">
              <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                Your Firestore departments collection is empty. Initialize the 5 default Marwari College departments to start uploading notes.
              </p>
              <button
                type="button"
                onClick={handleInitDefaultDepartments}
                className="w-full rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500 transition-colors"
              >
                Initialize 5 Departments
              </button>
            </div>
          )}
        </aside>

        {/* Main Workspace Viewport */}
        <div className="flex-1 w-full min-w-0 space-y-6">
          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Registered Students', value: students.length, icon: Users, testId: 'admin-stat-students' },
                  { label: 'Departments', value: dbDepartments.length, icon: Layers, testId: 'admin-stat-departments' },
                  { label: 'Uploaded Notes', value: notes.length, icon: FileUp, testId: 'admin-stat-notes' },
                  { label: 'Total Downloads', value: totalDownloadsCount, icon: Download, testId: 'admin-stat-downloads' },
                ].map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <div key={metric.label} className="rounded-2xl glass-surface p-5">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>{metric.label}</span>
                        <Icon className="h-4 w-4 text-cyan-500" />
                      </div>
                      <p
                        data-testid={metric.testId}
                        className="mt-3 font-display font-mono-num text-3xl font-bold text-slate-950 dark:text-white"
                      >
                        {metric.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <div className="rounded-2xl glass-surface p-5 space-y-3">
                  <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Recent Registrations
                  </h2>
                  {students.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">No student registrations yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs">
                      {students.slice(0, 5).map((s) => (
                        <li key={s.uid} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                            <p className="text-slate-500 dark:text-slate-400 truncate">{s.email || s.phone}</p>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-cyan-400">
                            {formatProviderLabel(s.authProvider)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl glass-surface p-5 space-y-3">
                  <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Recent Uploads
                  </h2>
                  {notes.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">No notes uploaded yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs">
                      {notes.slice(0, 5).map((n) => (
                        <li key={n.id} className="py-2.5">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">{n.title}</p>
                          <p className="text-slate-500 dark:text-slate-400">
                            Sem {n.semester} · {n.fileType} · {n.downloadCount} downloads
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl glass-surface p-5 space-y-3">
                  <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Recent Suggestions
                  </h2>
                  {feedbackList.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">No suggestions received yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs">
                      {feedbackList.slice(0, 5).map((f) => (
                        <li key={f.id} className="py-2.5">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">{f.subject}</p>
                          <p className="text-slate-500 dark:text-slate-400 truncate">
                            {f.studentName} · {f.isRead ? 'Read' : 'Unread'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Admin LinkedIn ID Configuration Card */}
              <form
                onSubmit={handleSaveLinkedIn}
                className="rounded-2xl glass-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <Linkedin className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                        Admin LinkedIn Profile ID
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Displayed in the website footer and Contact page so students can connect with you on LinkedIn.
                      </p>
                    </div>
                  </div>
                  {serverConfig.adminLinkedInUrl && (
                    <a
                      href={serverConfig.adminLinkedInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                    >
                      Open /in/{serverConfig.adminLinkedInHandle}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="admin-linkedin-input"
                    type="text"
                    aria-label="Admin LinkedIn ID or Profile URL"
                    value={linkedInInput}
                    onChange={(e) => setLinkedInInput(e.target.value)}
                    placeholder="e.g. your-linkedin-id or https://www.linkedin.com/in/your-linkedin-id"
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
                  />
                  <button
                    type="submit"
                    disabled={savingLinkedIn}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <Linkedin className="h-4 w-4" />
                    {savingLinkedIn ? 'Saving...' : 'Save LinkedIn ID'}
                  </button>
                </div>
              </form>

              {/* Admin-Only Site-Wide Aurora Glow Magic Controls */}
              <div className="rounded-2xl glass-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-cyan-300">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                      Site-Wide Aurora Glow Effect (Admin Only)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Only administrators can adjust the Aurora palette, flow speed, and Dark/Light theme glow intensity for all visitors.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono-num text-slate-600 dark:text-slate-300">
                    {auroraSettings.enabled
                      ? `${auroraSettings.preset} · L ${auroraSettings.lightIntensity}% / D ${auroraSettings.darkIntensity}%`
                      : 'Off'}
                  </span>
                  <AuroraControlPopover
                    theme={theme}
                    onToggleTheme={onToggleTheme}
                    settings={auroraSettings}
                    onChange={onChangeAuroraSettings}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. STUDENT MANAGEMENT */}
          {activeTab === 'students' && (
            <div className="rounded-2xl glass-surface p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    All Registered Students ({students.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Includes every student registered via Google Sign-In, Gmail &amp; Password, or Phone OTP. Passwords are never stored in plain text.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, email, phone, UID..."
                    aria-label="Search students"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    value={studentDeptFilter}
                    onChange={(e) => setStudentDeptFilter(e.target.value)}
                    aria-label="Filter students by department"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="all">All Departments</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={studentProviderFilter}
                    onChange={(e) => setStudentProviderFilter(e.target.value)}
                    aria-label="Filter students by sign-in method"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="all">All Sign-In Methods</option>
                    <option value="google">Google Sign-In</option>
                    <option value="email">Gmail &amp; Pass</option>
                    <option value="phone">Phone OTP</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleRefreshStudents}
                    disabled={refreshingStudents}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingStudents ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 pr-4 font-semibold">Student</th>
                      <th className="py-3 pr-4 font-semibold">Email &amp; Phone</th>
                      <th className="py-3 pr-4 font-semibold">Department &amp; Sem</th>
                      <th className="py-3 pr-4 font-semibold">Sign-In Method</th>
                      <th className="py-3 pr-4 font-semibold">Joined &amp; Activity</th>
                      <th className="py-3 pr-4 font-semibold">Status</th>
                      <th className="py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No registered student records match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => {
                        const dept = departments.find((d) => d.id === s.departmentId);
                        const deptLabel = dept?.name || s.departmentId || '—';
                        const providerLabel = formatProviderLabel(s.authProvider);
                        const inServerDb = serverStudentUidSet.has(s.uid);
                        return (
                          <tr key={s.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 align-top">
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2.5">
                                {s.photoUrl ? (
                                  <img
                                    src={s.photoUrl}
                                    alt={s.fullName}
                                    referrerPolicy="no-referrer"
                                    className="h-8 w-8 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                                  />
                                ) : (
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 font-display text-xs font-bold text-indigo-600 dark:text-cyan-300">
                                    {(s.fullName || 'S').charAt(0).toUpperCase()}
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {s.fullName}
                                  </p>
                                  <p className="font-mono-num text-[11px] text-slate-400 truncate max-w-[140px]" title={s.uid}>
                                    ID: {s.uid}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                              <div className="font-medium text-slate-800 dark:text-slate-100">{s.email || '—'}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {s.phone ? s.phone : 'No phone provided'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                              <div className="font-medium text-slate-800 dark:text-slate-100">{deptLabel}</div>
                              <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                                Semester {s.semester}
                              </div>
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span className="font-semibold text-indigo-600 dark:text-cyan-400">
                                {providerLabel}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              <div className="font-mono-num text-[11px]">
                                Joined: {formatTimestampDate(s.createdAt)}
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                                Last active: {formatTimestampDate(s.lastLoginAt || s.updatedAt || s.createdAt)}
                                {typeof s.downloadCount === 'number' ? ` · ${s.downloadCount} dl` : ''}
                              </div>
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span
                                className={
                                  s.status === 'active'
                                    ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                    : 'font-semibold text-amber-600 dark:text-amber-400'
                                }
                              >
                                {s.status === 'active' ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                            <td className="py-3 text-right space-x-2.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedStudent(s)}
                                className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:underline"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Details
                              </button>
                              {s.uid !== (firebaseUser?.uid || profile?.uid) && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextStatus = s.status === 'active' ? 'suspended' : 'active';
                                      const ops: Promise<unknown>[] = [];
                                      if (inServerDb) {
                                        ops.push(
                                          adminUpdateServerStudentStatus(s.uid, nextStatus).then(() =>
                                            adminFetchServerStudents().then(setServerStudents)
                                          )
                                        );
                                      }
                                      if (authSource === 'firebase' && !s.uid.startsWith('srv_')) {
                                        ops.push(adminUpdateStudentStatus(s.uid, nextStatus));
                                      }
                                      void Promise.all(ops)
                                        .then(() => {
                                          if (selectedStudent?.uid === s.uid) {
                                            setSelectedStudent({ ...s, status: nextStatus });
                                          }
                                          onNotify('Student status updated.', 'success');
                                        })
                                        .catch(() => onNotify('Could not update status.', 'error'));
                                    }}
                                    className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                                  >
                                    {s.status === 'active' ? 'Suspend' : 'Activate'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const ops: Promise<unknown>[] = [];
                                      if (inServerDb) {
                                        ops.push(
                                          adminDeleteServerStudent(s.uid).then(() =>
                                            adminFetchServerStudents().then(setServerStudents)
                                          )
                                        );
                                      }
                                      if (authSource === 'firebase' && !s.uid.startsWith('srv_')) {
                                        ops.push(adminDeleteStudent(s.uid));
                                      }
                                      void Promise.all(ops)
                                        .then(() => {
                                          if (selectedStudent?.uid === s.uid) {
                                            setSelectedStudent(null);
                                          }
                                          onNotify('Student profile removed.', 'success');
                                        })
                                        .catch(() => onNotify('Could not remove student.', 'error'));
                                    }}
                                    className="font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {selectedStudent && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Student details for ${selectedStudent.fullName}`}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
                  onClick={() => setSelectedStudent(null)}
                >
                  <div
                    className="w-full max-w-lg rounded-3xl glass-surface-elevated p-6 sm:p-7 shadow-2xl space-y-5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {selectedStudent.photoUrl ? (
                          <img
                            src={selectedStudent.photoUrl}
                            alt={selectedStudent.fullName}
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 rounded-2xl object-cover bg-slate-200 dark:bg-slate-800"
                          />
                        ) : (
                          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 font-display text-lg font-bold text-indigo-600 dark:text-cyan-300">
                            {(selectedStudent.fullName || 'S').charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                            {selectedStudent.fullName}
                          </h3>
                          <p className="text-xs text-indigo-600 dark:text-cyan-400 font-medium">
                            {formatProviderLabel(selectedStudent.authProvider)} ·{' '}
                            {selectedStudent.status === 'active' ? 'Active Account' : 'Suspended'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(null)}
                        aria-label="Close student details"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Email Address</dt>
                        <dd className="mt-1 font-semibold text-slate-900 dark:text-white break-all">
                          {selectedStudent.email || '—'}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Phone Number</dt>
                        <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {selectedStudent.phone || 'Not provided'}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Department</dt>
                        <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {departments.find((d) => d.id === selectedStudent.departmentId)?.name ||
                            selectedStudent.departmentId ||
                            '—'}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Semester</dt>
                        <dd className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-white">
                          Semester {selectedStudent.semester}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Sign-In Method</dt>
                        <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {formatProviderLabel(selectedStudent.authProvider)} ({selectedStudent.authProvider})
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Notes Downloaded</dt>
                        <dd className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {typeof selectedStudent.downloadCount === 'number'
                            ? selectedStudent.downloadCount
                            : 0}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Registered Date</dt>
                        <dd className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatTimestampDate(selectedStudent.createdAt)}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Last Active</dt>
                        <dd className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatTimestampDate(
                            selectedStudent.lastLoginAt ||
                              selectedStudent.updatedAt ||
                              selectedStudent.createdAt
                          )}
                        </dd>
                      </div>
                      <div className="sm:col-span-2 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                        <dt className="text-slate-500 dark:text-slate-400">Student Account UID</dt>
                        <dd className="mt-1 font-mono-num text-[11px] font-semibold text-slate-900 dark:text-white break-all">
                          {selectedStudent.uid}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. NOTES MANAGEMENT */}
          {activeTab === 'notes' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveNote} className="rounded-2xl glass-surface p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    {editingNoteId ? 'Edit / Replace Study Note' : 'Upload New Study Note'}
                  </h2>
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteTitle('');
                        setNoteDesc('');
                        setNoteSubject('');
                        setNoteFile(null);
                      }}
                      className="text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="admin-note-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Note Title
                    </label>
                    <input
                      id="admin-note-title"
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="e.g., Python Programming Unit 1 Notes"
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-note-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Subject Name
                    </label>
                    <input
                      id="admin-note-subject"
                      type="text"
                      list="admin-subject-suggestions"
                      value={noteSubject}
                      onChange={(e) => setNoteSubject(e.target.value)}
                      placeholder="e.g., Programming, DBMS, Accounting"
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                    <datalist id="admin-subject-suggestions">
                      {subjects
                        .filter((s) => s.departmentId === noteDeptId && s.semester === noteSemester)
                        .map((s) => (
                          <option key={s.id} value={s.name} />
                        ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="admin-note-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Department
                    </label>
                    <select
                      id="admin-note-dept"
                      value={noteDeptId}
                      onChange={(e) => setNoteDeptId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {dbDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="admin-note-sem" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Semester
                    </label>
                    <select
                      id="admin-note-sem"
                      value={noteSemester}
                      onChange={(e) => setNoteSemester(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {(dbDepartments.find((d) => d.id === noteDeptId)?.semesters || [1, 2, 3, 4, 5, 6]).map(
                        (s) => (
                          <option key={s} value={s}>
                            Semester {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-note-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Description
                  </label>
                  <textarea
                    id="admin-note-desc"
                    rows={2}
                    value={noteDesc}
                    onChange={(e) => setNoteDesc(e.target.value)}
                    placeholder="Short summary of covered units, syllabus topics, or exam year..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label htmlFor="admin-note-file" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {editingNoteId ? 'Replace Uploaded File (Optional)' : 'Attach Academic File (Max 25 MB)'}
                  </label>
                  <input
                    id="admin-note-file"
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.zip"
                    onChange={(e) => setNoteFile(e.target.files?.[0] || null)}
                    className="block w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Supported formats: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, JPG, PNG, ZIP.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={savingNote}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  {savingNote ? 'Uploading...' : editingNoteId ? 'Update Note' : 'Upload & Publish Note'}
                </button>
              </form>

              {/* Uploaded Notes Table */}
              <div className="rounded-2xl glass-surface p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  Published Notes ({notes.length})
                </h3>
                {notes.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No notes uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {notes.map((n) => (
                      <div key={n.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-950 dark:text-white truncate">{n.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {n.departmentName} · Sem {n.semester} · {n.subject} ·{' '}
                            <span className="font-mono-num">
                              {n.fileType} ({formatFileSize(n.fileSize)}) · {n.downloadCount} downloads
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setNoteTitle(n.title);
                              setNoteDesc(n.description);
                              setNoteDeptId(n.departmentId);
                              setNoteSemester(n.semester);
                              setNoteSubject(n.subject);
                              setNoteFile(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteNote(n)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/25"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. DEPARTMENT & SUBJECT MANAGEMENT */}
          {activeTab === 'departments' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveDepartment} className="rounded-2xl glass-surface p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    {editingDeptId ? 'Edit Department' : 'Add Department'}
                  </h2>
                  {editingDeptId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDeptId(null);
                        setDeptName('');
                        setDeptShortCode('');
                        setDeptDesc('');
                        setDeptSemesters('1, 2, 3, 4, 5, 6');
                      }}
                      className="text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="dept-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Department Name
                    </label>
                    <input
                      id="dept-name"
                      type="text"
                      value={deptName}
                      onChange={(e) => setDeptName(e.target.value)}
                      placeholder="e.g., B.Sc. Artificial Intelligence & Machine Learning"
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="dept-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Short Code
                    </label>
                    <input
                      id="dept-code"
                      type="text"
                      value={deptShortCode}
                      onChange={(e) => setDeptShortCode(e.target.value)}
                      placeholder="e.g., AI & ML"
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="dept-sems" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Semester Options (comma-separated)
                    </label>
                    <input
                      id="dept-sems"
                      type="text"
                      value={deptSemesters}
                      onChange={(e) => setDeptSemesters(e.target.value)}
                      placeholder="1, 2, 3, 4, 5, 6"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="dept-color" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Accent Color
                    </label>
                    <select
                      id="dept-color"
                      value={deptAccent}
                      onChange={(e) => setDeptAccent(e.target.value as AccentColor)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {(['violet', 'cyan', 'blue', 'emerald', 'amber', 'pink'] as AccentColor[]).map((c) => (
                        <option key={c} value={c}>
                          {c.charAt(0).toUpperCase() + c.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="dept-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Description
                  </label>
                  <textarea
                    id="dept-desc"
                    rows={2}
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value)}
                    placeholder="Brief academic overview for students..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingDept}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  <FolderPlus className="h-4 w-4" />
                  {savingDept ? 'Saving...' : editingDeptId ? 'Update Department' : 'Add Department'}
                </button>
              </form>

              {/* Quick Subject Creator */}
              {dbDepartments.length > 0 && (
                <form onSubmit={handleAddSubject} className="rounded-2xl glass-surface p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Add Subject to Department
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <select
                      value={subjDeptId}
                      onChange={(e) => setSubjDeptId(e.target.value)}
                      aria-label="Subject department"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {dbDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.shortCode}
                        </option>
                      ))}
                    </select>
                    <select
                      value={subjSem}
                      onChange={(e) => setSubjSem(Number(e.target.value))}
                      aria-label="Subject semester"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {[1, 2, 3, 4, 5, 6].map((s) => (
                        <option key={s} value={s}>
                          Sem {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={subjName}
                      onChange={(e) => setSubjName(e.target.value)}
                      placeholder="Subject name"
                      required
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={subjCode}
                      onChange={(e) => setSubjCode(e.target.value)}
                      placeholder="Code (optional)"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Subject
                  </button>
                </form>
              )}

              {/* Saved Departments List */}
              <div className="rounded-2xl glass-surface p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  Active Database Departments ({dbDepartments.length})
                </h3>
                {dbDepartments.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No departments saved in Firestore yet. Click &quot;Initialize 5 Departments&quot; in the sidebar or add one above.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {dbDepartments.map((d) => (
                      <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
                        <div>
                          <p className="font-semibold text-sm text-slate-950 dark:text-white">{d.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                            {d.shortCode} · Semesters: {d.semesters.join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDeptId(d.id);
                              setDeptName(d.name);
                              setDeptShortCode(d.shortCode);
                              setDeptDesc(d.description);
                              setDeptAccent(d.accentColor);
                              setDeptSemesters(d.semesters.join(', '));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const op = useServerAdminApi
                                ? adminServerDeleteDepartment(d.id).then(onRefreshCatalog)
                                : adminDeleteDepartment(d.id);
                              void op
                                .then(() => onNotify('Department removed.', 'success'))
                                .catch(() => onNotify('Could not delete department.', 'error'));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. TEACHER MANAGEMENT */}
          {activeTab === 'teachers' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveTeacher} className="rounded-2xl glass-surface p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    {editingTeacherId ? 'Edit Teacher Profile' : 'Add Verified Teacher Profile'}
                  </h2>
                  {editingTeacherId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeacherId(null);
                        setTeacherName('');
                        setTeacherDept('');
                        setTeacherDesig('');
                        setTeacherBio('');
                        setTeacherPhotoUrl('');
                        setTeacherPhotoFile(null);
                      }}
                      className="text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="t-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Full Name
                    </label>
                    <input
                      id="t-name"
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="t-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Department
                    </label>
                    <input
                      id="t-dept"
                      type="text"
                      value={teacherDept}
                      onChange={(e) => setTeacherDept(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="t-desig" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Designation
                    </label>
                    <input
                      id="t-desig"
                      type="text"
                      value={teacherDesig}
                      onChange={(e) => setTeacherDesig(e.target.value)}
                      placeholder="e.g., Assistant Professor"
                      required
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="t-photo-file" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Upload Teacher Photograph (JPG/PNG/WEBP, max 5 MB)
                    </label>
                    <input
                      id="t-photo-file"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={(e) => setTeacherPhotoFile(e.target.files?.[0] || null)}
                      className="block w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                    />
                  </div>
                  <div>
                    <label htmlFor="t-photo-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Or Official Photo URL (Optional)
                    </label>
                    <input
                      id="t-photo-url"
                      type="url"
                      value={teacherPhotoUrl}
                      onChange={(e) => setTeacherPhotoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="t-bio" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Short Biography (Optional)
                  </label>
                  <textarea
                    id="t-bio"
                    rows={2}
                    value={teacherBio}
                    onChange={(e) => setTeacherBio(e.target.value)}
                    placeholder="Verified academic specialization or subjects taught..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingTeacher}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {savingTeacher ? 'Saving...' : editingTeacherId ? 'Update Teacher' : 'Add Teacher Profile'}
                </button>
              </form>

              <div className="rounded-2xl glass-surface p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  Verified Teachers ({teachers.length})
                </h3>
                {teachers.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No verified teachers added yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {teachers.map((t) => (
                      <div key={t.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
                        <div>
                          <p className="font-semibold text-sm text-slate-950 dark:text-white">{t.fullName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t.designation} · {t.department}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTeacherId(t.id);
                              setTeacherName(t.fullName);
                              setTeacherDept(t.department);
                              setTeacherDesig(t.designation);
                              setTeacherBio(t.bio);
                              setTeacherPhotoUrl(t.photoUrl);
                              setTeacherPhotoFile(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const op = useServerAdminApi
                                ? adminServerDeleteTeacher(t.id).then(onRefreshCatalog)
                                : adminDeleteTeacher(t.id);
                              void op
                                .then(() => onNotify('Teacher profile deleted.', 'success'))
                                .catch(() => onNotify('Could not delete teacher.', 'error'));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. FEEDBACK MANAGEMENT */}
          {activeTab === 'feedback' && (
            <div className="rounded-2xl glass-surface p-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Private Student Suggestions ({feedbackList.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Read, mark as read, reply via email, or delete submitted student suggestions.
                </p>
              </div>

              {feedbackList.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No suggestions have been submitted yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {feedbackList.map((fb) => (
                    <article
                      key={fb.id}
                      className={`rounded-2xl border p-5 space-y-3 ${
                        fb.isRead
                          ? 'border-slate-200/80 dark:border-slate-800/80 bg-white/50 dark:bg-slate-900/30'
                          : 'border-cyan-500/40 bg-cyan-500/5'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                            {fb.subject}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {fb.studentName} · {fb.email} · {formatTimestampDate(fb.createdAt)} ·{' '}
                            <span className={fb.isRead ? 'text-slate-400' : 'font-semibold text-cyan-600 dark:text-cyan-400'}>
                              {fb.isRead ? 'Read' : 'Unread'}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <a
                            href={`mailto:${fb.email}?subject=${encodeURIComponent(`Re: ${fb.subject}`)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Reply
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              const op = fb.id.startsWith('fb_')
                                ? adminServerMarkFeedbackRead(fb.id, !fb.isRead).then(() =>
                                    adminFetchServerFeedback().then(setServerFeedback)
                                  )
                                : adminMarkFeedbackRead(fb.id, !fb.isRead);
                              void op
                                .then(() => onNotify(fb.isRead ? 'Marked unread.' : 'Marked read.', 'success'))
                                .catch(() => onNotify('Could not update message.', 'error'));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {fb.isRead ? 'Mark Unread' : 'Mark Read'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const op = fb.id.startsWith('fb_')
                                ? adminServerDeleteFeedback(fb.id).then(() =>
                                    adminFetchServerFeedback().then(setServerFeedback)
                                  )
                                : adminDeleteFeedback(fb.id);
                              void op
                                .then(() => onNotify('Feedback deleted.', 'success'))
                                .catch(() => onNotify('Could not delete feedback.', 'error'));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                        {fb.message}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
