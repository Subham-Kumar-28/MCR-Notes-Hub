import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  MapPin,
  Send,
} from 'lucide-react';
import type { Department, NoteRecord, PageRoute, TeacherProfile } from '../types';
import { DEPARTMENT_ACCENTS } from '../components/DepartmentTheme';
import {
  formatFileSize,
  formatTimestampDate,
  validateEmailAddress,
} from '../utils/academicUtils';
import { submitPrivateFeedback } from '../lib/firestoreService';
import { serverSubmitPrivateFeedback } from '../lib/fileApi';
import { useAuth } from '../context/AuthContext';
import { CAMPUS_PHOTOS } from '../data/campusPhotos';
import { CampusGalleryLightbox } from '../components/CampusGalleryLightbox';

interface HomePageProps {
  departments: Department[];
  dbDepartmentCount: number;
  notes: NoteRecord[];
  teachers: TeacherProfile[];
  onNavigate: (page: PageRoute) => void;
  onSelectDepartment: (departmentId: string) => void;
  onDownloadNote: (note: NoteRecord) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const HERO_IMAGE = '/src/assets/images/hero_academic_hub_1796109080533.jpg';

export const HomePage: React.FC<HomePageProps> = ({
  departments,
  dbDepartmentCount,
  notes,
  teachers,
  onNavigate,
  onSelectDepartment,
  onDownloadNote,
}) => {
  const { profile, firebaseUser, isAdmin } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedCampusIds, setFailedCampusIds] = useState<Record<string, boolean>>({});
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  // Quick Suggestions Form State
  const [sugName, setSugName] = useState(profile?.fullName || '');
  const [sugEmail, setSugEmail] = useState(profile?.email || firebaseUser?.email || '');
  const [sugSubject, setSugSubject] = useState('');
  const [sugMessage, setSugMessage] = useState('');
  const [sugSubmitting, setSugSubmitting] = useState(false);
  const [sugStatus, setSugStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const recentNotes = notes.slice(0, 6);
  const featuredTeachers = teachers.slice(0, 4);

  const handleSuggestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSugStatus(null);
    if (sugName.trim().length < 2) {
      setSugStatus({ type: 'error', text: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!validateEmailAddress(sugEmail)) {
      setSugStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (sugSubject.trim().length < 2) {
      setSugStatus({ type: 'error', text: 'Please provide a short subject for your suggestion.' });
      return;
    }
    if (sugMessage.trim().length < 5) {
      setSugStatus({ type: 'error', text: 'Please write a message of at least 5 characters.' });
      return;
    }

    setSugSubmitting(true);
    try {
      await serverSubmitPrivateFeedback({
        studentName: sugName,
        email: sugEmail,
        subject: sugSubject,
        message: sugMessage,
      });
      void submitPrivateFeedback({
        studentName: sugName,
        email: sugEmail,
        subject: sugSubject,
        message: sugMessage,
      }).catch(() => undefined);
      setSugSubject('');
      setSugMessage('');
      setSugStatus({
        type: 'success',
        text: 'Thank you! Your suggestion was sent privately to the MCR Notes Hub administrator.',
      });
    } catch {
      setSugStatus({
        type: 'error',
        text: 'Could not submit your suggestion right now. Please try again in a moment.',
      });
    } finally {
      setSugSubmitting(false);
    }
  };

  return (
    <div className="space-y-24 pb-8">
      {/* 1. HERO SECTION */}
      <section className="relative pt-10 sm:pt-16 lg:pt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-sm font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
                Marwari College, Ranchi · Learn Together. Share Knowledge. Build Your Future.
              </p>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
                Your College.{' '}
                <span className="bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-400 bg-clip-text text-transparent">
                  Your Notes.
                </span>{' '}
                Your Success.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                A student-first learning space for semester-wise notes, study resources, previous year question papers, practical files, and academic support.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 transition-all whitespace-nowrap"
                >
                  Explore Notes
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 px-6 py-3.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                >
                  How It Works
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-3 text-xs text-slate-500 dark:text-slate-400">
                <span>Semester-wise notes</span>
                <span aria-hidden="true">·</span>
                <span>Previous year papers</span>
                <span aria-hidden="true">·</span>
                <span>Practical files</span>
                <span aria-hidden="true">·</span>
                <span>Verified access</span>
              </div>
            </div>

            {/* Right Animated Educational Illustration */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl">
                <div
                  aria-hidden="true"
                  className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-violet-500/25 via-cyan-400/20 to-pink-500/20 blur-2xl"
                />
                <div className="relative overflow-hidden rounded-3xl glass-surface-elevated p-3 shadow-2xl">
                  <div className="animate-float-slow relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#070B19]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_IMAGE}
                        alt="Animated academic illustration featuring an open book, floating PDF study notes, and a graduation cap"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0B122C] via-[#131D45] to-[#070B19] p-8 text-center">
                        <GraduationCap className="h-16 w-16 text-cyan-400" />
                        <p className="mt-4 font-display text-lg font-bold text-white">
                          MCR Notes Hub
                        </p>
                        <p className="mt-1 text-xs text-slate-300">
                          Open Book · Study PDFs · Semester Resources
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Subtle unboxed caption strip inside hero visual */}
                  <div className="mt-3 flex items-center justify-between px-2 py-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Department → Semester → Subject → Download</span>
                    <span className="font-mono-num text-indigo-600 dark:text-cyan-400">
                      PDF · DOCX · PPTX · ZIP
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIVE DATABASE STATISTICS SECTION */}
      <section aria-label="Platform statistics" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl glass-surface p-6">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 to-indigo-500" />
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Total Departments
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                <Layers className="h-5 w-5" />
              </span>
            </div>
            <p
              data-testid="stat-departments"
              className="mt-4 font-display font-mono-num text-4xl font-bold text-slate-950 dark:text-white"
            >
              {dbDepartmentCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Active academic streams synced from database
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl glass-surface p-6">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-500" />
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Total Uploaded Notes
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                <FileText className="h-5 w-5" />
              </span>
            </div>
            <p
              data-testid="stat-notes"
              className="mt-4 font-display font-mono-num text-4xl font-bold text-slate-950 dark:text-white"
            >
              {notes.length}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Verified study notes, PYQs &amp; practical files
            </p>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS SECTION */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            How MCR Notes Hub Works
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Find your exact semester syllabus notes without digging through cluttered group chats.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01. Choose Your Department',
              text: 'Select your academic stream such as B.Sc. AI & ML, Computer Science, IT, Commerce, or Arts & Humanities.',
              accent: 'from-violet-500 to-indigo-500',
            },
            {
              step: '02. Filter Semester & Subject',
              text: 'Narrow down materials step by step from Department to Semester to Subject, or search directly by note title.',
              accent: 'from-cyan-500 to-blue-500',
            },
            {
              step: '03. Sign In & Download',
              text: 'Log in with Google, Gmail, or Phone OTP to preview PDFs and securely download study resources on any device.',
              accent: 'from-pink-500 to-orange-500',
            },
          ].map((item) => (
            <div key={item.step} className="relative overflow-hidden rounded-2xl glass-surface p-6">
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent}`} />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {item.step}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. DEPARTMENTS SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Explore by Department
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Organized academic tracks built around Marwari College, Ranchi streams.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('departments')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
          >
            View All Departments
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const accent = DEPARTMENT_ACCENTS[dept.accentColor] || DEPARTMENT_ACCENTS.violet;
            const deptNoteCount = notes.filter((n) => n.departmentId === dept.id).length;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => onSelectDepartment(dept.id)}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl glass-surface p-6 text-left transition-all duration-200 hover:-translate-y-1 ${accent.hoverBorder}`}
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.topBar}`} />
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent.iconBg} ${accent.iconText}`}
                    >
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                      {deptNoteCount} {deptNoteCount === 1 ? 'note' : 'notes'}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-slate-950 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-cyan-300 transition-colors">
                    {dept.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                    {dept.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800/80 pt-4 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono-num">
                    {dept.semesters.length} Semesters
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-cyan-400">
                    Browse Notes
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. RECENTLY UPLOADED NOTES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Recently Uploaded Notes
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Latest semester notes, practical files, and question papers added by administrators.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
          >
            Open Notes Explorer
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {recentNotes.length === 0 ? (
          <div className="mt-8 rounded-2xl glass-surface p-8 sm:p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              No Study Notes Uploaded Yet
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              We never display placeholder or fake notes. As soon as an authorized administrator uploads semester notes, previous year papers, or practical files, they will appear live here.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Request Notes for Your Subject
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-dashboard')}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Upload First Note
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recentNotes.map((note) => (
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
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Subject: {note.subject}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    <span>{note.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSize(note.fileSize)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestampDate(note.createdAt)}</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800/80 pt-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {note.downloadCount} downloads
                  </span>
                  <button
                    type="button"
                    onClick={() => onDownloadNote(note)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 6. ABOUT COLLEGE PREVIEW SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl glass-surface-elevated">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-3.5 sm:p-5 bg-slate-100/60 dark:bg-slate-900/50">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 h-full">
                {CAMPUS_PHOTOS.map((photo, index) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActivePhotoIndex(index)}
                    aria-label={`View campus photo: ${photo.title}`}
                    className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-900 text-left focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  >
                    {!failedCampusIds[photo.id] ? (
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedCampusIds((prev) => ({ ...prev, [photo.id]: true }))
                        }
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-indigo-950 to-slate-950 p-3 text-center">
                        <Building2 className="h-7 w-7 text-cyan-400" />
                        <p className="mt-1.5 text-[11px] font-semibold text-white">
                          {photo.shortLabel}
                        </p>
                      </div>
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent px-2.5 py-2 text-[11px] font-medium text-white">
                      {photo.shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-center space-y-5">
              <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
                About the Institution · 6 Real Campus Photos
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
                Marwari College, Ranchi
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                MCR Notes Hub is built specifically to help students of Marwari College, Ranchi organize semester-wise academic materials, study resources, and previous year question papers in one accessible place.
              </p>

              <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                <MapPin className="h-4 w-4 shrink-0 mt-1 text-cyan-500" />
                <span>
                  Marwari College, Near Swami Vivekanand Sarovar, Lake Road, Hindpiri, Ranchi, Jharkhand – 834001, India.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Marwari+College+Near+Swami+Vivekanand+Sarovar+Lake+Road+Hindpiri+Ranchi+Jharkhand+834001+India"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
                >
                  View on Google Maps
                  <ExternalLink className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('about-college')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  College Details
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. TEACHERS PREVIEW SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Our Teachers
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Verified faculty directory maintained by platform administrators.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
          >
            View Faculty Directory
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {featuredTeachers.length === 0 ? (
          <div className="mt-8 rounded-2xl glass-surface p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
              Verified Faculty Profiles Coming Soon
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              To ensure accuracy, MCR Notes Hub only displays verified teacher names and photographs added by the administrator from official college sources.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <a
                href="https://www.marwaricollegeranchi.ac.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Visit Official College Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-dashboard')}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
                >
                  Add Verified Teachers
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredTeachers.map((teacher) => (
              <div key={teacher.id} className="overflow-hidden rounded-2xl glass-surface p-5 text-center">
                <div className="mx-auto h-24 w-24 overflow-hidden rounded-2xl bg-slate-200 dark:bg-slate-800">
                  {teacher.photoUrl ? (
                    <img
                      src={teacher.photoUrl}
                      alt={teacher.fullName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-indigo-600 dark:text-cyan-400">
                      {teacher.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-950 dark:text-white">
                  {teacher.fullName}
                </h3>
                <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-cyan-400">
                  {teacher.designation}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {teacher.department}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 8. PRIVATE SUGGESTIONS SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl glass-surface-elevated p-7 sm:p-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
                Private Student Feedback
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
                Share Suggestions Privately with the Admin
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Need notes for a specific semester or subject, spotted a broken file, or want to suggest an improvement? Send a message directly to the administrator. All submissions are stored privately and are never displayed publicly.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('about-website')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 hover:underline pt-1"
              >
                Read Why We Created MCR Notes Hub
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSuggestionSubmit} className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="home-sug-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Student Name
                  </label>
                  <input
                    id="home-sug-name"
                    type="text"
                    value={sugName}
                    onChange={(e) => setSugName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="home-sug-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="home-sug-email"
                    type="email"
                    value={sugEmail}
                    onChange={(e) => setSugEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="home-sug-subject"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Subject
                </label>
                <input
                  id="home-sug-subject"
                  type="text"
                  value={sugSubject}
                  onChange={(e) => setSugSubject(e.target.value)}
                  placeholder="e.g., Request for B.Sc. CS Semester 3 DBMS Notes"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="home-sug-message"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="home-sug-message"
                  rows={3}
                  value={sugMessage}
                  onChange={(e) => setSugMessage(e.target.value)}
                  placeholder="Write your suggestion, missing note request, or technical feedback..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                  required
                />
              </div>

              {sugStatus && (
                <div
                  role="status"
                  className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${
                    sugStatus.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-500/15 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {sugStatus.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />}
                  <span>{sugStatus.text}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Private &amp; visible only to authorized administrators.
                </span>
                <button
                  type="submit"
                  disabled={sugSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap"
                >
                  <Send className="h-4 w-4" />
                  {sugSubmitting ? 'Sending...' : 'Send Suggestion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <CampusGalleryLightbox
        photos={CAMPUS_PHOTOS}
        activeIndex={activePhotoIndex}
        onClose={() => setActivePhotoIndex(null)}
        onChangeIndex={setActivePhotoIndex}
      />
    </div>
  );
};
