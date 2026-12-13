import React, { useEffect, useMemo } from 'react';
import {
  computeAuroraLayerStyle,
  type AuroraSettings,
  type ThemeMode,
} from '../utils/auroraConfig';

interface AmbientBackdropProps {
  theme: ThemeMode;
  settings: AuroraSettings;
}

const PARTICLES = [
  { top: '12%', left: '8%', size: 6, colorIndex: 0, delay: '0s' },
  { top: '24%', left: '88%', size: 8, colorIndex: 1, delay: '1.2s' },
  { top: '48%', left: '14%', size: 5, colorIndex: 2, delay: '2.1s' },
  { top: '62%', left: '82%', size: 7, colorIndex: 3, delay: '0.8s' },
  { top: '78%', left: '22%', size: 6, colorIndex: 0, delay: '1.8s' },
  { top: '34%', left: '52%', size: 5, colorIndex: 1, delay: '2.6s' },
] as const;

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({ theme, settings }) => {
  const computed = useMemo(
    () => computeAuroraLayerStyle(settings, theme),
    [settings, theme]
  );

  // Sync aurora card glow variable onto root so glassmorphism cards subtly match the active aurora palette
  useEffect(() => {
    const root = document.documentElement;
    if (settings.enabled && computed.activeIntensity > 0) {
      root.style.setProperty('--aurora-card-glow', computed.palette.cardGlowColor);
    } else {
      root.style.setProperty('--aurora-card-glow', 'transparent');
    }
  }, [settings.enabled, computed.activeIntensity, computed.palette.cardGlowColor]);

  const primaryAnimClass = computed.isAnimated ? 'animate-aurora-primary' : '';
  const secondaryAnimClass = computed.isAnimated ? 'animate-aurora-secondary' : '';
  const breathAnimClass = computed.isAnimated ? 'animate-aurora-breath' : '';

  return (
    <div
      aria-hidden="true"
      data-testid="aurora-backdrop"
      data-aurora-enabled={String(settings.enabled)}
      data-aurora-theme={theme}
      data-aurora-preset={settings.preset}
      data-aurora-intensity={String(computed.activeIntensity)}
      data-aurora-motion={settings.motionSpeed}
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
      style={{
        backgroundColor: computed.palette.canvasBase,
        ['--aurora-dur-primary' as string]: `${computed.durations.primary}s`,
        ['--aurora-dur-secondary' as string]: `${computed.durations.secondary}s`,
        ['--aurora-dur-accent' as string]: `${computed.durations.accent}s`,
      }}
    >
      {/* Top Horizon Aurora Bloom */}
      <div
        className={`absolute -top-24 left-1/2 -translate-x-1/2 h-[440px] w-[125vw] max-w-[1800px] transition-opacity duration-500 ${breathAnimClass}`}
        style={{
          backgroundImage: computed.palette.horizonBloom,
          opacity: computed.bloomOpacity,
          filter: `blur(${Math.round(computed.blurPx * 0.72)}px)`,
          mixBlendMode: computed.blendMode,
        }}
      />

      {/* Primary Diagonal Aurora Borealis Ribbon Curtain */}
      <div
        className={`absolute -top-[14%] -left-[18%] h-[520px] w-[145vw] rounded-[100%] transition-opacity duration-500 ${primaryAnimClass}`}
        style={{
          backgroundImage: computed.palette.ribbonPrimary,
          opacity: computed.ribbonOpacity,
          filter: `blur(${computed.blurPx}px)`,
          mixBlendMode: computed.blendMode,
          transform: computed.isAnimated ? undefined : 'rotate(-11deg)',
        }}
      />

      {/* Secondary Counter-Sweeping Aurora Ribbon Curtain */}
      <div
        className={`absolute top-[22%] -right-[20%] h-[480px] w-[135vw] rounded-[100%] transition-opacity duration-500 ${secondaryAnimClass}`}
        style={{
          backgroundImage: computed.palette.ribbonSecondary,
          opacity: computed.secondaryOpacity,
          filter: `blur(${computed.blurPx + 10}px)`,
          mixBlendMode: computed.blendMode,
          transform: computed.isAnimated ? undefined : 'rotate(12deg)',
        }}
      />

      {/* Lower Atmospheric Aurora Pool */}
      <div
        className={`absolute -bottom-[18%] left-[12%] h-[460px] w-[76vw] rounded-full transition-opacity duration-500 ${breathAnimClass}`}
        style={{
          backgroundImage: computed.palette.ribbonAccent,
          opacity: computed.accentOpacity,
          filter: `blur(${computed.blurPx + 14}px)`,
          mixBlendMode: computed.blendMode,
        }}
      />

      {/* Subtle architectural grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.032] dark:opacity-[0.055]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Lightweight compositor-animated floating light motes */}
      {settings.enabled && computed.activeIntensity > 10 && (
        <>
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className={`${computed.isAnimated ? 'animate-float-gentle' : ''} absolute rounded-full transition-opacity duration-500`}
              style={{
                top: p.top,
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: computed.palette.particleColors[p.colorIndex],
                opacity: Math.min(1, computed.activeIntensity / 100 + 0.15),
                animationDelay: p.delay,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
};
