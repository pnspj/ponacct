import { useRef, useState, type FormEvent } from 'react';
import { parseDraft, type BookAction, type JournalDraft } from '../domain/book';
import { CATEGORY, SIDE_LABEL, effect, type CategoryKey, type Side } from '../domain/categories';
import { accountMap } from '../domain/ledger';
import { newAccountId, newJournalId, type AccountId, type Book, type JournalEntry, type JournalId } from '../domain/types';
import { AccountPicker } from './AccountPicker';
import { journalNumbers } from '../domain/reports';
import { Badge } from './Badge';
import { yen } from './format';

const EMPTY: JournalDraft = { debitAccountId: '', creditAccountId: '', amount: '', description: '' };

interface Props {
  book: Book;
  dispatch: (action: BookAction) => void;
}

export function JournalPanel({ book, dispatch }: Props) {
  const [draft, setDraft] = useState<JournalDraft>(EMPTY);
  const [editingId, setEditingId] = useState<JournalId | null>(null);
  const [error, setError] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const amountRef = useRef<HTMLInputElement>(null);
  const byId = accountMap(book);
  const numbers = journalNumbers(book);

  const addAccount = (category: CategoryKey, name: string): AccountId => {
    const id = newAccountId();
    dispatch({ type: 'account/add', id, name, category });
    return id;
  };

  const update = (patch: Partial<JournalDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError('');
  };

  const resetForm = () => {
    setDraft(EMPTY);
    setEditingId(null);
    setError('');
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseDraft(book, draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (editingId) {
      dispatch({ type: 'journal/update', entry: { id: editingId, ...result.fields } });
      resetForm();
    } else {
      dispatch({ type: 'journal/add', entry: { id: newJournalId(), ...result.fields } });
      // Keep the chosen accounts so a run of similar entries needs only a new amount.
      update({ amount: '', description: '' });
    }
    amountRef.current?.focus();
  };

  const startEdit = (j: JournalEntry) => {
    setDraft({
      debitAccountId: j.debitAccountId,
      creditAccountId: j.creditAccountId,
      amount: String(j.amount),
      description: j.description,
    });
    setEditingId(j.id);
    setError('');
    amountRef.current?.focus();
  };

  const remove = (id: JournalId) => {
    if (id === editingId) resetForm();
    dispatch({ type: 'journal/delete', id });
  };

  const picks: { side: Side; id: string }[] = [
    { side: 'debit', id: draft.debitAccountId },
    { side: 'credit', id: draft.creditAccountId },
  ];

  return (
    <>
      <h2>仕訳入力</h2>
      <form className={`journal-form jgrid picker-host${editingId ? ' is-editing' : ''}`} autoComplete="off" onSubmit={onSubmit}>
        <div className="jno" title={editingId ? '編集中の仕訳の番号' : '次の仕訳の番号'}>
          {editingId ? numbers.get(editingId) : book.journals.length + 1}
        </div>
        {picks.map(({ side, id }) => (
          <div key={side} className="field">
            <span className="field-label">{SIDE_LABEL[side]}科目</span>
            <AccountPicker
              label={`${SIDE_LABEL[side]}科目`}
              accounts={book.accounts}
              value={byId.has(id) ? (id as AccountId) : null}
              side={side}
              onChange={(next) => update(side === 'debit' ? { debitAccountId: next } : { creditAccountId: next })}
              onAdd={addAccount}
            />
          </div>
        ))}
        <label>
          金額
          <input
            ref={amountRef}
            type="number"
            min={1}
            step={1}
            required
            inputMode="numeric"
            value={draft.amount}
            onChange={(e) => update({ amount: e.target.value })}
          />
        </label>
        <label>
          摘要
          <input
            type="text"
            placeholder="例：出張交通費"
            value={draft.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        <div className="form-actions">
          <button type="submit" className="primary">{editingId ? '更新' : '追加'}</button>
          {editingId && <button type="button" className="icon-btn" onClick={resetForm}>取消</button>}
        </div>
      </form>

      {/* The pickers already show the badges as they will land; this line explains them. */}
      <div className="preview jgrid" aria-live="polite">
        <div />
        <div className="preview-note">
          {picks
            .flatMap(({ side, id }) => {
              const acc = byId.get(id);
              return acc ? [`${SIDE_LABEL[side]}＝${CATEGORY[acc.category].label}の${effect(acc.category, side) > 0 ? '増加' : '減少'}`] : [];
            })
            .join(' ／ ')}
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}

      <div className="history-head">
        <h2>仕訳履歴</h2>
        <button
          type="button"
          className="icon-btn"
          title="並び順を切り替える"
          onClick={() => setNewestFirst((v) => !v)}
        >
          {newestFirst ? '新しい順 ↓' : '古い順 ↑'}
        </button>
      </div>
      <ol className="journal-list">
        {book.journals.length === 0 && <li className="empty">まだ仕訳がありません</li>}
        {(newestFirst ? [...book.journals].reverse() : book.journals).map((j) => {
          const debit = byId.get(j.debitAccountId);
          const credit = byId.get(j.creditAccountId);
          return (
            <li key={j.id} className={`journal-row jgrid${j.id === editingId ? ' is-editing' : ''}`}>
              <div className="jno">{numbers.get(j.id)}</div>
              <div>{debit && <Badge name={debit.name} category={debit.category} side="debit" />}</div>
              <div>{credit && <Badge name={credit.name} category={credit.category} side="credit" />}</div>
              <div className="amount num-cell">{yen(j.amount)}円</div>
              <div className="desc" title={j.description}>{j.description}</div>
              <div className="ops">
                <button type="button" className="icon-btn" onClick={() => startEdit(j)}>編集</button>
                <button type="button" className="icon-btn danger" onClick={() => remove(j.id)}>削除</button>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
