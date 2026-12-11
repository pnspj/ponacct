import { useRef, useState } from 'react';
import { openingSide, parseOpening, type BookAction, type DraftLine } from '../domain/book';
import { SIDE_LABEL, type CategoryKey, type Side } from '../domain/categories';
import { accountMap, OPENING_CATEGORIES } from '../domain/ledger';
import { newAccountId, type AccountId, type Book } from '../domain/types';
import { AccountPicker } from './AccountPicker';
import { yen } from './format';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
}

/** Rows per side when the dialog opens with fewer saved lines. */
const ROWS = 5;
const BLANK: DraftLine = { accountId: '', amount: '' };
const SIDES = ['debit', 'credit'] as const;
const SIDE_HINT: Record<Side, string> = { debit: '資産', credit: '負債・純資産' };

type Draft = Record<Side, readonly DraftLine[]>;

const amountOf = (l: DraftLine) => {
  const n = Number(l.amount);
  return l.amount.trim() !== '' && Number.isFinite(n) ? n : 0;
};
const total = (lines: readonly DraftLine[]) => lines.reduce((s, l) => s + amountOf(l), 0);

/** The saved opening balance as form rows, each side padded to ROWS. */
function draftOf(book: Book): Draft {
  const byId = accountMap(book);
  const rows = (side: Side) => {
    const lines = book.opening
      .filter((o) => {
        const a = byId.get(o.accountId);
        return a && openingSide(a.category) === side;
      })
      .map((o): DraftLine => ({ accountId: o.accountId, amount: String(o.amount) }));
    return [...lines, ...Array<DraftLine>(Math.max(0, ROWS - lines.length)).fill(BLANK)];
  };
  return { debit: rows('debit'), credit: rows('credit') };
}

/** 開始残高: balances carried over from the previous period, entered like a balance sheet and saved only when it balances. */
export function OpeningDialog({ book, dispatch }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft>(() => draftOf(book));
  const [error, setError] = useState('');
  const byId = accountMap(book);

  const open = () => {
    // Start from what is saved; closing without saving discards the edits.
    setDraft(draftOf(book));
    setError('');
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  const backdrop = useBackdropClose(close);

  const setLine = (side: Side, i: number, patch: Partial<DraftLine>) => {
    setDraft((d) => ({ ...d, [side]: d[side].map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
    setError('');
  };
  const addRow = (side: Side) => setDraft((d) => ({ ...d, [side]: [...d[side], BLANK] }));

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  const save = () => {
    const result = parseOpening(book, { debits: draft.debit, credits: draft.credit });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    dispatch({ type: 'opening/set', lines: result.lines });
    close();
  };

  const debitTotal = total(draft.debit);
  const creditTotal = total(draft.credit);
  const balanced = debitTotal === creditTotal;
  const empty = draft.debit.every((l) => l.amount.trim() === '') && draft.credit.every((l) => l.amount.trim() === '');

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={open}>開始残高</button>
      <dialog ref={dialogRef} className="opening-dialog" {...backdrop}>
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={close}>×</button>
        <h2>開始残高</h2>
        <p className="opening-lead">
          前期から繰り越した資産・負債・純資産の残高です。総勘定元帳では「前期繰越」として記入されます。控除科目（減価償却累計額など）はマイナスで入力します。
        </p>
        <form
          className="cform picker-host"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="cform-sides">
            {SIDES.map((side) => (
              <div key={side} className={`cform-side cform-${side}`}>
                <span className="field-label">{`${SIDE_LABEL[side]}（${SIDE_HINT[side]}）`}</span>
                <span className="field-label">金額</span>
                {draft[side].map((line, i) => (
                  <div key={i} className="cform-row">
                    <AccountPicker
                      label={`${SIDE_LABEL[side]}科目 ${i + 1}行目`}
                      accounts={book.accounts}
                      categories={OPENING_CATEGORIES[side]}
                      value={byId.has(line.accountId) ? (line.accountId as AccountId) : null}
                      side={side}
                      onChange={(id) => setLine(side, i, { accountId: id })}
                      onAdd={addAccount}
                    />
                    <input
                      type="number"
                      step={1}
                      inputMode="numeric"
                      aria-label={`${SIDE_LABEL[side]}金額 ${i + 1}行目`}
                      value={line.amount}
                      onChange={(e) => setLine(side, i, { amount: e.target.value })}
                    />
                  </div>
                ))}
                <button type="button" className="icon-btn opening-add" onClick={() => addRow(side)}>＋ 行を追加</button>
                <span className="cform-total-label">{SIDE_LABEL[side]}合計</span>
                <span className="cform-total num-cell">{yen(side === 'debit' ? debitTotal : creditTotal)}</span>
              </div>
            ))}
          </div>
          <div className="opening-foot">
            <p className={`cform-check${empty ? '' : balanced ? ' ok' : ' ng'}`} aria-live="polite">
              {empty
                ? '開始残高なし（空のまま保存すると開始残高を消します）'
                : balanced
                  ? '✓ 借方合計 ＝ 貸方合計'
                  : `借方合計と貸方合計の差額 ${yen(Math.abs(debitTotal - creditTotal))}`}
            </p>
            <div className="form-actions">
              <button type="submit" className="primary" disabled={!balanced}>保存</button>
              <button type="button" className="icon-btn" onClick={close}>取消</button>
            </div>
          </div>
          {error && <p className="form-error">{error}</p>}
        </form>
      </dialog>
    </>
  );
}
