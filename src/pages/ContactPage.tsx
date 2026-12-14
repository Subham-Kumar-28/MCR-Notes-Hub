import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Globe, Linkedin, Lock, Mail, MessageSquare, Send } from 'lucide-react';
import type { PublicServerConfig } from '../types';
import { submitPrivateFeedback } from '../lib/firestoreService';
import { serverSubmitPrivateFeedback } from '../lib/fileApi';
import { validateEmailAddress } from '../utils/academicUtils';
import { useAuth } from '../context/AuthContext';
import { ADMIN_PORTFOLIO_URL } from '../components/Footer';

interface ContactPageProps {
  serverConfig: PublicServerConfig;
}

export const ContactPage: React.FC<ContactPageProps> = ({ serverConfig }) => {
  const { profile, firebaseUser } = useAuth();
  const [studentName, setStudentName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || firebaseUser?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [emailNoteOpen, setEmailNoteOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (studentName.trim().length < 2) {
      setStatus({ type: 'error', text: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!validateEmailAddress(email)) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (subject.trim().length < 2) {
      setStatus({ type: 'error', text: 'Please enter a subject for your message.' });
      return;
    }
    if (message.trim().length < 5) {
      setStatus({ type: 'error', text: 'Please enter a message with at least 5 characters.' });
      return;
    }

    setSubmitting(true);
    try {
      await serverSubmitPrivateFeedback({
        studentName,
        email,
        subject,
        message,
      });
      void submitPrivateFeedback({
        studentName,
        email,
        subject,
        message,
      }).catch(() => undefined);
      setSubject('');
      setMessage('');
      setStatus({
        type: 'success',
        text: 'Your message has been securely delivered to the administrator. Thank you for helping improve MCR Notes Hub.',
      });
    } catch {
      setStatus({
        type: 'error',
        text: 'Unable to send your message right now. Please try again in a moment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
          Contact &amp; Suggestions
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Reach the MCR Notes Hub Team
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Submit suggestions, report missing semester notes, flag technical problems, or request new features. Every message is stored securely and visible strictly to authorized administrators.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Main Suggestions Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-3xl glass-surface-elevated p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
              <MessageSquare className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Send a Private Suggestion
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Only authorized administrators can view submitted feedback.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Student Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                required
              />
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-subject"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Subject
            </label>
            <input
              id="contact-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Missing notes request, bug report, or feature idea"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
              required
            />
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include department, semester, and subject details if requesting study materials..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
              required
            />
          </div>

          {status && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${
                status.type === 'success'
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/15 text-rose-800 dark:text-rose-200'
              }`}
            >
              {status.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />}
              <span>{status.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-6 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60 transition-all"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Submit Suggestion'}
          </button>
        </form>

        {/* Direct Email Admin & Privacy Assurance */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl glass-surface p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                <Mail className="h-5 w-5" />
              </span>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Contact Admin via Email
              </h2>
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Need to email the administrator directly about study notes or account support? Use the button below to launch your default email client.
            </p>

            {serverConfig.adminContactEmail ? (
              <a
                href={`mailto:${serverConfig.adminContactEmail}?subject=${encodeURIComponent(
                  'MCR Notes Hub Inquiry'
                )}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                <Mail className="h-4 w-4" />
                Contact Admin ({serverConfig.adminContactEmail})
              </a>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setEmailNoteOpen((prev) => !prev)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Mail className="h-4 w-4" />
                  Contact Admin
                </button>
                {emailNoteOpen && (
                  <p className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                    The direct email address has not been configured yet. Administrators can set the{' '}
                    <code className="font-mono-num">ADMIN_CONTACT_EMAIL</code> environment variable in Settings → Secrets to activate direct email links. Meanwhile, please submit your message using the private form on this page.
                  </p>
                )}
              </div>
            )}

            {/* Admin LinkedIn Profile Link */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
              {serverConfig.adminLinkedInUrl ? (
                <a
                  href={serverConfig.adminLinkedInUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="contact-linkedin-link"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-5 py-3 text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
                >
                  <Linkedin className="h-4 w-4" />
                  Connect on LinkedIn ({serverConfig.adminLinkedInHandle})
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </a>
              ) : (
                <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Linkedin className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>
                    Admin LinkedIn profile can be linked anytime from the Admin Dashboard or via{' '}
                    <code className="font-mono-num">ADMIN_LINKEDIN_URL</code>.
                  </span>
                </p>
              )}
              <a
                href={ADMIN_PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="contact-admin-portfolio-link"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-5 py-3 text-sm font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors"
              >
                <Globe className="h-4 w-4" />
                Admin&apos;s Portfolio
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
            </div>
          </div>

          <div className="rounded-2xl glass-surface p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-emerald-500" />
              Privacy Protection
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Submitted messages are protected by Firestore security rules that strictly deny read access to non-administrators. Your email address and feedback are never exposed publicly.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
