// Color math for themes: everything a category needs is derived from one base color
// and the surface it sits on, with WCAG contrast checks.

import { converter, formatHex, interpolate, toGamut, wcagContrast, wcagLuminance } from 'culori';

const toOklch = converter('oklch');
const inGamut = toGamut('rgb', 'oklch');

/** WCAG 2 contrast ratio for normal-size text. Badge and number text is 13–14px, so it needs this. */
export const TEXT_CONTRAST = 4.5;

export const LIGHT_TEXT = '#ffffff';
export const DARK_TEXT = '#111827';

export const contrast = (a: string, b: string): number => wcagContrast(a, b);
export const isDark = (color: string): boolean => wcagLuminance(color) < 0.18;

/** Shift OKLCH lightness, keeping hue and chroma (mapped back into sRGB). */
export function shiftLightness(color: string, delta: number): string {
  const c = toOklch(color);
  if (!c) return color;
  return formatHex(inGamut({ ...c, l: Math.min(1, Math.max(0, c.l + delta)) }));
}

/** Set OKLCH lightness and scale chroma: used to make tone variants (pale, dark) of a palette. */
export function retone(color: string, lightness: number, chromaScale: number): string {
  const c = toOklch(color);
  if (!c) return color;
  return formatHex(inGamut({ ...c, l: lightness, c: (c.c ?? 0) * chromaScale }));
}

/** Move `color` away from `against` in lightness until it reaches `target` contrast (or runs out). */
export function ensureContrast(color: string, against: string, target = TEXT_CONTRAST): string {
  const step = isDark(against) ? 0.01 : -0.01;
  let out = color;
  for (let i = 0; i < 100 && contrast(out, against) < target; i++) out = shiftLightness(out, step);
  return out;
}

/** `ratio` of `color` mixed into `base` (perceptually, in OKLab). */
export const mix = (base: string, color: string, ratio: number): string =>
  formatHex(interpolate([base, color], 'oklab')(ratio));

export type TextPreference = 'light' | 'dark' | 'auto';

export interface DerivedCategory {
  /** Badge fill on the home side. */
  readonly fill: string;
  /** Text on the fill. */
  readonly on: string;
  /** Text and border of an off-side (outlined) badge, subtotals, etc., drawn on the surface. */
  readonly ink: string;
  /** Block backgrounds in the balance diagram and statements. */
  readonly tint: string;
  readonly tintHover: string;
  readonly onContrast: number;
  readonly inkContrast: number;
}

export interface DeriveOptions {
  /** Which text color the fill should carry. */
  readonly text: TextPreference;
  /** Nudge the fill / ink lightness until text is readable. Off for custom colors (warn instead). */
  readonly adjust: boolean;
}

export function deriveCategory(base: string, surface: string, { text, adjust }: DeriveOptions): DerivedCategory {
  const dark = isDark(surface);
  const pick =
    text === 'light' ? LIGHT_TEXT
    : text === 'dark' ? DARK_TEXT
    : contrast(base, LIGHT_TEXT) >= contrast(base, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
  const fill = adjust ? ensureContrast(base, pick) : base;
  const ink = adjust ? ensureContrast(base, surface) : base;
  // A dark surface needs a stronger mix for the tint to be visible at all.
  const [tintRatio, hoverRatio] = dark ? [0.16, 0.26] : [0.07, 0.14];
  return {
    fill,
    on: pick,
    ink,
    tint: mix(surface, base, tintRatio),
    tintHover: mix(surface, base, hoverRatio),
    onContrast: contrast(fill, pick),
    inkContrast: contrast(ink, surface),
  };
}
