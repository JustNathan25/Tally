import type { CustomColors, ThemeMode } from '../types';
import { PALETTE_PRESETS } from '../types';

function hexToRgbTriplet(hex: string): string | null {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function getRelativeLuminance(hex: string): number {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return 0;
  const [r, g, b] = [0, 2, 4].map((idx) => {
    const v = parseInt(cleaned.slice(idx, idx + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function mixWithWhite(hex: string, ratio: number): string {
  const cleaned = hex.replace('#', '').trim();
  const r = Math.round(parseInt(cleaned.slice(0, 2), 16) * (1 - ratio) + 255 * ratio);
  const g = Math.round(parseInt(cleaned.slice(2, 4), 16) * (1 - ratio) + 255 * ratio);
  const b = Math.round(parseInt(cleaned.slice(4, 6), 16) * (1 - ratio) + 255 * ratio);
  return `${r} ${g} ${b}`;
}

export function applyThemeToDocument(themeMode: ThemeMode, customColors: CustomColors): void {
  const root = document.documentElement;
  const isDark = themeMode === 'dark';
  root.classList.toggle('dark', isDark);

  const isDefaultSage =
    customColors.primary.toUpperCase() === PALETTE_PRESETS.sage.colors.primary.toUpperCase() &&
    customColors.secondary.toUpperCase() === PALETTE_PRESETS.sage.colors.secondary.toUpperCase() &&
    customColors.tertiary.toUpperCase() === PALETTE_PRESETS.sage.colors.tertiary.toUpperCase();

  if (isDefaultSage) {
    // Let index.css light/dark tokens take full effect
    root.style.removeProperty('--c-primary');
    root.style.removeProperty('--c-on-primary');
    root.style.removeProperty('--c-primary-container');
    root.style.removeProperty('--c-secondary');
    root.style.removeProperty('--c-on-secondary');
    root.style.removeProperty('--c-tertiary');
    root.style.removeProperty('--c-on-tertiary');
    return;
  }

  const pRgb = hexToRgbTriplet(customColors.primary);
  const sRgb = hexToRgbTriplet(customColors.secondary);
  const tRgb = hexToRgbTriplet(customColors.tertiary);

  if (pRgb) {
    if (isDark) {
      // Lift dark primary slightly for crisp contrast on #111412
      root.style.setProperty('--c-primary', mixWithWhite(customColors.primary, 0.45));
      root.style.setProperty('--c-on-primary', '17 20 18');
      root.style.setProperty('--c-primary-container', mixWithWhite(customColors.primary, 0.58));
    } else {
      root.style.setProperty('--c-primary', pRgb);
      root.style.setProperty(
        '--c-on-primary',
        getRelativeLuminance(customColors.primary) > 0.45 ? '25 28 26' : '255 255 255',
      );
      root.style.setProperty('--c-primary-container', mixWithWhite(customColors.primary, 0.14));
    }
  }

  if (sRgb) {
    if (isDark) {
      root.style.setProperty('--c-secondary', mixWithWhite(customColors.secondary, 0.45));
      root.style.setProperty('--c-on-secondary', '17 20 18');
    } else {
      root.style.setProperty('--c-secondary', sRgb);
      root.style.setProperty(
        '--c-on-secondary',
        getRelativeLuminance(customColors.secondary) > 0.45 ? '25 28 26' : '255 255 255',
      );
    }
  }

  if (tRgb) {
    if (isDark) {
      root.style.setProperty('--c-tertiary', mixWithWhite(customColors.tertiary, 0.45));
      root.style.setProperty('--c-on-tertiary', '17 20 18');
    } else {
      root.style.setProperty('--c-tertiary', tRgb);
      root.style.setProperty(
        '--c-on-tertiary',
        getRelativeLuminance(customColors.tertiary) > 0.45 ? '25 28 26' : '255 255 255',
      );
    }
  }
}
