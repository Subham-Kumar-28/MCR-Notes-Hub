import React, { useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileNoticeModal } from './components/MobileNoticeModal';
import { LegalModal } from './components/LegalModal';
import { AuthModal } from './components/AuthModal';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { HomePage } from './pages/HomePage';
import { ExploreNotesPage } from './pages/ExploreNotesPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { TeachersPage } from './pages/TeachersPage';
import { AboutWebsitePage } from './pages/AboutWebsitePage';
import { AboutCollegePage } from './pages/AboutCollegePage';
import { ContactPage } from './pages/ContactPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import {
  adminSaveSiteConfig,
  recordNoteDownload,
  subscribeDepartments,
  subscribeNotes,
  subscribePublicStats,
  subscribeSiteConfig,
  subscribeSubjects,
  subscribeTeachers,
} from './lib/firestoreService';
import {
  adminServerUpdateAuroraSettings,
  fetchProtectedNoteBlob,
  fetchPublicServerConfig,
  fetchServerCatalog,
  fetchServerPublicStats,
  serverRecordNoteDownload,
} from './lib/fileApi';
import { INITIAL_DEPARTMENTS } from './utils/academicUtils';
import {
  DEFAULT_AURORA_SETTINGS,
  normalizeAuroraSettings,
  type AuroraSettings,
} from './utils/auroraConfig';
import type {
  Department,
  NoteRecord,
  PageRoute,
  PublicServerConfig,
  PublicStats,
  SubjectRecord,
  TeacherProfile,
} from './types';

