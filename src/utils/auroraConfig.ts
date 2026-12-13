export type AuroraPresetId = 'northern' | 'prism' | 'oceanic' | 'solar';
export type AuroraMotionSpeed = 'still' | 'calm' | 'flowing' | 'vivid';
export type ThemeMode = 'dark' | 'light';

export interface AuroraSettings {
  enabled: boolean;
  preset: AuroraPresetId;
  darkIntensity: number; // 0 - 100
  lightIntensity: number; // 0 - 100
  motionSpeed: AuroraMotionSpeed;
}

export interface AuroraPalette {
  id: AuroraPresetId;
  label: string;
  description: string;
  swatch: string;
  dark: {
    canvasBase: string;
    ribbonPrimary: string;
    ribbonSecondary: string;
    ribbonAccent: string;
    horizonBloom: string;
    cardGlowColor: string;
    particleColors: [string, string, string, string];
  };
  light: {
    canvasBase: string;
    ribbonPrimary: string;
    ribbonSecondary: string;
    ribbonAccent: string;
    horizonBloom: string;
    cardGlowColor: string;
    particleColors: [string, string, string, string];
  };
}

export const AURORA_STORAGE_KEY = 'mcr_aurora_settings_v1';

export const DEFAULT_AURORA_SETTINGS: AuroraSettings = {
  enabled: true,
  preset: 'northern',
  darkIntensity: 75,
  lightIntensity: 62,
  motionSpeed: 'flowing',
};

