import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  Eye,
  FileText,
  Lock,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Department, NoteRecord, PageRoute, SubjectRecord } from '../types';
import {
  filterAndSortNotes,
  formatFileSize,
  formatTimestampDate,
} from '../utils/academicUtils';
import { useAuth } from '../context/AuthContext';

interface ExploreNotesPageProps {
  departments: Department[];
  subjects: SubjectRecord[];
  notes: NoteRecord[];
  selectedDepartmentId: string;
  selectedSemester: number | 'all';
  onChangeDepartment: (id: string) => void;
  onChangeSemester: (sem: number | 'all') => void;
  onDownloadNote: (note: NoteRecord) => void;
  onPreviewNote: (note: NoteRecord) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigate: (page: PageRoute) => void;
}

export const ExploreNotesPage: React.FC<ExploreNotesPageProps> = ({
  departments,
  subjects,
  notes,
  selectedDepartmentId,
  selectedSemester,
  onChangeDepartment,
  onChangeSemester,
  onDownloadNote,
  onPreviewNote,
  onOpenAuth,
  onNavigate,
}) => {
  const { isVerified, isAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'title'>('newest');

  const activeDepartment = useMemo(
    () => departments.find((d) => d.id === selectedDepartmentId) || null,
    [departments, selectedDepartmentId]
  );

  const availableSemesters = useMemo(() => {
    if (activeDepartment) return activeDepartment.semesters;
    return [1, 2, 3, 4, 5, 6];
  }, [activeDepartment]);

  const availableSubjects = useMemo(() => {
    const names = new Set<string>();
    for (const s of subjects) {
      if (selectedDepartmentId !== 'all' && s.departmentId !== selectedDepartmentId) continue;
      if (selectedSemester !== 'all' && s.semester !== selectedSemester) continue;
      names.add(s.name);
    }
    for (const n of notes) {
      if (selectedDepartmentId !== 'all' && n.departmentId !== selectedDepartmentId) continue;
      if (selectedSemester !== 'all' && n.semester !== selectedSemester) continue;
      names.add(n.subject);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [subjects, notes, selectedDepartmentId, selectedSemester]);

  const filteredNotes = useMemo(
    () =>
      filterAndSortNotes(notes, {
        search,
        departmentId: selectedDepartmentId,
        semester: selectedSemester,
        subject: selectedSubject,
        sortBy,
      }),
    [notes, search, selectedDepartmentId, selectedSemester, selectedSubject, sortBy]
  );

  const canPreview = (fileType: string) =>
    fileType === 'PDF' || fileType === 'JPG' || fileType === 'PNG' || fileType === 'TXT';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header & Structured Path Breadcrumb */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => {
              onChangeDepartment('all');
              onChangeSemester('all');
              setSelectedSubject('all');
            }}
            className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
          >
            All Departments
          </button>
          {activeDepartment && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <button
                type="button"
                onClick={() => {
                  onChangeSemester('all');
                  setSelectedSubject('all');
                }}
                className="text-indigo-600 dark:text-cyan-400 hover:underline"
              >
                {activeDepartment.name}
              </button>
            </>
          )}
          {selectedSemester !== 'all' && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <button
                type="button"
                onClick={() => setSelectedSubject('all')}
                className="text-indigo-600 dark:text-cyan-400 hover:underline"
              >
                Semester {selectedSemester}
              </button>
            </>
          )}
          {selectedSubject !== 'all' && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="text-slate-900 dark:text-white">{selectedSubject}</span>
            </>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Explore Study Notes
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Navigate smoothly: Department → Semester → Subject → Notes → Download.
            </p>
          </div>
          {!isVerified && (
            <div className="flex items-center gap-3 rounded-xl glass-surface px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200">
              <Lock className="h-4 w-4 text-amber-500 shrink-0" />
              <span>Sign in to download protected study materials.</span>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
              >
                Login
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Filter Bar */}
      <div className="rounded-2xl glass-surface-elevated p-5 space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5 relative">
            <label htmlFor="notes-search" className="sr-only">
              Search notes by title or subject
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="notes-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by note title, subject, or file type..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-dept" className="sr-only">
              Filter by Department
            </label>
            <select
              id="filter-dept"
              value={selectedDepartmentId}
              onChange={(e) => {
                onChangeDepartment(e.target.value);
                setSelectedSubject('all');
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-subject" className="sr-only">
              Filter by Subject
            </label>
            <select
              id="filter-subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-sort" className="sr-only">
              Sort notes
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'popular' | 'title')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="popular">Sort: Most Downloaded</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
          </div>
        </div>

        {/* Interactive Semester Segmented Control */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 dark:border-slate-800/80 pt-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-2">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Semester:
          </span>
          <button
            type="button"
            onClick={() => {
              onChangeSemester('all');
              setSelectedSubject('all');
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedSemester === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            All
          </button>
          {availableSemesters.map((sem) => (
            <button
              key={sem}
              type="button"
              onClick={() => {
                onChangeSemester(sem);
                setSelectedSubject('all');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold font-mono-num transition-colors ${
                selectedSemester === sem
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Sem {sem}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono-num">
          Showing {filteredNotes.length} {filteredNotes.length === 1 ? 'resource' : 'resources'}
        </span>
        {(selectedDepartmentId !== 'all' || selectedSemester !== 'all' || selectedSubject !== 'all' || search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              onChangeDepartment('all');
              onChangeSemester('all');
              setSelectedSubject('all');
            }}
            className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Notes Grid or Clean Empty State */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl glass-surface p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-cyan-400">
            <FileText className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            {notes.length === 0
              ? 'No Notes Uploaded Yet'
              : 'No Matching Notes Found'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {notes.length === 0
              ? 'Authorized administrators can upload PDF, DOCX, PPTX, XLSX, TXT, JPG, PNG, and ZIP study materials through the Admin Dashboard.'
              : 'Try adjusting your department, semester, subject, or search query—or request this study material from the administrator.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Request Missing Notes
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin-dashboard')}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Upload in Admin Dashboard
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="flex flex-col justify-between rounded-2xl glass-surface p-6 transition-all hover:border-cyan-400/50"
            >
              <div>
                <p className="text-xs font-medium text-indigo-600 dark:text-cyan-400">
                  {note.departmentName} · Semester {note.semester}
                </p>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-950 dark:text-white">
                  {note.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Subject: {note.subject}
                </p>
                {note.description && (
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                    {note.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  <span>{note.fileType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatFileSize(note.fileSize)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTimestampDate(note.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{note.downloadCount} downloads</span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-200/70 dark:border-slate-800/80 pt-4">
                {canPreview(note.fileType) && (
                  <button
                    type="button"
                    onClick={() => onPreviewNote(note)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDownloadNote(note)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-3 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all"
                >
                  {isVerified ? (
                    <Download className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  {isVerified ? 'Download' : 'Login to Download'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
