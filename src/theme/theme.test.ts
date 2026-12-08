import { describe, expect, it } from 'vitest';
import { CATEGORY_KEYS } from '../domain/categories';
import { contrast, TEXT_CONTRAST } from './color';
import { PALETTE_KEYS, UI_THEME_KEYS } from './presets';
import { buildTheme, DEFAULT_PREFS, loadPrefs, type Prefs } from './theme';

const presetPalettes = PALETTE_KEYS.filter((p) => p !== 'custom');
const combos = UI_THEME_KEYS.flatMap((ui) =>
  presetPalettes.flatMap((palette) => [false, true].map((dark) => ({ ui, palette, dark }))),
);

describe('theme', () => {
  it.each(combos)('keeps badge text readable: $ui / $palette / dark=$dark', ({ ui, palette, dark }) => {
    const t = buildTheme({ ...DEFAULT_PREFS, ui, palette }, dark);
    for (const k of CATEGORY_KEYS) {
      const c = t.categories[k];
      // Filled badge (home side) and outlined badge (off side) both carry 13–14px text.
      expect(contrast(c.fill, c.on), `${k} fill`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(c.ink, t.vars['--surface']!), `${k} outline`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });

  it.each(UI_THEME_KEYS.flatMap((ui) => [false, true].map((dark) => ({ ui, dark }))))(
    'keeps body text readable: $ui / dark=$dark',
    ({ ui, dark }) => {
      const v = buildTheme({ ...DEFAULT_PREFS, ui }, dark).vars;
      expect(contrast(v['--ink']!, v['--surface']!)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    },
  );

  it.each([false, true])('separates the three B/S grays and the two P/L grays (dark=%s)', (dark) => {
    const t = buildTheme({ ...DEFAULT_PREFS, palette: 'grayscale' }, dark);
    const fills = (keys: readonly (keyof typeof t.categories)[]) => keys.map((k) => t.categories[k].fill);
    const pairs = (xs: string[]) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => contrast(a, b)));
    for (const ratio of [...pairs(fills(['asset', 'liability', 'equity'])), ...pairs(fills(['revenue', 'expense']))]) {
      expect(ratio).toBeGreaterThanOrEqual(1.6);
    }
    expect(t.equityDouble).toBe(true);
  });

  it('leaves custom colors as chosen and reports their contrast', () => {
    const custom = { ...DEFAULT_PREFS.custom, asset: '#ffff00' };
    const t = buildTheme({ ...DEFAULT_PREFS, palette: 'custom', custom }, false);
    expect(t.categories.asset.fill).toBe('#ffff00');
    expect(t.categories.asset.inkContrast).toBeLessThan(TEXT_CONTRAST);
  });

  it('loads stored prefs, falling back field by field', () => {
    const stored: Prefs = { ...DEFAULT_PREFS, brightness: 'dark', ui: 'solarized', palette: 'pale' };
    expect(loadPrefs({ getItem: () => JSON.stringify(stored) })).toEqual(stored);
    expect(loadPrefs({ getItem: () => JSON.stringify({ ui: 'nope', palette: 'grayscale', custom: { asset: 'red' } }) })).toEqual({
      ...DEFAULT_PREFS,
      palette: 'grayscale',
    });
    expect(loadPrefs({ getItem: () => '{broken' })).toEqual(DEFAULT_PREFS);
  });
});