export const AURORA_PALETTES: Record<AuroraPresetId, AuroraPalette> = {
  northern: {
    id: 'northern',
    label: 'Northern',
    description: 'Emerald, cyan & violet borealis',
    swatch: 'linear-gradient(135deg, #22d3ee 0%, #34d399 50%, #8b5cf6 100%)',
    dark: {
      canvasBase: '#050816',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(16,185,129,0.0) 0%, rgba(16,185,129,0.52) 26%, rgba(34,211,238,0.62) 54%, rgba(99,102,241,0.48) 80%, rgba(139,92,246,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(139,92,246,0.0) 0%, rgba(139,92,246,0.55) 32%, rgba(56,189,248,0.52) 64%, rgba(52,211,153,0.42) 86%, rgba(16,185,129,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(56,189,248,0.42) 0%, rgba(124,58,237,0.34) 48%, rgba(236,72,153,0.18) 76%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(34,211,238,0.36) 0%, rgba(99,102,241,0.22) 48%, transparent 100%)',
      cardGlowColor: 'rgba(56, 189, 248, 0.24)',
      particleColors: ['rgba(52,211,153,0.55)', 'rgba(34,211,238,0.55)', 'rgba(167,139,250,0.5)', 'rgba(96,165,250,0.5)'],
    },
    light: {
      canvasBase: '#f7faff',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(16,185,129,0.0) 0%, rgba(16,185,129,0.42) 24%, rgba(6,182,212,0.48) 52%, rgba(99,102,241,0.42) 78%, rgba(139,92,246,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(124,58,237,0.0) 0%, rgba(139,92,246,0.38) 30%, rgba(14,165,233,0.42) 62%, rgba(20,184,166,0.36) 86%, rgba(16,185,129,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(14,165,233,0.34) 0%, rgba(139,92,246,0.28) 52%, rgba(236,72,153,0.18) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 85% 48% at 50% 0%, rgba(56,189,248,0.34) 0%, rgba(129,140,248,0.24) 50%, transparent 100%)',
      cardGlowColor: 'rgba(79, 70, 229, 0.16)',
      particleColors: ['rgba(16,185,129,0.45)', 'rgba(14,165,233,0.45)', 'rgba(124,58,237,0.4)', 'rgba(59,130,246,0.4)'],
    },
  },
  prism: {
    id: 'prism',
    label: 'Prism',
    description: 'Violet, magenta & electric cyan',
    swatch: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 52%, #06b6d4 100%)',
    dark: {
      canvasBase: '#060718',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(236,72,153,0.0) 0%, rgba(236,72,153,0.52) 25%, rgba(139,92,246,0.62) 55%, rgba(6,182,212,0.52) 82%, rgba(6,182,212,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(34,211,238,0.0) 0%, rgba(59,130,246,0.52) 32%, rgba(168,85,247,0.58) 64%, rgba(244,114,182,0.46) 86%, rgba(244,114,182,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(192,132,252,0.42) 0%, rgba(236,72,153,0.32) 48%, rgba(34,211,238,0.24) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(168,85,247,0.38) 0%, rgba(236,72,153,0.24) 48%, transparent 100%)',
      cardGlowColor: 'rgba(192, 132, 252, 0.25)',
      particleColors: ['rgba(244,114,182,0.55)', 'rgba(167,139,250,0.55)', 'rgba(34,211,238,0.5)', 'rgba(129,140,248,0.5)'],
    },
    light: {
      canvasBase: '#faf8ff',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(236,72,153,0.0) 0%, rgba(236,72,153,0.38) 25%, rgba(139,92,246,0.44) 55%, rgba(6,182,212,0.42) 82%, rgba(6,182,212,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(6,182,212,0.0) 0%, rgba(59,130,246,0.38) 32%, rgba(168,85,247,0.42) 64%, rgba(244,114,182,0.36) 86%, rgba(244,114,182,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(168,85,247,0.32) 0%, rgba(236,72,153,0.24) 52%, rgba(6,182,212,0.22) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 85% 48% at 50% 0%, rgba(168,85,247,0.32) 0%, rgba(244,114,182,0.22) 50%, transparent 100%)',
      cardGlowColor: 'rgba(168, 85, 247, 0.16)',
      particleColors: ['rgba(236,72,153,0.42)', 'rgba(139,92,246,0.42)', 'rgba(6,182,212,0.42)', 'rgba(99,102,241,0.4)'],
    },
  },
  oceanic: {
    id: 'oceanic',
    label: 'Oceanic',
    description: 'Deep azure, sky & mint mist',
    swatch: 'linear-gradient(135deg, #2563eb 0%, #0ea5e9 52%, #14b8a6 100%)',
    dark: {
      canvasBase: '#040917',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(37,99,235,0.0) 0%, rgba(37,99,235,0.56) 26%, rgba(14,165,233,0.62) 56%, rgba(20,184,166,0.48) 82%, rgba(20,184,166,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(20,184,166,0.0) 0%, rgba(6,182,212,0.52) 32%, rgba(59,130,246,0.52) 64%, rgba(99,102,241,0.42) 86%, rgba(99,102,241,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(14,165,233,0.44) 0%, rgba(20,184,166,0.3) 50%, rgba(37,99,235,0.24) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(14,165,233,0.38) 0%, rgba(37,99,235,0.24) 48%, transparent 100%)',
      cardGlowColor: 'rgba(14, 165, 233, 0.24)',
      particleColors: ['rgba(56,189,248,0.55)', 'rgba(45,212,191,0.55)', 'rgba(96,165,250,0.5)', 'rgba(129,140,248,0.45)'],
    },
    light: {
      canvasBase: '#f6fbff',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(37,99,235,0.0) 0%, rgba(59,130,246,0.42) 26%, rgba(14,165,233,0.48) 56%, rgba(20,184,166,0.4) 82%, rgba(20,184,166,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(20,184,166,0.0) 0%, rgba(6,182,212,0.38) 32%, rgba(59,130,246,0.4) 64%, rgba(99,102,241,0.34) 86%, rgba(99,102,241,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(14,165,233,0.34) 0%, rgba(20,184,166,0.24) 52%, rgba(59,130,246,0.22) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 85% 48% at 50% 0%, rgba(14,165,233,0.34) 0%, rgba(59,130,246,0.22) 50%, transparent 100%)',
      cardGlowColor: 'rgba(14, 165, 233, 0.16)',
      particleColors: ['rgba(14,165,233,0.45)', 'rgba(20,184,166,0.45)', 'rgba(37,99,235,0.4)', 'rgba(99,102,241,0.38)'],
    },
  },
  solar: {
    id: 'solar',
    label: 'Solar',
    description: 'Amber, coral rose & dusk indigo',
    swatch: 'linear-gradient(135deg, #f59e0b 0%, #f43f5e 52%, #6366f1 100%)',
    dark: {
      canvasBase: '#0a0714',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(245,158,11,0.0) 0%, rgba(245,158,11,0.46) 25%, rgba(244,63,94,0.52) 54%, rgba(99,102,241,0.5) 82%, rgba(99,102,241,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(99,102,241,0.0) 0%, rgba(139,92,246,0.5) 32%, rgba(251,113,133,0.48) 64%, rgba(251,191,36,0.4) 86%, rgba(251,191,36,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(251,146,60,0.38) 0%, rgba(244,63,94,0.3) 48%, rgba(99,102,241,0.26) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(251,146,60,0.34) 0%, rgba(244,63,94,0.22) 48%, transparent 100%)',
      cardGlowColor: 'rgba(251, 146, 60, 0.24)',
      particleColors: ['rgba(251,191,36,0.52)', 'rgba(251,113,133,0.52)', 'rgba(129,140,248,0.5)', 'rgba(251,146,60,0.5)'],
    },
    light: {
      canvasBase: '#fffaf7',
      ribbonPrimary:
        'linear-gradient(115deg, rgba(245,158,11,0.0) 0%, rgba(245,158,11,0.38) 25%, rgba(244,63,94,0.38) 54%, rgba(99,102,241,0.38) 82%, rgba(99,102,241,0.0) 100%)',
      ribbonSecondary:
        'linear-gradient(245deg, rgba(99,102,241,0.0) 0%, rgba(139,92,246,0.36) 32%, rgba(251,113,133,0.36) 64%, rgba(251,191,36,0.36) 86%, rgba(251,191,36,0.0) 100%)',
      ribbonAccent:
        'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(251,146,60,0.32) 0%, rgba(244,63,94,0.24) 52%, rgba(99,102,241,0.22) 78%, transparent 100%)',
      horizonBloom:
        'radial-gradient(ellipse 85% 48% at 50% 0%, rgba(251,146,60,0.32) 0%, rgba(244,63,94,0.2) 50%, transparent 100%)',
      cardGlowColor: 'rgba(244, 63, 94, 0.14)',
      particleColors: ['rgba(245,158,11,0.42)', 'rgba(244,63,94,0.42)', 'rgba(99,102,241,0.4)', 'rgba(249,115,22,0.4)'],
    },
  },
};

export const AURORA_PRESET_LIST: AuroraPalette[] = [
  AURORA_PALETTES.northern,
  AURORA_PALETTES.prism,
  AURORA_PALETTES.oceanic,
  AURORA_PALETTES.solar,
];

const MOTION_DURATION_SEC: Record<AuroraMotionSpeed, { primary: number; secondary: number; accent: number }> = {
  still: { primary: 0, secondary: 0, accent: 0 },
  calm: { primary: 26, secondary: 32, accent: 22 },
  flowing: { primary: 16, secondary: 21, accent: 14 },
  vivid: { primary: 10, secondary: 13, accent: 9 },
};

export function clampIntensity(value: number, fallback = 65): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function normalizeAuroraSettings(raw: unknown): AuroraSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AURORA_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const preset =
    typeof obj.preset === 'string' && obj.preset in AURORA_PALETTES
      ? (obj.preset as AuroraPresetId)
      : DEFAULT_AURORA_SETTINGS.preset;
  const motionSpeed =
    typeof obj.motionSpeed === 'string' && obj.motionSpeed in MOTION_DURATION_SEC
      ? (obj.motionSpeed as AuroraMotionSpeed)
      : DEFAULT_AURORA_SETTINGS.motionSpeed;

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_AURORA_SETTINGS.enabled,
    preset,
    darkIntensity: clampIntensity(
      typeof obj.darkIntensity === 'number' ? obj.darkIntensity : DEFAULT_AURORA_SETTINGS.darkIntensity,
      DEFAULT_AURORA_SETTINGS.darkIntensity
    ),
    lightIntensity: clampIntensity(
      typeof obj.lightIntensity === 'number' ? obj.lightIntensity : DEFAULT_AURORA_SETTINGS.lightIntensity,
      DEFAULT_AURORA_SETTINGS.lightIntensity
    ),
    motionSpeed,
  };
}

export function loadAuroraSettings(): AuroraSettings {
  try {
    const raw = localStorage.getItem(AURORA_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AURORA_SETTINGS };
    return normalizeAuroraSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AURORA_SETTINGS };
  }
}

export function getActiveIntensity(settings: AuroraSettings, theme: ThemeMode): number {
  return theme === 'dark' ? settings.darkIntensity : settings.lightIntensity;
}

export function updateIntensityForTheme(
  settings: AuroraSettings,
  theme: ThemeMode,
  nextValue: number
): AuroraSettings {
  const clamped = clampIntensity(nextValue, getActiveIntensity(settings, theme));
  if (theme === 'dark') {
    return { ...settings, darkIntensity: clamped };
  }
  return { ...settings, lightIntensity: clamped };
}

export interface ComputedAuroraStyle {
  palette: AuroraPalette['dark'];
  activeIntensity: number;
  ribbonOpacity: number;
  secondaryOpacity: number;
  accentOpacity: number;
  bloomOpacity: number;
  blurPx: number;
  durations: { primary: number; secondary: number; accent: number };
  isAnimated: boolean;
  blendMode: 'screen' | 'normal';
}

export function computeAuroraLayerStyle(
  settings: AuroraSettings,
  theme: ThemeMode
): ComputedAuroraStyle {
  const paletteDef = AURORA_PALETTES[settings.preset] || AURORA_PALETTES.northern;
  const palette = theme === 'dark' ? paletteDef.dark : paletteDef.light;
  const activeIntensity = getActiveIntensity(settings, theme);
  const scale = settings.enabled ? activeIntensity / 100 : 0;
  const durations = MOTION_DURATION_SEC[settings.motionSpeed] || MOTION_DURATION_SEC.flowing;

  // Carefully calibrated visibility curves:
  // Dark mode uses screen blending and lush glow; Light mode uses clean normal alpha layering
  // with crisp saturation so the aurora is distinctly visible on bright backgrounds without hurting text readability.
  const maxRibbon = theme === 'dark' ? 0.92 : 0.78;
  const maxSecondary = theme === 'dark' ? 0.82 : 0.68;
  const maxAccent = theme === 'dark' ? 0.72 : 0.62;
  const maxBloom = theme === 'dark' ? 0.86 : 0.74;

  const round3 = (n: number) => Math.round(n * 1000) / 1000;

  return {
    palette,
    activeIntensity,
    ribbonOpacity: round3(scale * maxRibbon),
    secondaryOpacity: round3(scale * maxSecondary),
    accentOpacity: round3(scale * maxAccent),
    bloomOpacity: round3(scale * maxBloom),
    blurPx: theme === 'dark' ? 68 : 74,
    durations,
    isAnimated: settings.enabled && settings.motionSpeed !== 'still' && activeIntensity > 0,
    blendMode: theme === 'dark' ? 'screen' : 'normal',
  };
}
