import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react';
import { CATEGORIES, STATEMENT_LABEL, type CategoryKey, type Side } from '../domain/categories';
import { accountMap, accountsIn } from '../domain/ledger';
import { journalNumbers } from '../domain/reports';
import { buildBook, SAMPLES, type BookSpec } from '../domain/samples';
import { MODE_LABEL, type AccountId, type Book, type Mode } from '../domain/types';
import { Badge } from '../ui/Badge';
import { JournalForm } from '../ui/JournalForm';
import { JournalEntryRow } from '../ui/JournalEntryRow';
import { ModeContext } from '../ui/mode';

/** Journal entries drawn exactly as in the history, read-only. `pick` limits them to some numbers (1-based). */
export function Entries({ spec, pick }: { spec: BookSpec; pick?: readonly number[] }) {
  const book = useMemo(() => buildBook(spec), [spec]);
  const byId = accountMap(book);
  const numbers = journalNumbers(book);
  const shown = pick ? pick.map((n) => book.journals[n - 1]!) : book.journals;
  return (
    <ol className="journal-list guide-entries">
      {shown.map((j) => (
        <JournalEntryRow key={j.id} entry={j} number={numbers.get(j.id)} accounts={byId} />
      ))}
    </ol>
  );
}

/** Swallows clicks and submits before they reach the app's handlers inside a figure. */
const stop = (e: SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/**
 * A piece of the real app drawn as a picture: the reader's colors, but nothing to click. Not `inert`, so a wide
 * report can still be scrolled sideways; the controls ignore the pointer (CSS) and clicks stop here.
 * Anything that moves is better tried in the app itself (see SampleLinks).
 */
export function Figure({ mode = 'normal', caption, children }: { mode?: Mode; caption?: string | undefined; children: ReactNode }) {
  return (
    <figure className="guide-figure">
      <div className="guide-figure-body" onClickCapture={stop} onSubmitCapture={stop}>
        <ModeContext.Provider value={mode}>{children}</ModeContext.Provider>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** For the handlers a report in a Figure needs: its clicks never arrive anyway. */
export const noop = () => {};

const noAccount = (): AccountId => {
  throw new Error('The guide adds no accounts');
};

/**
 * The entry form filled in with entry `pick` (1-based) of `spec`, as it looks just before 追加 is pressed.
 * Single or compound is fixed by `compound`; nothing in it responds (see Figure).
 */
export function FormFigure({ spec, pick, compound, caption }: { spec: BookSpec; pick: number; compound: boolean; caption?: string }) {
  const book = useMemo(() => buildBook(spec), [spec]);
  const entry = book.journals[pick - 1]!;
  return (
    <Figure caption={caption}>
      <div className="guide-form">
        <JournalForm
          book={book}
          initial={entry}
          number={pick}
          compound={compound}
          heading={<span className="guide-form-heading">仕訳入力</span>}
          onSubmit={noop}
          onAddAccount={noAccount}
        />
      </div>
    </Figure>
  );
}

interface PickerListProps {
  book: Book;
  categories: readonly CategoryKey[];
  /** Draw every account as it would land on this side, as the open picker of that side does. */
  side?: Side | undefined;
  /** The account shown as chosen. */
  selected?: AccountId | undefined;
  style?: CSSProperties | undefined;
}

/**
 * Some groups of the account picker's open list, with each group's ＋. Drawn with the picker's own classes
 * rather than an open AccountPicker, which would take the focus and close on the first click elsewhere.
 */
function PickerList({ book, categories, side, selected, style }: PickerListProps) {
  return (
    <div className="picker-pop guide-picker" style={style}>
      {CATEGORIES.filter((c) => categories.includes(c.key)).map((c) => {
        const rows = accountsIn(book.accounts, c.key);
        const shape = c.statement.toLowerCase();
        return (
          <div key={c.key} className={`picker-group cat-${c.key}`}>
            <div className="picker-group-head">
              <span className="picker-toggle">
                <span className="picker-chevron" aria-hidden>▾</span>
                {`${c.label}（${STATEMENT_LABEL[c.statement]}）`}
                <small>{rows.length}</small>
              </span>
            </div>
            <div className="picker-options">
              {rows.map((a) => (
                <div key={a.id} className={`picker-option is-${shape}${a.id === selected ? ' is-selected' : ''}`}>
                  <Badge name={a.name} category={a.category} id={a.id} {...(side ? { side } : {})} />
                </div>
              ))}
              <div className={`picker-add is-${shape}`} aria-label={`${c.label}の科目を追加`}>＋</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Part of the account picker's open list on its own (the accounts page). */
export function PickerFigure({ spec, categories, caption }: { spec: BookSpec; categories: readonly CategoryKey[]; caption?: string }) {
  const book = useMemo(() => buildBook(spec), [spec]);
  return (
    <Figure caption={caption}>
      <PickerList book={book} categories={categories} />
    </Figure>
  );
}

/**
 * The single-entry form filled in with entry `pick` of `spec`, its debit picker open over the preview line as in
 * the app: the list draws each account as it would land on the debit side, the chosen one marked. The list sits
 * where the app's popup would, just under the form, so its place is measured once the form is laid out.
 */
export function PickingFigure({ spec, pick, categories, caption }: { spec: BookSpec; pick: number; categories: readonly CategoryKey[]; caption?: string }) {
  const book = useMemo(() => buildBook(spec), [spec]);
  const entry = book.journals[pick - 1]!;
  const hostRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    const form = host?.querySelector('form');
    const list = listRef.current;
    if (!host || !form || !list) return;
    const measure = () => {
      const top = form.offsetTop + form.offsetHeight + 6;
      setPlace({ top, height: top + list.offsetHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  return (
    <Figure caption={caption}>
      <div ref={hostRef} className="guide-form guide-picking" style={place ? { minHeight: place.height } : undefined}>
        <JournalForm
          book={book}
          initial={entry}
          number={pick}
          compound={false}
          heading={<span className="guide-form-heading">仕訳入力</span>}
          onSubmit={noop}
          onAddAccount={noAccount}
        />
        <div ref={listRef} className="guide-picking-list" style={place ? { top: place.top } : undefined}>
          <PickerList book={book} categories={categories} side="debit" selected={entry.debits[0]!.accountId} />
        </div>
      </div>
    </Figure>
  );
}

/** A short highlighted aside. */
export const Tip = ({ children }: { children: ReactNode }) => <p className="guide-tip">{children}</p>;

/** What each sample lets the reader see, beside its button. */
const SAMPLE_NOTE: Record<string, string> = {
  shop: '開始残高と1か月分の仕訳（複合仕訳を含む21件）。5要素バランス・元帳・試算表・損益計算書・貸借対照表がすぐに見られます。',
  closing: '簿記3級の第3問の形の問題。前T/Bと決算整理仕訳から、精算表・後T/B・財務諸表ができるまでを追えます。',
};

/** Buttons that open the app with a sample loaded (`#sample=<key>`, read by the app on start). */
export function SampleLinks({ only }: { only?: string }) {
  return (
    <ul className="guide-samples">
      {SAMPLES.filter((s) => !only || s.key === only).map((s) => (
        <li key={s.key}>
          <a className="icon-btn guide-sample-btn" href={`./#sample=${s.key}`}>
            {s.label}
            <span className="guide-sample-mode">{MODE_LABEL[s.mode]}モード</span>
          </a>
          <p>{SAMPLE_NOTE[s.key]}</p>
        </li>
      ))}
    </ul>
  );
}

/** Terms and the repository, at the end of every guide page. */
export const GuideFooter = () => (
  <footer className="guide-footer">
    <a href="./terms.html" target="_blank" rel="noopener">利用規約・制限事項</a>
    <a href="https://github.com/pnspj/ponacct" target="_blank" rel="noopener">GitHub</a>
  </footer>
);
