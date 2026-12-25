import type { CSSProperties } from 'react';
import { CATEGORIES, OPPOSITE } from '../../domain/categories';
import { PALETTE_KEYS, PALETTES, type PaletteKey } from '../../theme/presets';
import { buildTheme } from '../../theme/theme';
import { Badge } from '../../ui/Badge';
import type { PageProps as Props } from '../pages';

const NOTE: Record<PaletteKey, string> = {
  vivid: 'はっきりした標準の5色',
  pale: '淡い色で、長く見ていても疲れにくい',
  dark: '落ち着いた濃い色',
  accessible: '色覚の多様性に配慮した配色（Okabe–Ito）',
  grayscale: '濃淡と純資産の二重枠で区別。印刷やモノクロ表示でも使える',
  custom: '5色を自由に選べる（表示ダイアログで設定）',
};

/** Theme variables as a React style: custom properties as they are, `color-scheme` in camel case. */
const cardStyle = (vars: Readonly<Record<string, string>>): CSSProperties =>
  Object.fromEntries(Object.entries(vars).map(([k, v]) => [k === 'color-scheme' ? 'colorScheme' : k, v])) as CSSProperties;

/** Each palette drawn in its own colors; one click makes it the app's palette too. */
function Gallery({ prefs, dark, onPrefs }: Props) {
  return (
    <ul className="guide-palettes">
      {PALETTE_KEYS.map((key) => {
        const theme = buildTheme({ ...prefs, palette: key }, dark);
        const current = key === prefs.palette;
        return (
          <li
            key={key}
            className={`guide-palette${current ? ' is-current' : ''}`}
            // The palette's variables scoped to this card, so its badges render in it.
            style={cardStyle(theme.vars)}
            data-equity-double={theme.equityDouble ? '' : undefined}
          >
            <div className="guide-palette-head">
              <strong>{key === 'custom' ? 'カスタム' : PALETTES[key].label}</strong>
              {current ? (
                <span className="guide-palette-current">使用中</span>
              ) : (
                <button type="button" className="icon-btn" onClick={() => onPrefs({ ...prefs, palette: key })}>
                  この配色にする
                </button>
              )}
            </div>
            <div className="guide-palette-badges">
              {CATEGORIES.map((c) => (
                <Badge key={c.key} name={c.label} category={c.key} />
              ))}
            </div>
            <div className="guide-palette-badges">
              {CATEGORIES.map((c) => (
                <Badge key={c.key} name={c.label} category={c.key} side={OPPOSITE[c.home]} />
              ))}
            </div>
            <p className="guide-palette-note">{NOTE[key]}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** The display dialog, and the palettes drawn in their own colors: the five colors are the reader's to choose. */
export function Display(props: Props) {
  return (
    <>
      <p>
        ヘッダーの「表示」で、画面の明るさ・テーマと、勘定科目の配色を選べます。アプリとこのガイドは同じ設定を使うので、どちらで変えてももう一方に反映されます。
      </p>
      <ul className="guide-points">
        <li>明るさ：OS に合わせる・ライト・ダーク。ダークにすると夜の学習でもまぶしくありません。配色はダーク用に自動で調整されます。</li>
        <li>画面テーマ：標準・Solarized・ソフト。</li>
        <li>配色：トーン（ビビッド・ペール・ダーク）、アクセシビリティ（色覚配慮・グレースケール）、5色を自分で選ぶカスタム。</li>
        <li>表示設定はこのブラウザーに保存され、帳簿のデータ（セーブデータやエクスポートの内容）には含まれません。</li>
      </ul>

      <h2 id="palettes">自分の色で覚える</h2>
      <p>
        5要素の色は、ponacct を使っていていちばん目にする情報です。教科書やノートのマーカー、自分が覚えやすい色に合わせておくと、勘定科目の分類が色として身につきます。
      </p>
      <p>下の見本は、上の段が増加（塗り）、下の段が減少（枠だけ）です。「この配色にする」を押すと、アプリとこのガイドの配色が切り替わります。</p>
      <Gallery {...props} />
      <ul className="guide-points">
        <li>カスタムでは5色を自由に選べます。文字が読みにくい組み合わせになると、表示ダイアログに注意が出ます。</li>
        <li>グレースケールは、色に頼らず濃淡で区別したいときや、帳票を白黒で印刷するときに向いています。</li>
      </ul>
    </>
  );
}
