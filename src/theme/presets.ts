// Built-in UI themes and category palettes.

import type { CategoryKey } from '../domain/categories';
import { retone, type TextPreference } from './color';

// ---------- UI themes ----------

export interface UiTokens {
  readonly bg: string;
  readonly surface: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly fieldBorder: string;
  readonly lineStrong: string;
  readonly highlight: string;
  readonly danger: string;
  readonly ok: string;
  readonly okBg: string;
  readonly backdrop: string;
  readonly shadow: string;
}

export const UI_THEME_KEYS = ['standard', 'solarized', 'soft'] as const;
export type UiThemeKey = (typeof UI_THEME_KEYS)[number];

export const UI_THEMES: Record<UiThemeKey, { label: string; light: UiTokens; dark: UiTokens }> = {
  standard: {
    label: '標準',
    light: {
      bg: '#f8fafc', surface: '#ffffff', ink: '#1f2937', muted: '#6b7280', line: '#e5e7eb',
      fieldBorder: '#cbd5e1', lineStrong: '#94a3b8', highlight: '#fefce8',
      danger: '#dc2626', ok: '#16a34a', okBg: '#f0fdf4',
      backdrop: 'rgb(15 23 42 / .45)', shadow: 'rgb(15 23 42 / .18)',
    },
    dark: {
      bg: '#0f172a', surface: '#1e293b', ink: '#e2e8f0', muted: '#94a3b8', line: '#334155',
      fieldBorder: '#475569', lineStrong: '#64748b', highlight: '#3b3416',
      danger: '#f87171', ok: '#4ade80', okBg: '#12321f',
      backdrop: 'rgb(0 0 0 / .6)', shadow: 'rgb(0 0 0 / .5)',
    },
  },
  // https://ethanschoonover.com/solarized/
  solarized: {
    label: 'Solarized',
    light: {
      bg: '#eee8d5', surface: '#fdf6e3', ink: '#586e75', muted: '#657b83', line: '#e6dfc8',
      fieldBorder: '#d3cbb3', lineStrong: '#93a1a1', highlight: '#f5ecc9',
      danger: '#dc322f', ok: '#859900', okBg: '#f1efcf',
      backdrop: 'rgb(0 43 54 / .45)', shadow: 'rgb(0 43 54 / .18)',
    },
    dark: {
      bg: '#002b36', surface: '#073642', ink: '#93a1a1', muted: '#839496', line: '#0e4452',
      fieldBorder: '#2a5561', lineStrong: '#586e75', highlight: '#2a3a1e',
      danger: '#dc322f', ok: '#859900', okBg: '#1c3a2a',
      backdrop: 'rgb(0 0 0 / .55)', shadow: 'rgb(0 0 0 / .45)',
    },
  },
  soft: {
    label: 'ソフト',
    light: {
      bg: '#f3f2ef', surface: '#faf9f7', ink: '#4b5260', muted: '#8a8f98', line: '#e8e6e1',
      fieldBorder: '#d9d6cf', lineStrong: '#b5b1a8', highlight: '#f7f1dc',
      danger: '#c0564f', ok: '#5f8f5f', okBg: '#eef3ea',
      backdrop: 'rgb(60 60 60 / .35)', shadow: 'rgb(60 60 60 / .12)',
    },
    dark: {
      bg: '#24272c', surface: '#2c3036', ink: '#c3c8cf', muted: '#8d939c', line: '#3a3f46',
      fieldBorder: '#4a5058', lineStrong: '#666c75', highlight: '#3a3828',
      danger: '#d98880', ok: '#8fbf8f', okBg: '#2f3a30',
      backdrop: 'rgb(0 0 0 / .5)', shadow: 'rgb(0 0 0 / .35)',
    },
  },
};

// ---------- Category palettes ----------

export type CategoryColors = Record<CategoryKey, string>;

/** The original five colors (also used by the logo and favicon). */
export const VIVID: CategoryColors = {
  asset: '#2563eb',
  liability: '#dc2626',
  equity: '#7c3aed',
  revenue: '#16a34a',
  expense: '#d97706',
};

const map = (colors: CategoryColors, f: (c: string) => string): CategoryColors => ({
  asset: f(colors.asset),
  liability: f(colors.liability),
  equity: f(colors.equity),
  revenue: f(colors.revenue),
  expense: f(colors.expense),
});

export const PALETTE_KEYS = ['vivid', 'pale', 'dark', 'accessible', 'grayscale', 'custom'] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

export interface Palette {
  readonly label: string;
  readonly group: 'トーン' | 'アクセシビリティ' | 'カスタム';
  readonly colors: CategoryColors;
  /** Base colors on a dark surface, when the light ones cannot simply be adjusted (grayscale flips its order). */
  readonly darkColors?: CategoryColors;
  readonly text: TextPreference;
  /** Equity gets a double border (grayscale cannot tell the three B/S tones apart reliably). */
  readonly equityDouble: boolean;
}

export const PALETTES: Record<Exclude<PaletteKey, 'custom'>, Palette> = {
  vivid: { label: 'ビビッド', group: 'トーン', colors: VIVID, text: 'light', equityDouble: false },
  pale: { label: 'ペール', group: 'トーン', colors: map(VIVID, (c) => retone(c, 0.84, 0.45)), text: 'dark', equityDouble: false },
  dark: { label: 'ダーク', group: 'トーン', colors: map(VIVID, (c) => retone(c, 0.42, 0.8)), text: 'light', equityDouble: false },
  // Okabe–Ito colors (distinguishable across common color-vision types), matched to the original hues.
  accessible: {
    label: '色覚配慮',
    group: 'アクセシビリティ',
    colors: { asset: '#0072b2', liability: '#d55e00', equity: '#cc79a7', revenue: '#009e73', expense: '#e69f00' },
    text: 'auto',
    equityDouble: false,
  },
  // Three steps inside B/S, two inside P/L; shape (square/pill) already separates B/S from P/L.
  grayscale: {
    label: 'グレースケール',
    group: 'アクセシビリティ',
    colors: { asset: '#2b2b2b', liability: '#5e5e5e', equity: '#9a9a9a', revenue: '#3a3a3a', expense: '#8a8a8a' },
    darkColors: { asset: '#ececec', liability: '#b0b0b0', equity: '#787878', revenue: '#d8d8d8', expense: '#8c8c8c' },
    text: 'auto',
    equityDouble: true,
  },
};
