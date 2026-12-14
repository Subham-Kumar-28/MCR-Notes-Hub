import React from 'react';
import { BookOpen, ExternalLink, Globe, Linkedin, Mail, MapPin } from 'lucide-react';
import type { PageRoute, PublicServerConfig } from '../types';

export const ADMIN_PORTFOLIO_URL = 'https://subham-kumar-portfolio.ai.studio';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
  serverConfig: PublicServerConfig;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenLegal, serverConfig }) => {
  return (
    <footer className="mt-24 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-[#050814]/85 backdrop-blur-lg">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white">
                <BookOpen className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                MCR Notes Hub
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Learn Together. Share Knowledge. Build Your Future. An organized digital study space built for students of Marwari College, Ranchi.
            </p>
            <p className="font-display text-sm font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
              Learn • Share • Grow
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Explore Notes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('departments')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Departments
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('teachers')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Our Teachers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about-website')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  About MCR Notes Hub
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about-college')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  About Marwari College
                </button>
              </li>
            </ul>
          </div>

          {/* College Address */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              College Location
            </h3>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <p className="flex items-start gap-2.5 leading-relaxed">
                <MapPin className="h-4 w-4 shrink-0 mt-1 text-cyan-500" />
                <span>
                  Marwari College, Near Swami Vivekanand Sarovar, Lake Road, Hindpiri, Ranchi, Jharkhand – 834001, India.
                </span>
              </p>
              <a
                href="https://www.marwaricollegeranchi.ac.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-indigo-600 dark:text-cyan-400 hover:underline"
              >
                Official College Website
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Contact & Legal */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Support & Legal
            </h3>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="block hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
              >
                Submit a Suggestion
              </button>
              {serverConfig.adminContactEmail ? (
                <a
                  href={`mailto:${serverConfig.adminContactEmail}`}
                  className="inline-flex items-center gap-2 text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="truncate">{serverConfig.adminContactEmail}</span>
                </a>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin contact email can be configured via <code className="font-mono-num">ADMIN_CONTACT_EMAIL</code>.
                </p>
              )}
              {serverConfig.adminLinkedInUrl ? (
                <a
                  href={serverConfig.adminLinkedInUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="footer-linkedin-link"
                  className="inline-flex items-center gap-2 font-medium text-sky-700 dark:text-sky-400 hover:underline"
                >
                  <Linkedin className="h-4 w-4 shrink-0" />
                  <span>LinkedIn ({serverConfig.adminLinkedInHandle})</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                </a>
              ) : (
                <p className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Linkedin className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>LinkedIn ID can be added in Admin Console</span>
                </p>
              )}
              <a
                href={ADMIN_PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="footer-admin-portfolio-link"
                className="inline-flex items-center gap-2 font-medium text-violet-700 dark:text-cyan-400 hover:underline"
              >
                <Globe className="h-4 w-4 shrink-0" />
                <span>Admin&apos;s Portfolio</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
              </a>
              <div className="pt-2 flex flex-col items-start gap-2">
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                >
                  Terms and Conditions
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-slate-200/80 dark:border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} MCR Notes Hub. Independent student learning platform for Marwari College, Ranchi students.</p>
          <p className="font-medium text-slate-600 dark:text-slate-300">Learn • Share • Grow</p>
        </div>
      </div>
    </footer>
  );
};
