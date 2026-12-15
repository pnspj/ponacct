import { useMemo, useReducer, useState, type ReactNode } from 'react';
import { bookReducer } from '../domain/book';
import { accountMap } from '../domain/ledger';
import { journalNumbers } from '../domain/reports';
import { buildBook, type BookSpec } from '../domain/samples';
import { defaultView, type PageKey, type View } from '../domain/storage';
import type { Book, Mode } from '../domain/types';
import { JournalEntryRow } from '../ui/JournalEntryRow';
import { JournalPanel } from '../ui/JournalPanel';
import { ModeContext } from '../ui/mode';
import { ResultView } from '../ui/ResultView';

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

interface Start {
  readonly label: string;
  readonly make: () => Book;
}

interface TryProps {
  /** Starting books; each gets a button that (re)starts from it. */
  starts: readonly Start[];
  /** The mode the books belong to: closing mode has its own pages and labels. Default: normal. */
  mode?: Mode;
  /** Result-pane page shown first. Default: the mode's first page. */
  page?: PageKey;
  /** Open the entry form in compound mode. */
  compound?: boolean;
  /** Show the entry form and history above the reports. */
  input?: boolean;
}

/**
 * A working copy of the app inside the guide: entry form, history and reports on an example book.
 * Nothing here is saved, and the app's own data is never touched.
 */
export function TryIt({ starts, mode = 'normal', page = defaultView(mode).page, compound = false, input = true }: TryProps) {
  const [run, setRun] = useState({ start: 0, generation: 0 });
  return (
    <div className="guide-try">
      <div className="guide-try-bar">
        <span className="guide-try-label">試してみる（この枠の中の操作は保存されません）</span>
        {starts.map((s, i) => (
          <button
            key={s.label}
            type="button"
            className="icon-btn"
            aria-pressed={i === run.start}
            onClick={() => setRun((r) => ({ start: i, generation: r.generation + 1 }))}
          >
            {s.label}
          </button>
        ))}
      </div>
      <ModeContext.Provider value={mode}>
        <Workbench key={`${run.start}-${run.generation}`} start={starts[run.start]!} mode={mode} page={page} compound={compound} input={input} />
      </ModeContext.Provider>
    </div>
  );
}

function Workbench({ start, mode, page, compound, input }: { start: Start; mode: Mode; page: PageKey; compound: boolean; input: boolean }) {
  const [book, dispatch] = useReducer(bookReducer, undefined, start.make);
  const [view, setView] = useState<View>({ ...defaultView(mode), page, compoundForm: compound });
  const onView = (patch: Partial<View>) => setView((v) => ({ ...v, ...patch }));
  return (
    <div className="guide-try-body">
      {input && (
        <div className="pane">
          <JournalPanel book={book} dispatch={dispatch} view={view} onView={onView} />
        </div>
      )}
      <div className="pane">
        <ResultView book={book} view={view} onView={onView} />
      </div>
    </div>
  );
}

/** A short highlighted aside. */
export const Tip = ({ children }: { children: ReactNode }) => <p className="guide-tip">{children}</p>;
