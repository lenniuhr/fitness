// The colours the user can choose from in Settings. Each palette has one colour
// for everything that is alive: ticked sets, the next set, the timer, progress
// and the trained muscles. The greys lean slightly towards it. Delete stays
// red and the ranks keep their own colours in all of them.

import { signal } from '@preact/signals';
import type { PaletteId } from '../core/types';
import { tintPictures } from './tint';

interface Palette {
  name: string;
  accent: string;
  /** The tick on the accent. */
  ink: string;
  /** The part of the level that comes from regular training, not from strength. */
  buff: string;
  danger: string;
  bg: string;
  surface: string;
  surface2: string;
  line: string;
  muted: string;
  /** Outline of an empty check. */
  ctl: string;
}

export const PALETTES: Record<PaletteId, Palette> = {
  green: { name: 'Green', accent: '#34d17b', ink: '#04170c', buff: '#c9f7dd', danger: '#ff5a5f', bg: '#0a0d0c', surface: '#121614', surface2: '#1a201d', line: '#252c28', muted: '#8f9a94', ctl: '#68736d' },
  blue: { name: 'Blue', accent: '#4c9dff', ink: '#041022', buff: '#cfe4ff', danger: '#ff5a5f', bg: '#0a0c11', surface: '#11151c', surface2: '#191e28', line: '#232a36', muted: '#8b95a6', ctl: '#667083' },
  volt: { name: 'Volt', accent: '#cdf23a', ink: '#171c02', buff: '#f1fcc8', danger: '#ff5a5f', bg: '#0c0c0b', surface: '#141413', surface2: '#1d1d1b', line: '#292926', muted: '#97978f', ctl: '#6f6f68' },
  // A red further from orange than the one of the others.
  orange: { name: 'Orange', accent: '#ff8a2b', ink: '#1f0d00', buff: '#ffe0c4', danger: '#ff4f6a', bg: '#0e0c0b', surface: '#171412', surface2: '#211c19', line: '#2e2723', muted: '#9c928b', ctl: '#756b64' },
  violet: { name: 'Violet', accent: '#a084ff', ink: '#0e0626', buff: '#e2d9ff', danger: '#ff5a5f', bg: '#0c0b11', surface: '#15131c', surface2: '#1e1b28', line: '#2a2636', muted: '#948fa6', ctl: '#6f6a82' },
  // The accent is as light as a colour can be, so the buff is darker instead of lighter.
  white: { name: 'White', accent: '#f2f2f5', ink: '#0b0b0d', buff: '#9b9ba6', danger: '#ff5a5f', bg: '#0b0b0d', surface: '#131316', surface2: '#1c1c20', line: '#27272c', muted: '#8f8f99', ctl: '#6a6a73' },
  magenta: { name: 'Magenta', accent: '#ff2e88', ink: '#22020f', buff: '#ffd3e4', danger: '#ff5a5f', bg: '#0b0b0f', surface: '#131318', surface2: '#1b1b22', line: '#24242c', muted: '#8d8d99', ctl: '#686870' },
};

/** `#rrggbb` with an opacity from 0 to 1. */
const withAlpha = (hex: string, alpha: number) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0');

/** Sets the colours the stylesheet uses. */
export function setColours(id: PaletteId) {
  const p = PALETTES[id];
  const vars: Record<string, string> = {
    '--accent': p.accent,
    '--accent-soft': withAlpha(p.accent, 0.14),
    '--accent-row': withAlpha(p.accent, 0.24),
    '--accent-mid': withAlpha(p.accent, 0.5),
    '--accent-ink': p.ink,
    '--buff': p.buff,
    '--danger': p.danger,
    '--bg': p.bg,
    '--surface': p.surface,
    '--surface-2': p.surface2,
    '--line': p.line,
    '--muted': p.muted,
    '--ctl': p.ctl,
  };
  for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.bg);
}

/** True once the first palette is complete, pictures included; until then the app shows no screen. */
export const paletteReady = signal(false);

/** Switches the whole app to a palette. */
export async function applyPalette(id: PaletteId): Promise<void> {
  setColours(id);
  try {
    await tintPictures(PALETTES[id].accent);
  } finally {
    // Pictures in the wrong colour are no reason to keep the app closed.
    paletteReady.value = true;
  }
}
