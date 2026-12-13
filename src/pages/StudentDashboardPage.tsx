import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  LogOut,
  Mail,
  Save,
  Search,
  User,
} from 'lucide-react';
import type { Department, DownloadLog, NoteRecord, PageRoute } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  subscribeStudentDownloads,
} from '../lib/firestoreService';
import { serverFetchStudentDownloads } from '../lib/fileApi';
import { formatFileSize, formatTimestampDate } from '../utils/academicUtils';

interface StudentDashboardPageProps {
  departments: Department[];
  notes: NoteRecord[];
  onNavigate: (page: PageRoute) => void;
  onSelectDepartment: (deptId: string, semester?: number | 'all') => void;
  onDownloadNote: (note: NoteRecord) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const StudentDashboardPage: React.FC<StudentDashboardPageProps> = ({
  departments,
  notes,
  onNavigate,
  onSelectDepartment,
  onDownloadNote,
  onOpenAuth,
}) => {
  const { firebaseUser, profile, authSource, isVerified, saveOwnProfile, logout } = useAuth();
  const [search, setSearch] = useState('');
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editSemester, setEditSemester] = useState(1);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setEditName(profile.fullName || '');
      setEditPhone(profile.phone || '');
      setEditDeptId(profile.departmentId || departments[0]?.id || 'bsc-aiml');
      setEditSemester(profile.semester || 1);
    }
  }, [profile, departments]);

  useEffect(() => {
    if (!isVerified) return;
    if (authSource === 'server') {
      void serverFetchStudentDownloads().then(setDownloads);
      return;
    }
    if (!firebaseUser) return;
    return subscribeStudentDownloads(firebaseUser.uid, setDownloads);
  }, [firebaseUser, authSource, isVerified]);

  const currentDepartment = useMemo(
    () => departments.find((d) => d.id === profile?.departmentId) || null,
    [departments, profile]
  );

  const recommendedNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (!q) return true;
        return `${n.title} ${n.subject} ${n.departmentName}`.toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [notes, search]);

  if (!isVerified) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl glass-surface-elevated p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Student Dashboard Requires Sign-In
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Log in or register a verified student account to access your personalized dashboard, study materials, and downloads.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              Register
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (editName.trim().length < 2) {
      setProfileMsg({ type: 'error', text: 'Full name must be at least 2 characters.' });
      return;
    }
    setSavingProfile(true);
    try {
      await saveOwnProfile({
        fullName: editName,
        phone: editPhone,
        departmentId: editDeptId,
        semester: editSemester,
      });
      setProfileMsg({ type: 'success', text: 'Your student profile has been updated.' });
    } catch {
      setProfileMsg({ type: 'error', text: 'Failed to update profile. Please try again.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const displayName = profile?.fullName || firebaseUser?.displayName || 'Student';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Welcome Banner */}
      <div className="rounded-3xl glass-surface-elevated p-7 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-400">
            Student Workspace · Marwari College, Ranchi
          </p>
          <h1 className="font-display text-3xl font-extrabold text-slate-950 dark:text-white">
            Welcome back, {displayName}!
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {profile?.email || firebaseUser?.email || profile?.phone} ·{' '}
            {currentDepartment?.name || 'Select your department'} · Semester {profile?.semester || 1}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Mail className="h-4 w-4" />
            Contact Admin
          </button>
          <button
            type="button"
            onClick={() => void logout().then(() => onNavigate('home'))}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600/15 px-4 py-2.5 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-600/25 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left: Profile & Quick Department Access */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl glass-surface p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <User className="h-5 w-5 text-cyan-500" />
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Your Profile
              </h2>
            </div>

            <div>
              <label htmlFor="stu-name" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                id="stu-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="stu-email" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Registered Email
              </label>
              <input
                id="stu-email"
                type="email"
                value={profile?.email || firebaseUser?.email || ''}
                disabled
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/40 px-3 py-2 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="stu-phone" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Phone Number
              </label>
              <input
                id="stu-phone"
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Optional phone number"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="stu-dept" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Department
                </label>
                <select
                  id="stu-dept"
                  value={editDeptId}
                  onChange={(e) => setEditDeptId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-sem" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Semester
                </label>
                <select
                  id="stu-sem"
                  value={editSemester}
                  onChange={(e) => setEditSemester(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {profileMsg && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                  profileMsg.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-200'
                }`}
              >
                {profileMsg.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>

          {/* Quick Access to Departments */}
          <div className="rounded-2xl glass-surface p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Quick Access to Departments
            </h2>
            <div className="space-y-1.5">
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => onSelectDepartment(dept.id, 'all')}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
                >
                  <span className="truncate font-medium">{dept.name}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-indigo-500 dark:text-cyan-400" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Search & Available Study Materials + Recent Downloads */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl glass-surface p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Available Study Materials
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Search notes or jump to your department&apos;s Semester {profile?.semester || 1} shelf.
                </p>
              </div>
              {currentDepartment && (
                <button
                  type="button"
                  onClick={() => onSelectDepartment(currentDepartment.id, profile?.semester || 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/25 whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  My Semester Notes
                </button>
              )}
            </div>

            <div className="relative">
              <label htmlFor="dash-search" className="sr-only">
                Search available study materials
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="dash-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes by title, subject, or department..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {recommendedNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No study materials match your current search yet.
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Need notes for a specific subject? Request them from the administrator via Contact Admin.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {recommendedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-slate-950 dark:text-white truncate">
                        {note.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {note.departmentName} · Semester {note.semester} · {note.subject} ·{' '}
                        <span className="font-mono-num">
                          {note.fileType} ({formatFileSize(note.fileSize)})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDownloadNote(note)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Student's Recent Download Activity */}
          <div className="rounded-2xl glass-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Your Recent Downloads
            </h2>
            {downloads.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Files you download from Explore Notes will be listed here for quick reference.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-sm">
                {downloads.slice(0, 6).map((dl) => (
                  <li key={dl.id} className="flex items-center justify-between gap-4 py-2.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {dl.noteTitle}
                    </span>
                    <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      {formatTimestampDate(dl.downloadedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
