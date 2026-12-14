import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Compass, ExternalLink, Globe, ShieldCheck } from 'lucide-react';
import type { PageRoute } from '../types';
import { ADMIN_PORTFOLIO_URL } from '../components/Footer';

interface AboutWebsitePageProps {
  onNavigate: (page: PageRoute) => void;
}

const LIBRARY_IMAGE = '/src/assets/images/about_vision_library_1796109083319.jpg';

const STUDENT_BENEFITS = [
  {
    title: 'Find Notes by Department',
    desc: 'Every academic stream has its own organized directory so you never wade through unrelated subjects.',
  },
  {
    title: 'Access Semester-Wise Study Materials',
    desc: 'Browse clearly structured Semester 1 through Semester 6 folders tailored to your current syllabus.',
  },
  {
    title: 'Save Time Searching for Resources',
    desc: 'Stop scrolling through hundreds of expired chat links and scattered messaging groups before exams.',
  },
  {
    title: 'Download Academic Materials Easily',
    desc: 'Access PDFs, lecture slides, documents, spreadsheets, and practical ZIP archives with a single click.',
  },
  {
    title: 'Prepare Confidently for Examinations',
    desc: 'Keep class notes, previous year question papers, and practical reference files in one dependable library.',
  },
  {
    title: 'Discover Recently Uploaded Notes',
    desc: 'Stay updated with newly added study materials right from the homepage and your personal student dashboard.',
  },
  {
    title: 'Study Across Any Device',
    desc: 'Responsive access across laptops, tablets, and mobile phones lets you revise wherever you study.',
  },
];

export const AboutWebsitePage: React.FC<AboutWebsitePageProps> = ({ onNavigate }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-14">
      <div className="space-y-4">
        <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
          About MCR Notes Hub · Learn Together. Share Knowledge. Build Your Future.
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl">
          Built to Make Academic Study Materials Organized and Accessible
        </h1>
        <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
          MCR Notes Hub is a student-first digital study repository created to bring semester-wise notes, previous year question papers, practical files, and curated academic references into one clear, searchable home for students of Marwari College, Ranchi.
        </p>
      </div>

      {/* Editorial Feature Image */}
      <div className="overflow-hidden rounded-3xl glass-surface-elevated p-3">
        <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-900">
          {!imgFailed ? (
            <img
              src={LIBRARY_IMAGE}
              alt="Modern academic library study desks at twilight"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-indigo-950 to-slate-950">
              <BookOpen className="h-14 w-14 text-cyan-400" />
            </div>
          )}
        </div>
      </div>

      {/* Why We Created MCR Notes Hub */}
      <section className="rounded-3xl glass-surface p-7 sm:p-10 space-y-4">
        <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Why We Created MCR Notes Hub
        </h2>
        <div className="space-y-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Across every semester, students often face unnecessary difficulties finding complete lecture notes, previous year question papers, practical lab materials, and reliable unit-wise study resources when examinations approach.
          </p>
          <p>
            Too often, valuable academic materials end up scattered across dozens of messaging groups, temporary cloud folders, forwarded documents, and disconnected websites—making it frustrating for newcomers and returning students alike to locate what they need in time.
          </p>
          <p>
            MCR Notes Hub was designed to solve this everyday challenge by bringing academic study materials together into one clean, structured, department-and-semester organized platform where students can spend their energy learning rather than hunting for files.
          </p>
        </div>
      </section>

      {/* Why Students Should Use This Website */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Why Students Should Use This Website
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Every section of MCR Notes Hub is engineered around practical everyday student workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {STUDENT_BENEFITS.map((item) => (
            <div key={item.title} className="rounded-2xl glass-surface p-6 flex items-start gap-3.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-emerald-500" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Our Vision */}
      <section className="rounded-3xl glass-surface-elevated p-7 sm:p-10 space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
            <Compass className="h-6 w-6" />
          </span>
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Our Vision
          </h2>
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Our vision is to create a reliable, long-lasting digital learning platform that makes academic resources genuinely accessible, well-structured, and easy to discover for every student. By combining thoughtful organization, responsive design, and secure account protection, MCR Notes Hub strives to support collaborative academic growth across every semester and discipline.
        </p>
      </section>

      {/* Transparency & Independence Notice */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-6 flex items-start gap-3.5">
        <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5 text-indigo-600 dark:text-cyan-400" />
        <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
          <h3 className="font-display font-bold text-slate-900 dark:text-white">
            Independent Student Platform Notice
          </h3>
          <p className="leading-relaxed">
            MCR Notes Hub is an independent educational resource initiative built for students of Marwari College, Ranchi. It does not claim official college approval, administrative endorsement, or institutional affiliation. For official college notices, examination schedules, and admission updates, please visit the official Marwari College, Ranchi website.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white hover:brightness-110 transition-all"
        >
          Explore Notes
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="rounded-xl border border-slate-300 dark:border-slate-700 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          Send a Suggestion
        </button>
        <a
          href={ADMIN_PORTFOLIO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-6 py-3 text-sm font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors"
        >
          <Globe className="h-4 w-4" />
          Admin&apos;s Portfolio
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>
      </div>
    </div>
  );
};
