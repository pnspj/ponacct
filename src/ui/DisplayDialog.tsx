import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { CATEGORIES, CATEGORY_KEYS, STATEMENT_LABEL } from '../domain/categories';
import { TEXT_CONTRAST } from '../theme/color';
import { PALETTE_KEYS, PALETTES, UI_THEME_KEYS, UI_THEMES, type PaletteKey } from '../theme/presets';
import { BRIGHTNESS_KEYS, BRIGHTNESS_LABEL, buildTheme, DEFAULT_PREFS, paletteOf, type Prefs, type Theme } from '../theme/theme';
import { Badge } from './Badge';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  prefs: Prefs;
  dark: boolean;
  onChange: (prefs: Prefs) => void;
}

/** CSS variables of a theme as an inline style, so a box can preview a theme other than the page's. */
const themeStyle = (t: Theme): CSSProperties =>
  Object.fromEntries(Object.entries(t.vars).map(([k, v]) => [k === 'color-scheme' ? 'colorScheme' : k, v])) as CSSProperties;

function Preview({ theme, title }: { theme: Theme; title: string }) {
  return (
    <div className="theme-preview" style={themeStyle(theme)} {...(theme.equityDouble ? { 'data-equity-double': '' } : {})}>
      <div className="theme-preview-title">{title}</div>
      {CATEGORIES.map((c) => (
        <div key={c.key} className={`theme-preview-row cat-${c.key}`}>
          <span className="theme-preview-label">{`${c.label}（${STATEMENT_LABEL[c.statement]}）`}</span>
          <Badge name="増加" category={c.key} side={c.home} />
          <Badge name="減少" category={c.key} side={c.home === 'debit' ? 'credit' : 'debit'} />
        </div>
      ))}
      <p className="theme-preview-check">✓ 一致 <span className="theme-preview-danger">削除</span></p>
    </div>
  );
}

function Choice<K extends string>({ name, value, options, onPick }: {
  name: string;
  value: K;
  options: readonly { key: K; label: string; extra?: ReactNode }[];
  onPick: (key: K) => void;
}) {
  return (
    <div className="choice" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.key} className={`choice-item${o.key === value ? ' is-checked' : ''}`}>
          <input type="radio" name={name} checked={o.key === value} onChange={() => onPick(o.key)} />
          {o.label}
          {o.extra}
        </label>
      ))}
    </div>
  );
}

/** Header menu for display preferences: brightness, UI theme and category palette, applied live. */
export function DisplayDialog({ prefs, dark, onChange }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  const set = (patch: Partial<Prefs>) => onChange({ ...prefs, ...patch });
  const light = useMemo(() => buildTheme(prefs, false), [prefs]);
  const darkTheme = useMemo(() => buildTheme(prefs, true), [prefs]);
  const current = dark ? darkTheme : light;

  const swatch = (key: PaletteKey) => {
    const t = buildTheme({ ...prefs, palette: key }, dark);
    return (
      <span className="swatch" aria-hidden>
        {CATEGORY_KEYS.map((k) => <span key={k} style={{ background: t.categories[k].fill }} />)}
      </span>
    );
  };

  // Custom colors are kept as chosen, so say where they are hard to read instead of fixing them.
  const warnings =
    prefs.palette === 'custom'
      ? [light, darkTheme].flatMap((t) =>
          CATEGORIES.flatMap((c) => {
            const d = t.categories[c.key];
            const mode = t.dark ? 'ダーク' : 'ライト';
            return [
              ...(d.onContrast < TEXT_CONTRAST ? [`${c.label}：${mode}の塗りつぶしの文字（${d.onContrast.toFixed(1)}:1）`] : []),
              ...(d.inkContrast < TEXT_CONTRAST ? [`${c.label}：${mode}の枠だけの表示（${d.inkContrast.toFixed(1)}:1）`] : []),
            ];
          }),
        )
      : [];

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={() => dialogRef.current?.showModal()}>表示</button>
      <dialog
        ref={dialogRef}
        className="display-dialog"
        {...backdrop}
      >
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>
          ×
        </button>
        <h2>表示</h2>
        <div className="display-layout">
          <div className="display-settings">
            <h3>明るさ</h3>
            <Choice
              name="明るさ"
              value={prefs.brightness}
              options={BRIGHTNESS_KEYS.map((k) => ({ key: k, label: BRIGHTNESS_LABEL[k] }))}
              onPick={(brightness) => set({ brightness })}
            />
            <h3>画面テーマ</h3>
            <Choice
              name="画面テーマ"
              value={prefs.ui}
              options={UI_THEME_KEYS.map((k) => ({ key: k, label: UI_THEMES[k].label }))}
              onPick={(ui) => set({ ui })}
            />
            <h3>勘定科目の配色</h3>
            <Choice
              name="勘定科目の配色"
              value={prefs.palette}
              options={PALETTE_KEYS.map((k) => ({
                key: k,
                label: k === 'custom' ? 'カスタム' : `${PALETTES[k].label}`,
                extra: swatch(k),
              }))}
              onPick={(palette) => set({ palette })}
            />
            {prefs.palette === 'custom' && (
              <div className="custom-colors">
                {CATEGORIES.map((c) => (
                  <label key={c.key}>
                    <input
                      type="color"
                      value={prefs.custom[c.key]}
                      onChange={(e) => set({ custom: { ...prefs.custom, [c.key]: e.target.value } })}
                    />
                    {c.label}
                  </label>
                ))}
                <button type="button" className="icon-btn" onClick={() => set({ custom: paletteOf({ palette: 'vivid', custom: prefs.custom }).colors })}>
                  ビビッドから始める
                </button>
              </div>
            )}
            {warnings.length > 0 && (
              <div className="contrast-warnings">
                <p>読みにくい組み合わせ（文字のコントラストが {TEXT_CONTRAST}:1 未満）</p>
                <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            <p className="display-reset">
              <button type="button" className="icon-btn" onClick={() => onChange({ ...DEFAULT_PREFS, custom: prefs.custom })}>規定に戻す</button>
            </p>
          </div>
          <div className="display-previews">
            {prefs.palette === 'custom' ? (
              <>
                <Preview theme={light} title="ライト" />
                <Preview theme={darkTheme} title="ダーク" />
              </>
            ) : (
              <Preview theme={current} title={`プレビュー（${dark ? 'ダーク' : 'ライト'}）`} />
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
