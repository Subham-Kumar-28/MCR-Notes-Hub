import React, { useEffect, useRef, useState } from 'react';
import { Moon, RotateCcw, Sparkles, Sun, X } from 'lucide-react';
import {
  AURORA_PRESET_LIST,
  DEFAULT_AURORA_SETTINGS,
  type AuroraMotionSpeed,
  type AuroraSettings,
  type ThemeMode,
} from '../utils/auroraConfig';

interface AuroraControlPopoverProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  settings: AuroraSettings;
  onChange: (next: AuroraSettings) => void;
}

const MOTION_OPTIONS: { id: AuroraMotionSpeed; label: string }[] = [
  { id: 'still', label: 'Still' },
  { id: 'calm', label: 'Calm' },
  { id: 'flowing', label: 'Flow' },
  { id: 'vivid', label: 'Vivid' },
];

export const AuroraControlPopover: React.FC<AuroraControlPopoverProps> = ({
  theme,
  onToggleTheme,
  settings,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activePreset = AURORA_PRESET_LIST.find((p) => p.id === settings.preset) || AURORA_PRESET_LIST[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Aurora glow settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Customize Aurora Glow (Dark & Light Theme)"
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
          open || settings.enabled
            ? 'border-indigo-300/80 dark:border-cyan-500/40 bg-indigo-50/80 dark:bg-cyan-500/10 text-indigo-700 dark:text-cyan-300 hover:bg-indigo-100/80 dark:hover:bg-cyan-500/20'
            : 'border-slate-200 dark:border-slate-700/80 bg-slate-100/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
        }`}
      >
        <Sparkles className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Aurora glow settings"
          className={`fixed sm:absolute right-3 sm:right-0 top-[70px] sm:top-12 z-50 w-[min(calc(100vw-24px),340px)] rounded-2xl p-4 sm:p-5 shadow-2xl border backdrop-blur-xl space-y-4 ${
            theme === 'dark'
              ? 'bg-[#0d152e]/95 border-slate-700/80 text-slate-100'
              : 'bg-white/95 border-slate-200 text-slate-900'
          }`}
        >
          {/* Header + Master Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="h-7 w-7 shrink-0 rounded-lg shadow-inner"
                style={{ background: activePreset.swatch }}
              />
              <div className="min-w-0">
                <h2
                  className={`font-display text-sm font-bold leading-tight ${
                    theme === 'dark' ? 'text-white' : 'text-slate-950'
                  }`}
                >
                  Aurora Glow
                </h2>
                <p
                  className={`text-[11px] truncate ${
                    theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Adjustable for dark &amp; light themes
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                aria-label="Toggle aurora glow"
                onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
                className={`relative inline-flex h-6 w-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  settings.enabled
                    ? 'bg-gradient-to-r from-indigo-600 to-cyan-500'
                    : theme === 'dark'
                      ? 'bg-slate-700'
                      : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-150 ${
                    settings.enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close aurora settings"
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  theme === 'dark'
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Theme Switch Bar */}
          <div
            className={`flex items-center justify-between rounded-xl p-1 ${
              theme === 'dark' ? 'bg-slate-900/90' : 'bg-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (theme !== 'dark') onToggleTheme();
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark Theme
            </button>
            <button
              type="button"
              onClick={() => {
                if (theme !== 'light') onToggleTheme();
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              Light Theme
            </button>
          </div>

          {/* Color Palette Presets */}
          <div className="space-y-2">
            <p
              className={`text-xs font-semibold ${
                theme === 'dark' ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              Aurora Palette
            </p>
            <div className="grid grid-cols-2 gap-2">
              {AURORA_PRESET_LIST.map((palette) => {
                const selected = settings.preset === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    disabled={!settings.enabled}
                    onClick={() => onChange({ ...settings, preset: palette.id })}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold disabled:opacity-50 ${
                      selected
                        ? theme === 'dark'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-indigo-500 bg-indigo-50 text-indigo-950'
                        : theme === 'dark'
                          ? 'border-slate-700/80 bg-slate-900/60 text-slate-200 hover:bg-slate-800/80'
                          : 'border-slate-200 bg-slate-50/90 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                      style={{ background: palette.swatch }}
                    />
                    <span className="truncate">{palette.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Independent Light & Dark Glow Sliders */}
          <div className="space-y-3">
            {/* Light Theme Slider */}
            <div
              className={`rounded-xl border p-2.5 ${
                theme === 'light'
                  ? 'border-indigo-300 bg-indigo-50/60'
                  : 'border-slate-800 bg-transparent'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="aurora-light-intensity"
                  className={`font-semibold ${
                    theme === 'dark' ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  Light Theme Glow {theme === 'light' ? '(Active)' : ''}
                </label>
                <span
                  className={`font-mono-num font-semibold ${
                    theme === 'dark' ? 'text-cyan-400' : 'text-indigo-600'
                  }`}
                >
                  {settings.lightIntensity}%
                </span>
              </div>
              <input
                id="aurora-light-intensity"
                type="range"
                min={0}
                max={100}
                step={1}
                disabled={!settings.enabled}
                value={settings.lightIntensity}
                onChange={(e) =>
                  onChange({ ...settings, lightIntensity: Number(e.target.value) })
                }
                className="w-full accent-indigo-600 dark:accent-cyan-400 cursor-pointer disabled:opacity-40"
              />
            </div>

            {/* Dark Theme Slider */}
            <div
              className={`rounded-xl border p-2.5 ${
                theme === 'dark'
                  ? 'border-cyan-500/40 bg-cyan-500/10'
                  : 'border-slate-200 bg-transparent'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="aurora-dark-intensity"
                  className={`font-semibold ${
                    theme === 'dark' ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  Dark Theme Glow {theme === 'dark' ? '(Active)' : ''}
                </label>
                <span
                  className={`font-mono-num font-semibold ${
                    theme === 'dark' ? 'text-cyan-400' : 'text-indigo-600'
                  }`}
                >
                  {settings.darkIntensity}%
                </span>
              </div>
              <input
                id="aurora-dark-intensity"
                type="range"
                min={0}
                max={100}
                step={1}
                disabled={!settings.enabled}
                value={settings.darkIntensity}
                onChange={(e) =>
                  onChange({ ...settings, darkIntensity: Number(e.target.value) })
                }
                className="w-full accent-indigo-600 dark:accent-cyan-400 cursor-pointer disabled:opacity-40"
              />
            </div>
          </div>

          {/* Motion Speed Control */}
          <div className="space-y-2">
            <p
              className={`text-xs font-semibold ${
                theme === 'dark' ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              Motion Speed
            </p>
            <div
              className={`grid grid-cols-4 gap-1 rounded-xl p-1 ${
                theme === 'dark' ? 'bg-slate-900/90' : 'bg-slate-100'
              }`}
            >
              {MOTION_OPTIONS.map((opt) => {
                const active = settings.motionSpeed === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!settings.enabled}
                    onClick={() => onChange({ ...settings, motionSpeed: opt.id })}
                    className={`rounded-lg py-1.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap ${
                      active
                        ? theme === 'dark'
                          ? 'bg-slate-800 text-cyan-300 shadow-sm'
                          : 'bg-white text-indigo-700 shadow-sm'
                        : theme === 'dark'
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Reset */}
          <div
            className={`flex items-center justify-between pt-2 border-t ${
              theme === 'dark' ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <span
              className={`text-[11px] ${
                theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Admin control · Applies site-wide
            </span>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_AURORA_SETTINGS })}
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                theme === 'dark'
                  ? 'text-slate-300 hover:text-cyan-400'
                  : 'text-slate-600 hover:text-indigo-600'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