function NotesHubShell() {
  const { authSource, isAdmin, isVerified } = useAuth();
  const [currentPage, setCurrentPage] = useState<PageRoute>('home');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('mcr_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [auroraSettings, setAuroraSettings] = useState<AuroraSettings>({ ...DEFAULT_AURORA_SETTINGS });
  const auroraSaveTimerRef = React.useRef<number | null>(null);

  // Live Firestore Data + Server Catalog Data
  const [firestoreDepartments, setFirestoreDepartments] = useState<Department[]>([]);
  const [firestoreSubjects, setFirestoreSubjects] = useState<SubjectRecord[]>([]);
  const [firestoreNotes, setFirestoreNotes] = useState<NoteRecord[]>([]);
  const [firestoreTeachers, setFirestoreTeachers] = useState<TeacherProfile[]>([]);
  const [serverCatalog, setServerCatalog] = useState<{
    departments: Department[];
    subjects: SubjectRecord[];
    notes: NoteRecord[];
    teachers: TeacherProfile[];
  }>({ departments: [], subjects: [], notes: [], teachers: [] });
  const [stats, setStats] = useState<PublicStats>({ totalStudents: 0, totalDownloads: 0 });
  const [serverExtraStats, setServerExtraStats] = useState({ serverStudentCount: 0, serverDownloadCount: 0 });
  const [serverConfig, setServerConfig] = useState<PublicServerConfig>({
    adminContactEmail: null,
    adminLinkedInUrl: null,
    adminLinkedInHandle: null,
    auroraSettings: { ...DEFAULT_AURORA_SETTINGS },
    maxNoteFileSizeMb: 25,
    allowedFileTypes: ['PDF', 'DOC', 'DOCX', 'PPT', 'PPTX', 'XLS', 'XLSX', 'TXT', 'JPG', 'PNG', 'ZIP'],
  });

  // Explorer selection state
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<number | 'all'>('all');

  // Modals & Toast
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const [previewState, setPreviewState] = useState<{ note: NoteRecord; blobUrl: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('mcr_theme', theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (auroraSaveTimerRef.current !== null) {
        window.clearTimeout(auroraSaveTimerRef.current);
      }
    };
  }, []);

  const refreshServerConfig = React.useCallback(() => {
    void fetchPublicServerConfig().then((cfg) => {
      setServerConfig(cfg);
      if (cfg.auroraSettings) {
        setAuroraSettings(normalizeAuroraSettings(cfg.auroraSettings));
      }
    });
  }, []);

  const handleAdminAuroraChange = React.useCallback(
    (next: AuroraSettings) => {
      if (!isAdmin) return;
      const normalized = normalizeAuroraSettings(next);
      setAuroraSettings(normalized);
      if (auroraSaveTimerRef.current !== null) {
        window.clearTimeout(auroraSaveTimerRef.current);
      }
      auroraSaveTimerRef.current = window.setTimeout(() => {
        const persistPromises: Promise<unknown>[] = [
          adminServerUpdateAuroraSettings(normalized).then((saved) => {
            setAuroraSettings(normalizeAuroraSettings(saved));
            setServerConfig((prev) => ({ ...prev, auroraSettings: normalizeAuroraSettings(saved) }));
          }),
        ];
        if (authSource === 'firebase') {
          persistPromises.push(
            adminSaveSiteConfig({
              adminLinkedInUrl: serverConfig.adminLinkedInUrl,
              adminLinkedInHandle: serverConfig.adminLinkedInHandle,
              auroraSettings: normalized,
            }).catch(() => undefined)
          );
        }
        void Promise.all(persistPromises).catch((err) => {
          showToast(
            err instanceof Error ? err.message : 'Failed to save Aurora Glow settings.',
            'error'
          );
        });
      }, 220);
    },
    [authSource, isAdmin, serverConfig.adminLinkedInHandle, serverConfig.adminLinkedInUrl]
  );

  const refreshServerCatalog = React.useCallback(() => {
    void fetchServerCatalog().then(setServerCatalog);
    void fetchServerPublicStats().then(setServerExtraStats);
  }, []);

  // Subscribe to public Firestore collections & server catalog/config
  useEffect(() => {
    refreshServerConfig();
    refreshServerCatalog();
    const u1 = subscribeDepartments(setFirestoreDepartments);
    const u2 = subscribeSubjects(setFirestoreSubjects);
    const u3 = subscribeNotes(setFirestoreNotes);
    const u4 = subscribeTeachers(setFirestoreTeachers);
    const u5 = subscribePublicStats(setStats);
    const u6 = subscribeSiteConfig((fsCfg) => {
      if (!fsCfg) return;
      setServerConfig((prev) => ({
        ...prev,
        adminLinkedInUrl: fsCfg.adminLinkedInUrl || prev.adminLinkedInUrl,
        adminLinkedInHandle: fsCfg.adminLinkedInHandle || prev.adminLinkedInHandle,
        auroraSettings: fsCfg.auroraSettings,
      }));
      setAuroraSettings(normalizeAuroraSettings(fsCfg.auroraSettings));
    });
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [refreshServerCatalog, refreshServerConfig]);

  const dbDepartments = useMemo(() => {
    const map = new Map<string, Department>();
    for (const d of firestoreDepartments) map.set(d.id, d);
    for (const d of serverCatalog.departments) map.set(d.id, d);
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [firestoreDepartments, serverCatalog.departments]);

  const subjects = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const s of firestoreSubjects) map.set(s.id, s);
    for (const s of serverCatalog.subjects) map.set(s.id, s);
    return Array.from(map.values());
  }, [firestoreSubjects, serverCatalog.subjects]);

  const notes = useMemo(() => {
    const map = new Map<string, NoteRecord>();
    for (const n of firestoreNotes) map.set(n.id, n);
    for (const n of serverCatalog.notes) map.set(n.id, n);
    return Array.from(map.values());
  }, [firestoreNotes, serverCatalog.notes]);

  const teachers = useMemo(() => {
    const map = new Map<string, TeacherProfile>();
    for (const t of firestoreTeachers) map.set(t.id, t);
    for (const t of serverCatalog.teachers) map.set(t.id, t);
    return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [firestoreTeachers, serverCatalog.teachers]);

  const combinedStats: PublicStats = useMemo(
    () => ({
      totalStudents: stats.totalStudents + serverExtraStats.serverStudentCount,
      totalDownloads: stats.totalDownloads + serverExtraStats.serverDownloadCount,
    }),
    [stats, serverExtraStats]
  );

  // Display saved departments when present, or the 5 initial Marwari College departments for browsing
  // while keeping dbDepartments.length as the exact real database count in Statistics.
  const displayDepartments: Department[] = useMemo(() => {
    if (dbDepartments.length > 0) return dbDepartments;
    return INITIAL_DEPARTMENTS as Department[];
  }, [dbDepartments]);

  const navigate = (page: PageRoute) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = (mode: 'login' | 'register') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleSelectDepartment = (deptId: string, semester: number | 'all' = 'all') => {
    setSelectedDeptId(deptId);
    setSelectedSemester(semester);
    navigate('explore');
  };

  const handleDownloadNote = async (note: NoteRecord) => {
    if (!isVerified) {
      showToast('Please log in with a verified student account to download study materials.', 'error');
      openAuth('login');
      return;
    }

    try {
      const blob = await fetchProtectedNoteBlob(note.storedFileId, note.fileName, 'download');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = note.fileName || `${note.title}.${note.fileType.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (authSource === 'server') {
        await serverRecordNoteDownload(note).catch(() => undefined);
        void fetchServerPublicStats().then(setServerExtraStats);
      } else {
        await recordNoteDownload(note).catch(() => undefined);
      }
      showToast(`Downloading "${note.title}"...`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to download note file.', 'error');
    }
  };

  const handlePreviewNote = async (note: NoteRecord) => {
    if (!isVerified) {
      showToast('Please sign in to preview protected study materials.', 'error');
      openAuth('login');
      return;
    }
    try {
      const blob = await fetchProtectedNoteBlob(note.storedFileId, note.fileName, 'preview');
      const blobUrl = URL.createObjectURL(blob);
      setPreviewState({ note, blobUrl });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open preview.', 'error');
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <AmbientBackdrop theme={theme} settings={auroraSettings} />

      <Navbar
        currentPage={currentPage}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        auroraSettings={auroraSettings}
        onChangeAuroraSettings={handleAdminAuroraChange}
        onOpenAuth={openAuth}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            departments={displayDepartments}
            dbDepartmentCount={dbDepartments.length}
            notes={notes}
            teachers={teachers}
            onNavigate={navigate}
            onSelectDepartment={(deptId) => handleSelectDepartment(deptId, 'all')}
            onDownloadNote={handleDownloadNote}
            onOpenAuth={openAuth}
          />
        )}

        {currentPage === 'explore' && (
          <ExploreNotesPage
            departments={displayDepartments}
            subjects={subjects}
            notes={notes}
            selectedDepartmentId={selectedDeptId}
            selectedSemester={selectedSemester}
            onChangeDepartment={setSelectedDeptId}
            onChangeSemester={setSelectedSemester}
            onDownloadNote={handleDownloadNote}
            onPreviewNote={handlePreviewNote}
            onOpenAuth={openAuth}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'departments' && (
          <DepartmentsPage
            departments={displayDepartments}
            notes={notes}
            onExploreDepartmentSemester={handleSelectDepartment}
          />
        )}

        {currentPage === 'teachers' && (
          <TeachersPage
            teachers={teachers}
            departments={displayDepartments}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'about-website' && <AboutWebsitePage onNavigate={navigate} />}

        {currentPage === 'about-college' && <AboutCollegePage />}

        {currentPage === 'contact' && <ContactPage serverConfig={serverConfig} />}

        {currentPage === 'student-dashboard' && (
          <StudentDashboardPage
            departments={displayDepartments}
            notes={notes}
            onNavigate={navigate}
            onSelectDepartment={handleSelectDepartment}
            onDownloadNote={handleDownloadNote}
            onOpenAuth={openAuth}
          />
        )}

        {currentPage === 'admin-dashboard' && (
          <AdminDashboardPage
            departments={displayDepartments}
            dbDepartments={dbDepartments}
            subjects={subjects}
            notes={notes}
            teachers={teachers}
            stats={combinedStats}
            serverConfig={serverConfig}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            auroraSettings={auroraSettings}
            onChangeAuroraSettings={handleAdminAuroraChange}
            onNotify={showToast}
            onRefreshCatalog={refreshServerCatalog}
            onRefreshConfig={refreshServerConfig}
            onOpenAuth={openAuth}
          />
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onOpenLegal={setLegalDoc}
        serverConfig={serverConfig}
      />

      {/* Modals & Notifications */}
      <MobileNoticeModal />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        departments={displayDepartments}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(isAdminLogin) => {
          refreshServerCatalog();
          showToast(
            isAdminLogin ? 'Signed in as Administrator!' : 'Signed in successfully!',
            'success'
          );
          if (isAdminLogin) {
            navigate('admin-dashboard');
          } else if (currentPage === 'home' || currentPage === 'admin-dashboard') {
            navigate('student-dashboard');
          }
        }}
      />

      <PdfPreviewModal
        note={previewState?.note || null}
        blobUrl={previewState?.blobUrl || null}
        onClose={() => setPreviewState(null)}
        onDownload={handleDownloadNote}
      />

      <LegalModal type={legalDoc} onClose={() => setLegalDoc(null)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md border ${
            toast.tone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
              : 'bg-rose-950/90 border-rose-500/40 text-rose-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotesHubShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
