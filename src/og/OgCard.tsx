import { useMemo } from 'react';
import { buildBook, type BookSpec } from '../domain/samples';
import { Entries } from '../guide/parts';
import { BalancePage } from '../ui/reports/BalancePage';
import { Logo } from '../ui/Logo';
import { ModeContext } from '../ui/mode';

/**
 * The two entries the card shows, and the balance they make with the capital as the opening balance (so the
 * entries are numbered 1 and 2). Revenue above expense, as a business should be, and every block tall enough
 * for its badges at card size.
 */
const CARD: BookSpec = {
  opening: {
    debits: [['普通預金', 500_000]],
    credits: [['資本金', 500_000]],
  },
  lines: [
    ['現金', '売上', 450_000, '商品を現金で販売'],
    ['仕入', '買掛金', 350_000, '商品を掛けで仕入れ'],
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
          <p className="og-catch">色と形で<br />仕訳がわかる</p>
          <p className="og-lead">勘定科目の分類と増減をバッジで見分ける、簿記の学習アプリ</p>
          <div className="og-entries">
            <Entries spec={CARD} />
          </div>
        </div>
        <div className="og-figure">
          <BalancePage book={book} />
        </div>
      </div>
    </ModeContext.Provider>
  );
}
