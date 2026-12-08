import { useEffect, useReducer } from 'react';
import { bookReducer, presetBook, type BookAction } from './domain/book';
import { DEFAULT_VIEW, loadSaved, save, type Saved, type Tab, type View } from './domain/storage';
import type { Book } from './domain/types';
import { AccountsPanel } from './ui/AccountsPanel';
import { DataMenu } from './ui/DataMenu';
import { JournalPanel } from './ui/JournalPanel';
import { ResultView } from './ui/ResultView';

interface AppState extends Saved {
  /** Bumped when the whole book is replaced so panels remount with empty local form state. */
  readonly generation: number;
}

type AppAction =
  | BookAction
  | { type: 'tab/select'; tab: Tab }
  | { type: 'view/set'; view: Partial<View> }
  | { type: 'app/load'; book: Book };

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'tab/select':
      return { ...state, tab: action.tab };
    case 'view/set':
      return { ...state, view: { ...state.view, ...action.view } };
    case 'app/load':
      return { ...state, book: action.book, generation: state.generation + 1 };
    default:
      return { ...state, book: bookReducer(state.book, action) };
  }
}

const init = (): AppState => ({
  ...(loadSaved(localStorage) ?? { book: presetBook(), tab: 'journal', view: DEFAULT_VIEW }),
  generation: 0,
});

const TABS: { key: Tab; label: string }[] = [
  { key: 'journal', label: '仕訳・帳票' },
  { key: 'accounts', label: '勘定科目一覧' },
];

export function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, init);
  const { book, tab, view, generation } = state;

  useEffect(() => save(localStorage, { book, tab, view }), [book, tab, view]);

  return (
    <>
      <header className="app-header">
        <h1 className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
          ponacct
        </h1>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`tab${tab === t.key ? ' is-active' : ''}`}
              onClick={() => dispatch({ type: 'tab/select', tab: t.key })}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <DataMenu book={book} onLoad={(next) => dispatch({ type: 'app/load', book: next })} />
      </header>

      <main key={generation}>
        <section className="tab-panel" hidden={tab !== 'journal'}>
          <div className="pane-grid">
            <div className="pane"><JournalPanel book={book} dispatch={dispatch} /></div>
            <div className="pane">
              <ResultView book={book} view={view} onView={(v) => dispatch({ type: 'view/set', view: v })} />
            </div>
          </div>
        </section>
        <section className="tab-panel" hidden={tab !== 'accounts'}>
          <AccountsPanel book={book} dispatch={dispatch} />
        </section>
      </main>
    </>
  );
}
