import type { AccentColor } from '../types';

export const DEPARTMENT_ACCENTS: Record<
  AccentColor,
  {
    topBar: string;
    iconBg: string;
    iconText: string;
    hoverBorder: string;
    activeBg: string;
  }
> = {
  violet: {
    topBar: 'from-violet-500 to-fuchsia-500',
    iconBg: 'bg-violet-500/15 dark:bg-violet-500/20',
    iconText: 'text-violet-600 dark:text-violet-300',
    hoverBorder: 'hover:border-violet-400/60 dark:hover:border-violet-500/50',
    activeBg: 'bg-violet-600 text-white',
  },
  cyan: {
    topBar: 'from-cyan-500 to-sky-500',
    iconBg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    iconText: 'text-cyan-700 dark:text-cyan-300',
    hoverBorder: 'hover:border-cyan-400/60 dark:hover:border-cyan-500/50',
    activeBg: 'bg-cyan-600 text-white',
  },
  blue: {
    topBar: 'from-blue-500 to-indigo-500',
    iconBg: 'bg-blue-500/15 dark:bg-blue-500/20',
    iconText: 'text-blue-600 dark:text-blue-300',
    hoverBorder: 'hover:border-blue-400/60 dark:hover:border-blue-500/50',
    activeBg: 'bg-blue-600 text-white',
  },
  emerald: {
    topBar: 'from-emerald-500 to-teal-500',
    iconBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    iconText: 'text-emerald-700 dark:text-emerald-300',
    hoverBorder: 'hover:border-emerald-400/60 dark:hover:border-emerald-500/50',
    activeBg: 'bg-emerald-600 text-white',
  },
  amber: {
    topBar: 'from-amber-500 to-orange-500',
    iconBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    iconText: 'text-amber-700 dark:text-amber-300',
    hoverBorder: 'hover:border-amber-400/60 dark:hover:border-amber-500/50',
    activeBg: 'bg-amber-600 text-white',
  },
  pink: {
    topBar: 'from-pink-500 to-rose-500',
    iconBg: 'bg-pink-500/15 dark:bg-pink-500/20',
    iconText: 'text-pink-600 dark:text-pink-300',
    hoverBorder: 'hover:border-pink-400/60 dark:hover:border-pink-500/50',
    activeBg: 'bg-pink-600 text-white',
  },
};
