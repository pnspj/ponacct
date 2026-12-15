import { useRef, useState } from 'react';
import { parseTrial, type BookAction, type TrialDraftRow } from '../domain/book';
import { CATEGORY, type CategoryKey } from '../domain/categories';
import { accountMap } from '../domain/ledger';
import { newAccountId, type AccountId, type Book } from '../domain/types';
import { AccountPicker } from './AccountPicker';
import { yen } from './format';
import { useBackdropClose } from './useBackdropClose';

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
}

/** Fixed row count: a 第3問 trial balance runs to about 23–25 lines. */
const ROWS = 30;
const BLANK: TrialDraftRow = { accountId: '', debit: '', credit: '' };

const amountOf = (text: string) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) ? n : 0;
};

/** The saved 前T/B as form rows, in order, padded to ROWS. */
function draftOf(book: Book): TrialDraftRow[] {
  const byId = accountMap(book);
  const rows = book.opening.flatMap((o): TrialDraftRow[] => {
    const a = byId.get(o.accountId);
    if (!a) return [];
    const debitSide = (CATEGORY[a.category].home === 'debit') === o.amount > 0;
    const amount = String(Math.abs(o.amount));
    return [{ accountId: o.accountId, debit: debitSide ? amount : '', credit: debitSide ? '' : amount }];
  });
  return [...rows, ...Array<TrialDraftRow>(Math.max(0, ROWS - rows.length)).fill(BLANK)];
}

/** 前T/B: the pre-adjustment trial balance a closing problem starts from, saved only when it balances. */
export function TrialDialog({ book, dispatch }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<TrialDraftRow[]>(() => draftOf(book));
  const [error, setError] = useState('');
  const byId = accountMap(book);

  const open = () => {
    // Start from what is saved; closing without saving discards the edits.
    setRows(draftOf(book));
    setError('');
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  const backdrop = useBackdropClose(close);

  const setRow = (i: number, patch: Partial<TrialDraftRow>) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setError('');
  };

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  const save = () => {
    const result = parseTrial(book, rows);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    dispatch({ type: 'opening/set', lines: result.lines });
    close();
  };

  const debitTotal = rows.reduce((s, r) => s + amountOf(r.debit), 0);
  const creditTotal = rows.reduce((s, r) => s + amountOf(r.credit), 0);
  const balanced = debitTotal === creditTotal;
  const empty = rows.every((r) => r.debit.trim() === '' && r.credit.trim() === '');

  return (
    <>
      <button type="button" className="icon-btn header-btn" onClick={open}>前T/B</button>
      <dialog ref={dialogRef} className="opening-dialog trial-dialog" {...backdrop}>
        <button type="button" className="icon-btn dialog-close" aria-label="閉じる" onClick={close}>×</button>
        <h2>決算整理前残高試算表（前T/B）</h2>
        <p className="opening-lead">
          決算整理前の残高を、上から順に入力します。1行には借方か貸方のどちらか一方の金額を入れます。貸倒引当金・減価償却累計額などは貸方に入れます。決算整理仕訳は、メイン画面の仕訳入力から入れます。
        </p>
        <form
          className="trial-form"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="trial-grid">
            <span className="field-label num-cell">借方</span>
            <span className="field-label trial-account-head">勘定科目</span>
            <span className="field-label num-cell">貸方</span>
            {rows.map((r, i) => (
              <div key={i} className="trial-row picker-host">
                <input
                  type="number"
                  step={1}
                  inputMode="numeric"
                  aria-label={`借方金額 ${i + 1}行目`}
                  value={r.debit}
                  onChange={(e) => setRow(i, { debit: e.target.value })}
                />
                <AccountPicker
                  label={`勘定科目 ${i + 1}行目`}
                  accounts={book.accounts}
                  value={byId.has(r.accountId) ? (r.accountId as AccountId) : null}
                  {...(r.credit.trim() !== '' ? { side: 'credit' as const } : r.debit.trim() !== '' ? { side: 'debit' as const } : {})}
                  onChange={(id) => setRow(i, { accountId: id })}
                  onAdd={addAccount}
                />
                <input
                  type="number"
                  step={1}
                  inputMode="numeric"
                  aria-label={`貸方金額 ${i + 1}行目`}
                  value={r.credit}
                  onChange={(e) => setRow(i, { credit: e.target.value })}
                />
              </div>
            ))}
            <span className="cform-total num-cell">{yen(debitTotal)}</span>
            <span className="cform-total-label trial-total-label">合計</span>
            <span className="cform-total num-cell">{yen(creditTotal)}</span>
          </div>
          <div className="opening-foot">
            <p className={`cform-check${empty ? '' : balanced ? ' ok' : ' ng'}`} aria-live="polite">
              {empty
                ? '前T/Bなし（空のまま保存すると前T/Bを消します）'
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
