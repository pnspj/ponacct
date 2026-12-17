import { useMemo } from 'react';
import { buildBook, type BookSpec } from '../domain/samples';
import { Entries } from '../guide/parts';
import { HERO } from '../guide/examples';
import { BalancePage } from '../ui/reports/BalancePage';
import { Logo } from '../ui/Logo';
import { ModeContext } from '../ui/mode';

/** Every element, each block tall enough for its badges at card size. */
const CARD: BookSpec = {
  lines: [
    ['普通預金', '資本金', 500_000, '開業資金を元入れ'],
    ['現金', '売上', 400_000, '商品を現金で販売'],
    ['仕入', '買掛金', 300_000, '商品を掛けで仕入れ'],
    ['仕入', '現金', 100_000, '商品を現金で仕入れ'],
  ],
};

/**
 * The 1200×630 social card, drawn with the real components (`#og`, dev server only). scripts/brand-images.sh
 * screenshots it into public/og.png with a fresh browser profile, so it shows the default palette in light.
 */
export function OgCard() {
  const book = useMemo(() => buildBook(CARD), []);
  return (
    <ModeContext.Provider value="normal">
      <div className="og-card">
        <div className="og-text">
          <div className="og-logo">
            <Logo />
          </div>
          <p className="og-catch">勘定科目が、<br />色と形で見える。</p>
          <p className="og-lead">仕訳を入力すると、分類と増減がバッジでわかり、5要素のバランスと帳票にすぐ反映される簿記の学習アプリ</p>
          <div className="og-entries">
            <Entries spec={HERO} />
          </div>
        </div>
        <div className="og-figure">
          <BalancePage book={book} />
        </div>
      </div>
    </ModeContext.Provider>
  );
}
