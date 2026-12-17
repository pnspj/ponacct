import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { parseDraft, type DraftLine, type JournalDraft } from '../domain/book';
import { CATEGORY, SIDE_LABEL, effect, type CategoryKey, type Side } from '../domain/categories';
import { accountMap, isCompound } from '../domain/ledger';
import type { AccountId, Book, JournalEntry } from '../domain/types';
import { AccountPicker } from './AccountPicker';
import { yen } from './format';

/** Rows per side in the compound form, as on the exam answer sheet. */
const ROWS = 4;

const BLANK: DraftLine = { accountId: '', amount: '' };
const SIDES = ['debit', 'credit'] as const;

/**
 * Both modes share this state. The single form uses row 0 of each side and the debit amount for both;
 * the compound form uses every row.
 */
interface FormState {
  readonly debit: readonly DraftLine[];
  readonly credit: readonly DraftLine[];
  readonly description: string;
}

const padRows = (lines: readonly DraftLine[]): DraftLine[] =>
  [...lines, ...Array<DraftLine>(Math.max(0, ROWS - lines.length)).fill(BLANK)];

const EMPTY: FormState = { debit: padRows([]), credit: padRows([]), description: '' };

const stateOf = (j: Draft): FormState => {
  const rows = (lines: JournalEntry['debits']) => padRows(lines.map((l) => ({ accountId: l.accountId, amount: String(l.amount) })));
  return { debit: rows(j.debits), credit: rows(j.credits), description: j.description };
};

/** The parts of an entry the form holds. */
type Draft = Pick<JournalEntry, 'debits' | 'credits' | 'description'>;

const isBlank = (l: DraftLine) => l.accountId === '' && l.amount.trim() === '';
const filled = (lines: readonly DraftLine[]) => lines.filter((l) => !isBlank(l));
const amountOf = (l: DraftLine) => {
  const n = Number(l.amount);
  return l.amount.trim() !== '' && Number.isFinite(n) ? n : 0;
};
const total = (lines: readonly DraftLine[]) => lines.reduce((s, l) => s + amountOf(l), 0);

interface Props {
  book: Book;
  /** The entry being edited; omit for a new-entry form. */
  entry?: JournalEntry;
  /** Values a new-entry form starts with (the guide draws a filled-in form). */
  initial?: Draft;
  number: number;
  /** Shown left of the 複合仕訳 checkbox (the new-entry form's heading). */
  heading?: ReactNode;
  /** Initial mode; an edited entry opens in the mode it needs. */
  compound?: boolean;
  onCompoundChange?: (compound: boolean) => void;
  onSubmit: (fields: Omit<JournalEntry, 'id'>) => void;
  onCancel?: () => void;
  onAddAccount: (category: CategoryKey, name: string) => AccountId;
}

