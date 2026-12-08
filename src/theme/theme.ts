// Display preferences → CSS custom properties. Stored apart from the book (not exported).

import { z } from 'zod';
import { CATEGORY_KEYS, type CategoryKey } from '../domain/categories';
import { deriveCategory, type DerivedCategory } from './color';
import { PALETTE_KEYS, PALETTES, UI_THEME_KEYS, UI_THEMES, VIVID, type CategoryColors, type Palette, type PaletteKey, type UiThemeKey } from './presets';

export const PREFS_KEY = 'ponacct:prefs';

export const BRIGHTNESS_KEYS = ['system', 'light', 'dark'] as const;
export type Brightness = (typeof BRIGHTNESS_KEYS)[number];
export const BRIGHTNESS_LABEL: Record<Brightness, string> = { system: 'OS に合わせる', light: 'ライト', dark: 'ダーク' };

export interface Prefs {
  readonly brightness: Brightness;
  readonly ui: UiThemeKey;
  readonly palette: PaletteKey;
  /** Base colors for the custom palette; dark-mode colors are derived from these. */
  readonly custom: CategoryColors;
}

export const DEFAULT_PREFS: Prefs = { brightness: 'system', ui: 'standard', palette: 'vivid', custom: VIVID };

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const prefsSchema = z.object({
  brightness: z.enum(BRIGHTNESS_KEYS).catch(DEFAULT_PREFS.brightness),
  ui: z.enum(UI_THEME_KEYS).catch(DEFAULT_PREFS.ui),
  palette: z.enum(PALETTE_KEYS).catch(DEFAULT_PREFS.palette),
  custom: z
    .object(Object.fromEntries(CATEGORY_KEYS.map((k) => [k, hex.catch(VIVID[k])])) as Record<CategoryKey, z.ZodCatch<z.ZodString>>)
    .catch(VIVID),
});

export function loadPrefs(storage: Pick<Storage, 'getItem'>): Prefs {
  try {
    const text = storage.getItem(PREFS_KEY);
    if (text == null) return DEFAULT_PREFS;
    const r = prefsSchema.safeParse(JSON.parse(text));
    return r.success ? r.data : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(storage: Pick<Storage, 'setItem'>, prefs: Prefs): void {
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Keep running with in-memory prefs.
  }
}

export const paletteOf = (prefs: Pick<Prefs, 'palette' | 'custom'>): Palette =>
  prefs.palette === 'custom'
    ? { label: 'カスタム', group: 'カスタム', colors: prefs.custom, text: 'auto', equityDouble: false }
    : PALETTES[prefs.palette];

export interface Theme {
  readonly dark: boolean;
  readonly vars: Readonly<Record<string, string>>;
  readonly categories: Readonly<Record<CategoryKey, DerivedCategory>>;
  readonly equityDouble: boolean;
}

/** Resolve prefs for one brightness into the full set of CSS variables. */
export function buildTheme(prefs: Prefs, dark: boolean): Theme {
  const ui = UI_THEMES[prefs.ui][dark ? 'dark' : 'light'];
  const palette = paletteOf(prefs);
  const base = (dark && palette.darkColors) || palette.colors;
  const adjust = prefs.palette !== 'custom';
  const categories = Object.fromEntries(
    CATEGORY_KEYS.map((k) => [k, deriveCategory(base[k], ui.surface, { text: palette.text, adjust })]),
  ) as Record<CategoryKey, DerivedCategory>;

  const vars: Record<string, string> = {
    'color-scheme': dark ? 'dark' : 'light',
    '--bg': ui.bg,
    '--surface': ui.surface,
    '--ink': ui.ink,
    '--on-ink': ui.surface,
    '--muted': ui.muted,
    '--line': ui.line,
    '--field-border': ui.fieldBorder,
    '--line-strong': ui.lineStrong,
    '--highlight': ui.highlight,
    '--danger': ui.danger,
    '--ok': ui.ok,
    '--ok-bg': ui.okBg,
    '--backdrop': ui.backdrop,
    '--shadow': ui.shadow,
  };
  for (const k of CATEGORY_KEYS) {
    const c = categories[k];
    vars[`--c-${k}`] = c.fill;
    vars[`--c-${k}-on`] = c.on;
    vars[`--c-${k}-ink`] = c.ink;
    vars[`--c-${k}-tint`] = c.tint;
    vars[`--c-${k}-tint-hover`] = c.tintHover;
  }
  return { dark, vars, categories, equityDouble: palette.equityDouble };
}

/** Write a theme onto an element (the document root, or a preview box). */
export function applyTheme(el: HTMLElement, theme: Theme): void {
  for (const [name, value] of Object.entries(theme.vars)) el.style.setProperty(name, value);
  el.toggleAttribute('data-equity-double', theme.equityDouble);
}

export const systemPrefersDark = (): boolean => window.matchMedia('(prefers-color-scheme: dark)').matches;
export const resolveDark = (b: Brightness): boolean => (b === 'system' ? systemPrefersDark() : b === 'dark');
