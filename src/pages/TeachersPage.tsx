import React, { useMemo, useState } from 'react';
import { ExternalLink, GraduationCap, Search, ShieldCheck } from 'lucide-react';
import type { Department, PageRoute, TeacherProfile } from '../types';
import { useAuth } from '../context/AuthContext';

interface TeachersPageProps {
  teachers: TeacherProfile[];
  departments: Department[];
  onNavigate: (page: PageRoute) => void;
}

export const TeachersPage: React.FC<TeachersPageProps> = ({
  teachers,
  onNavigate,
}) => {
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('Vocational');

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (selectedDept === 'Vocational') {
        if (!t.department.toLowerCase().includes('vocational')) return false;
      }
      if (q) {
        const hay = `${t.fullName} ${t.department} ${t.designation} ${t.bio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, search, selectedDept]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
            Faculty Directory · Marwari College, Ranchi
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Our Teachers
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Verified Vocational faculty profiles maintained directly by platform administrators using official college information.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin-dashboard')}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" />
            Manage Teachers in Admin
          </button>
        )}
      </div>

      {/* Search & Vocational Department Filter */}
      <div className="rounded-2xl glass-surface p-4 grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="md:col-span-7 relative">
          <label htmlFor="teachers-search" className="sr-only">
            Search teachers by name or designation
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="teachers-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Vocational faculty by name or designation..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div className="md:col-span-5">
          <label htmlFor="teachers-dept" className="sr-only">
            Filter faculty by department
          </label>
          <select
            id="teachers-dept"
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="Vocational">Vocational</option>
          </select>
        </div>
      </div>

      {filteredTeachers.length === 0 ? (
        <div className="rounded-3xl glass-surface p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
            {teachers.length === 0
              ? 'No Verified Vocational Faculty Profiles Published Yet'
              : 'No Vocational Teachers Match Your Search'}
          </h2>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {teachers.length === 0
              ? 'MCR Notes Hub strictly avoids fabricated teacher names or unrelated stock photos. Authorized administrators can add verified Vocational faculty names, designations, photographs, and biographies directly from the Admin Dashboard.'
              : 'Try clearing your search query to view all Vocational department faculty.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="https://www.marwaricollegeranchi.ac.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Official Marwari College Website
              <ExternalLink className="h-4 w-4" />
            </a>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin-dashboard')}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Add First Teacher Profile
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeachers.map((teacher) => (
            <article
              key={teacher.id}
              className="overflow-hidden rounded-2xl glass-surface p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-slate-200 dark:bg-slate-800">
                  {teacher.photoUrl ? (
                    <img
                      src={teacher.photoUrl}
                      alt={teacher.fullName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-indigo-600 dark:text-cyan-400">
                      {teacher.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white truncate">
                    {teacher.fullName}
                  </h2>
                  <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-400">
                    {teacher.designation}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {teacher.department}
                  </p>
                </div>
              </div>

              {teacher.bio && (
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-800/80 pt-3">
                  {teacher.bio}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