/** A journal entry as a form, single (one line) or compound (answer-sheet table); also used in place of a history row for edits. */
export function JournalForm({ book, entry, initial, number, heading, compound: initialCompound = false, onCompoundChange, onSubmit, onCancel, onAddAccount }: Props) {
  const [state, setState] = useState<FormState>(() => {
    const start = entry ?? initial;
    return start ? stateOf(start) : EMPTY;
  });
  const [compound, setCompound] = useState(entry ? isCompound(entry) : initialCompound);
  const [error, setError] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);
  const byId = accountMap(book);
  const editing = entry != null;

  useEffect(() => {
    if (editing) amountRef.current?.focus();
  }, [editing]);

  const update = (patch: Partial<FormState>) => {
    setState((s) => ({ ...s, ...patch }));
    setError('');
  };
  const setLine = (side: Side, i: number, patch: Partial<DraftLine>) =>
    update({ [side]: state[side].map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  // Compound → single keeps the one line per side; more lines than that cannot fit.
  const canBeSingle = filled(state.debit).length <= 1 && filled(state.credit).length <= 1;

  const switchMode = (next: boolean) => {
    if (next) {
      // The single form's amount belongs to both sides.
      const amount = state.debit[0]!.amount;
      update({ credit: state.credit.map((l, i) => (i === 0 && l.amount === '' ? { ...l, amount } : l)) });
    } else {
      const first = (lines: readonly DraftLine[]) => padRows(filled(lines).slice(0, 1));
      const debit = first(state.debit);
      const amount = debit[0]!.amount || first(state.credit)[0]!.amount;
      update({ debit: debit.map((l, i) => (i === 0 ? { ...l, amount } : l)), credit: first(state.credit) });
    }
    setCompound(next);
    onCompoundChange?.(next);
  };

  const draft = (): JournalDraft =>
    compound
      ? { debits: state.debit, credits: state.credit, description: state.description }
      : {
          debits: [state.debit[0]!],
          credits: [{ accountId: state.credit[0]!.accountId, amount: state.debit[0]!.amount }],
          description: state.description,
        };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseDraft(book, draft());
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSubmit(result.fields);
    if (editing) return;
    if (compound) {
      setState(EMPTY);
    } else {
      // Keep the chosen accounts so a run of similar entries needs only a new amount.
      setLine('debit', 0, { amount: '' });
      update({ description: '' });
      amountRef.current?.focus();
    }
  };

  const picker = (side: Side, i: number) => {
    const id = state[side][i]!.accountId;
    return (
      <AccountPicker
        label={`${SIDE_LABEL[side]}科目${compound ? ` ${i + 1}行目` : ''}`}
        accounts={book.accounts}
        value={byId.has(id) ? (id as AccountId) : null}
        side={side}
        onChange={(next) => setLine(side, i, { accountId: next })}
        onAdd={onAddAccount}
      />
    );
  };

  const amountInput = (side: Side, i: number, ref?: Ref<HTMLInputElement>) => (
    <input
      ref={ref}
      type="number"
      min={1}
      step={1}
      inputMode="numeric"
      aria-label={`${SIDE_LABEL[side]}金額${compound ? ` ${i + 1}行目` : ''}`}
      value={state[side][i]!.amount}
      onChange={(e) => setLine(side, i, { amount: e.target.value })}
    />
  );

  const description = (
    <label>
      摘要
      <input
        type="text"
        placeholder="例：出張交通費"
        value={state.description}
        onChange={(e) => update({ description: e.target.value })}
      />
    </label>
  );

  const debitTotal = total(state.debit);
  const creditTotal = total(state.credit);
  const balanced = debitTotal > 0 && debitTotal === creditTotal;

  const actions = (
    <div className="form-actions">
      <button type="submit" className="primary" disabled={compound && !balanced}>{editing ? '更新' : '追加'}</button>
      {onCancel && <button type="button" className="icon-btn" onClick={onCancel}>取消</button>}
    </div>
  );

  return (
    <div className={`journal-editor${editing ? ' is-editing' : ''}`}>
      <div className="form-head">
        {heading}
        <label className="compound-toggle" title={canBeSingle ? undefined : '借方・貸方が1行ずつのときだけ単一仕訳に戻せます'}>
          <input
            type="checkbox"
            checked={compound}
            disabled={compound && !canBeSingle}
            onChange={(e) => switchMode(e.target.checked)}
          />
          複合仕訳
        </label>
      </div>
      <form
        className={`journal-form picker-host${compound ? ' is-compound' : ' jgrid'}`}
        autoComplete="off"
        onSubmit={submit}
        onKeyDown={(e) => e.key === 'Escape' && !e.defaultPrevented && onCancel?.()}
      >
        {compound ? (
          <>
            <div className="jno" title={editing ? '編集中の仕訳の番号' : '次の仕訳の番号'}>{number}</div>
            <div className="cform">
              <div className="cform-sides">
                {SIDES.map((side) => (
                  <div key={side} className={`cform-side cform-${side}`}>
                    <span className="field-label">{SIDE_LABEL[side]}科目</span>
                    <span className="field-label">{SIDE_LABEL[side]}金額</span>
                    {state[side].map((_, i) => (
                      <div key={i} className="cform-row">
                        {picker(side, i)}
                        {amountInput(side, i)}
                      </div>
                    ))}
                    <span className="cform-total-label">{SIDE_LABEL[side]}合計</span>
                    <span className="cform-total num-cell">{yen(side === 'debit' ? debitTotal : creditTotal)}</span>
                  </div>
                ))}
              </div>
              <p className={`cform-check${balanced ? ' ok' : debitTotal + creditTotal > 0 ? ' ng' : ''}`} aria-live="polite">
                {balanced
                  ? '✓ 借方合計 ＝ 貸方合計'
                  : debitTotal === 0 && creditTotal === 0
                    ? '借方・貸方の科目と金額を入力してください'
                    : `借方合計と貸方合計の差額 ${yen(Math.abs(debitTotal - creditTotal))}`}
              </p>
              <div className="cform-foot">
                {description}
                {actions}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="jno" title={editing ? '編集中の仕訳の番号' : '次の仕訳の番号'}>{number}</div>
            {SIDES.map((side) => (
              <div key={side} className="field">
                <span className="field-label">{SIDE_LABEL[side]}科目</span>
                {picker(side, 0)}
              </div>
            ))}
            <label>
              金額
              {amountInput('debit', 0, amountRef)}
            </label>
            {description}
            {actions}
          </>
        )}
      </form>

      {!compound && (
        // The pickers already show the badges as they will land; this line explains them.
        <div className="preview jgrid" aria-live="polite">
          <div />
          <div className="preview-note">
            {SIDES.flatMap((side) => {
              const acc = byId.get(state[side][0]!.accountId);
              return acc ? [`${SIDE_LABEL[side]}＝${CATEGORY[acc.category].label}の${effect(acc.category, side) > 0 ? '増加' : '減少'}`] : [];
            }).join(' ／ ')}
          </div>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
