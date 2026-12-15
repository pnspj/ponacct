import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  BOX_COLUMNS,
  CATEGORY,
  OPPOSITE,
  SIDE_LABEL,
  SIDE_OF_CATEGORY,
  SIDES,
  STATEMENT_LABEL,
  type CategoryKey,
} from '../../domain/categories';
import { hasEntries, sideTotal, summarize, type Summary } from '../../domain/ledger';
import { isCashOverShort, type Book } from '../../domain/types';
import { Badge } from '../Badge';
import { yen } from '../format';
import { useBackdropClose } from '../useBackdropClose';
import { CashOverShortWarning } from './CashOverShortWarning';

function BlockContent({ cat, summary }: { cat: CategoryKey; summary: Summary }) {
  const c = CATEGORY[cat];
  const { items: all, total } = summary[cat];
  // 現金過不足 is usually a small leftover: it counts in the asset total but gets no line of its own (see the warning).
  const items = all.filter((i) => !isCashOverShort(i.account.id));
  return (
    <>
      <div className="block-head">
        <Badge name={`${c.label}（${STATEMENT_LABEL[c.statement]}）`} category={cat} />
        <span className="block-total">{yen(total)}</span>
      </div>
      <ul className="block-items">
        {items.map(({ account, value }) => (
          <li key={account.id}>
            {/* A negative balance has moved past zero toward the opposite side. */}
            <Badge name={account.name} category={cat} side={value < 0 ? OPPOSITE[c.home] : c.home} />
            <span className={`num${value < 0 ? ' neg' : ''}`}>{yen(value)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

const blockClass = (cat: CategoryKey) => `block cat-${cat}${CATEGORY[cat].statement === 'PL' ? ' is-pl' : ''}`;

export function BalancePage({ book }: { book: Book }) {
  const summary = useMemo(() => summarize(book), [book]);
  const totals = { debit: sideTotal(summary, 'debit'), credit: sideTotal(summary, 'credit') };
  const grand = Math.max(totals.debit, totals.credit);
  // Before the first entry (or opening balance) every block is shown as a map of the five elements;
  // afterwards only blocks that actually hold balances remain.
  const visible = (cat: CategoryKey) => !hasEntries(book) || summary[cat].items.length > 0;

  const [zoomed, setZoomed] = useState<CategoryKey | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropClose();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (zoomed && dialog && !dialog.open) dialog.showModal();
  }, [zoomed]);

  const onBlockKey = (e: KeyboardEvent, cat: CategoryKey) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setZoomed(cat);
    }
  };

  const balanced = totals.debit === totals.credit;
  const zoomSide = zoomed ? SIDE_OF_CATEGORY[zoomed] : null;
  const zoomSum = zoomSide ? totals[zoomSide] : 0;

  return (
    <>
      <CashOverShortWarning book={book} />
      <div className="balance">
        <div className="balance-totals">
          {SIDES.map((side) => (
            <div key={side}>
              【{SIDE_LABEL[side]}合計】<strong>{yen(totals[side])} 円</strong>
            </div>
          ))}
        </div>
        <div className="balance-box">
          {SIDES.map((side) => {
            const cats = BOX_COLUMNS[side].filter(visible);
            return (
              <div key={side} className="balance-col">
                {cats.map((cat) => (
                  <div
                    key={cat}
                    className={blockClass(cat)}
                    role="button"
                    tabIndex={0}
                    title="クリックで拡大"
                    // Height, padding and border included, is the block's share of the column, so equal
                    // amounts get equal heights whatever the number of blocks; before any entry, equal parts.
                    style={{ flexBasis: `${grand > 0 ? (Math.max(summary[cat].total, 0) / grand) * 100 : 100 / cats.length}%` }}
                    onClick={() => setZoomed(cat)}
                    onKeyDown={(e) => onBlockKey(e, cat)}
                  >
                    <BlockContent cat={cat} summary={summary} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <p className={`balance-check ${balanced ? 'ok' : 'ng'}`}>
          {balanced ? '✓ 借方合計 ＝ 貸方合計（資産＋費用 ＝ 負債＋純資産＋収益）' : '✗ 貸借不一致'}
        </p>
        <p className="balance-note">
          ブロックの高さは金額に比例します（クリックで拡大）。四角＝B/S、丸＝P/L。枠だけの表示は残高がマイナス（ホームポジションと逆）の科目です。
        </p>
      </div>

      <dialog
        ref={dialogRef}
        className="block-dialog"
        onClose={() => setZoomed(null)}
        {...backdrop}
      >
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={() => dialogRef.current?.close()}>
          ×
        </button>
        {zoomed && zoomSide && (
          <div className={blockClass(zoomed)}>
            <BlockContent cat={zoomed} summary={summary} />
            <p className="block-share">
              {SIDE_LABEL[zoomSide]}合計 {yen(zoomSum)} 円のうち{' '}
              {zoomSum > 0 ? Math.round((summary[zoomed].total / zoomSum) * 100) : 0}%
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
