import { useEffect, useRef, useState, type FormEvent } from 'react';
import { parseDraft, type JournalDraft } from '../domain/book';
import { CATEGORY, SIDE_LABEL, effect, type CategoryKey, type Side } from '../domain/categories';
import { accountMap } from '../domain/ledger';
import type { AccountId, Book, JournalEntry } from '../domain/types';
import { AccountPicker } from './AccountPicker';

const EMPTY: JournalDraft = { debitAccountId: '', creditAccountId: '', amount: '', description: '' };

const draftOf = (j: JournalEntry): JournalDraft => ({
  debitAccountId: j.debitAccountId,
  creditAccountId: j.creditAccountId,
  amount: String(j.amount),
  description: j.description,
});

interface Props {
  book: Book;
  /** The entry being edited; omit for a new-entry form. */
  entry?: JournalEntry;
  number: number;
  onSubmit: (fields: Omit<JournalEntry, 'id'>) => void;
  onCancel?: () => void;
  onAddAccount: (category: CategoryKey, name: string) => AccountId;
}

/** One journal line as a form: used for new entries and, in place of a history row, for edits. */
export function JournalForm({ book, entry, number, onSubmit, onCancel, onAddAccount }: Props) {
  const [draft, setDraft] = useState<JournalDraft>(entry ? draftOf(entry) : EMPTY);
  const [error, setError] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);
  const byId = accountMap(book);
  const editing = entry != null;

  useEffect(() => {
    if (editing) amountRef.current?.focus();
  }, [editing]);

  const update = (patch: Partial<JournalDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseDraft(book, draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSubmit(result.fields);
    if (!editing) {
      // Keep the chosen accounts so a run of similar entries needs only a new amount.
      update({ amount: '', description: '' });
      amountRef.current?.focus();
    }
  };

  const picks: { side: Side; id: string }[] = [
    { side: 'debit', id: draft.debitAccountId },
    { side: 'credit', id: draft.creditAccountId },
  ];

  return (
    <div className={`journal-editor${editing ? ' is-editing' : ''}`}>
      <form
        className="journal-form jgrid picker-host"
        autoComplete="off"
        onSubmit={submit}
        onKeyDown={(e) => e.key === 'Escape' && !e.defaultPrevented && onCancel?.()}
      >
        <div className="jno" title={editing ? '編集中の仕訳の番号' : '次の仕訳の番号'}>{number}</div>
        {picks.map(({ side, id }) => (
          <div key={side} className="field">
            <span className="field-label">{SIDE_LABEL[side]}科目</span>
            <AccountPicker
              label={`${SIDE_LABEL[side]}科目`}
              accounts={book.accounts}
              value={byId.has(id) ? (id as AccountId) : null}
              side={side}
              onChange={(next) => update(side === 'debit' ? { debitAccountId: next } : { creditAccountId: next })}
              onAdd={onAddAccount}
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
          <button type="submit" className="primary">{editing ? '更新' : '追加'}</button>
          {onCancel && <button type="button" className="icon-btn" onClick={onCancel}>取消</button>}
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
    </div>
  );
}
