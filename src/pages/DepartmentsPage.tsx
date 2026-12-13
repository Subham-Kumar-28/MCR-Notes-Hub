import React from 'react';
import { ArrowRight, BookOpen, FolderOpen } from 'lucide-react';
import type { Department, NoteRecord } from '../types';
import { DEPARTMENT_ACCENTS } from '../components/DepartmentTheme';

interface DepartmentsPageProps {
  departments: Department[];
  notes: NoteRecord[];
  onExploreDepartmentSemester: (departmentId: string, semester: number | 'all') => void;
}

export const DepartmentsPage: React.FC<DepartmentsPageProps> = ({
  departments,
  notes,
  onExploreDepartmentSemester,
}) => {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
          Academic Streams · Marwari College, Ranchi
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Departments &amp; Semester Tracks
        </h1>
        <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Select your department or jump straight to a specific semester to view subject-wise notes, previous year question papers, and practical files.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {departments.map((dept) => {
          const accent = DEPARTMENT_ACCENTS[dept.accentColor] || DEPARTMENT_ACCENTS.violet;
          const deptNotes = notes.filter((n) => n.departmentId === dept.id);
          return (
            <div
              key={dept.id}
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl glass-surface p-6 sm:p-7"
            >
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.topBar}`} />
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accent.iconBg} ${accent.iconText}`}
                    >
                      <BookOpen className="h-6 w-6" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                        {dept.name}
                      </h2>
                      <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        {dept.shortCode} · {deptNotes.length} {deptNotes.length === 1 ? 'note' : 'notes'} uploaded
                      </p>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {dept.description}
                </p>

                <div className="mt-6">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                    Jump directly to a semester:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {dept.semesters.map((sem) => {
                      const count = deptNotes.filter((n) => n.semester === sem).length;
                      return (
                        <button
                          key={sem}
                          type="button"
                          onClick={() => onExploreDepartmentSemester(dept.id, sem)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/60 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-500 hover:text-indigo-600 dark:hover:text-cyan-300 transition-colors font-mono-num"
                        >
                          <span>Sem {sem}</span>
                          <span className="text-slate-400 dark:text-slate-500">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800/80 pt-4">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <FolderOpen className="h-3.5 w-3.5" />
                  All subjects &amp; PYQs
                </span>
                <button
                  type="button"
                  onClick={() => onExploreDepartmentSemester(dept.id, 'all')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  Open Department Notes
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
