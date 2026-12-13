import React, { useEffect, useState } from 'react';
import { Monitor, X } from 'lucide-react';
import { isMobileViewportOrAgent } from '../utils/academicUtils';

const SESSION_DISMISS_KEY = 'mcr_mobile_notice_dismissed_v1';

export const MobileNoticeModal: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = sessionStorage.getItem(SESSION_DISMISS_KEY) === 'true';
    if (dismissed) return;

    const checkMobile = () => {
      const mobile = isMobileViewportOrAgent(window.innerWidth, navigator.userAgent || '');
      if (mobile && sessionStorage.getItem(SESSION_DISMISS_KEY) !== 'true') {
        setVisible(true);
      } else if (!mobile) {
        setVisible(false);
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleClose = () => {
    sessionStorage.setItem(SESSION_DISMISS_KEY, 'true');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-notice-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-sm rounded-2xl glass-surface-elevated p-6 shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close important notice"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-md">
          <Monitor className="h-6 w-6" />
        </div>

        <h2
          id="mobile-notice-title"
          className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white"
        >
          Important Notice
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          If you have any problem to access notes then please switch on desktop site. Thank you!
        </p>

        <button
          type="button"
          onClick={handleClose}
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all"
        >
          Got It, Continue
        </button>
      </div>
    </div>
  );
};
