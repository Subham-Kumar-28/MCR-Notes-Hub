import React from 'react';
import { Shield, FileText, X } from 'lucide-react';

interface LegalModalProps {
  type: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ type, onClose }) => {
  if (!type) return null;

  const isPrivacy = type === 'privacy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
    >
      <div className="relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl glass-surface-elevated p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close legal dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600/15 text-indigo-600 dark:text-cyan-400">
            {isPrivacy ? <Shield className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
          </span>
          <h2 id="legal-modal-title" className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
          </h2>
        </div>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {isPrivacy ? (
            <>
              <p>
                MCR Notes Hub collects only the information needed to provide organized academic access for students of Marwari College, Ranchi—specifically your name, email address, optional phone number, department, and semester.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Credential Security:</strong> Authentication is handled securely through Firebase Authentication. Passwords are never stored in plain text or exposed to administrators or frontend scripts.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Private Suggestions & Profile Isolation:</strong> Your personal profile details are accessible only to you and verified platform administrators. Messages submitted through the Suggestions form are strictly private and visible only to authorized administrators.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Download Logs:</strong> Download counts and authenticated download records are used solely to help administrators identify popular study resources and organize missing subjects.
              </p>
            </>
          ) : (
            <>
              <p>
                MCR Notes Hub is an independent, student-focused digital learning repository designed to organize semester-wise study materials, previous year question papers, and practical resources for students of Marwari College, Ranchi.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Independent Platform Notice:</strong> MCR Notes Hub makes no claim of official college approval, ownership, or institutional endorsement. For official circulars, examinations, and admissions, students must always refer to the official college website.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Permitted Academic Use:</strong> Notes and study documents hosted on this platform are provided for personal academic preparation and educational study. Only verified, logged-in students may download protected files.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">Account Conduct:</strong> Users agree to provide accurate registration information, respect file download limits, and report any incorrect or copyright-sensitive materials to the administrator via the Contact page.
              </p>
            </>
          )}
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
