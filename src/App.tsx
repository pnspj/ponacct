import { useEffect, useReducer } from 'react';
import { bookReducer, presetBook, type BookAction } from './domain/book';
import { loadSaved, save, type Saved, type Tab } from './domain/storage';
import { AccountsPanel } from './ui/AccountsPanel';
import { BalancePanel } from './ui/BalancePanel';
import { JournalPanel } from './ui/JournalPanel';

interface AppState extends Saved {
  /** Bumped on reset so panels remount with empty local form state. */
  readonly generation: number;
}

type AppAction = BookAction | { type: 'tab/select'; tab: Tab } | { type: 'app/reset' };

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'tab/select':
      return { ...state, tab: action.tab };
    case 'app/reset':
      return { ...state, book: presetBook(), generation: state.generation + 1 };
    default:
      return { ...state, book: bookReducer(state.book, action) };
  }
}

const init = (): AppState => ({
  ...(loadSaved(localStorage) ?? { book: presetBook(), tab: 'journal' }),
  generation: 0,
});

const TABS: { key: Tab; label: string }[] = [
  { key: 'journal', label: '仕訳入力・バランス' },
  { key: 'accounts', label: '勘定科目一覧' },
];

export function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, init);
  const { book, tab, generation } = state;

  useEffect(() => save(localStorage, { book, tab }), [book, tab]);

  const reset = () => {
    if (window.confirm('仕訳と勘定科目をすべて初期状態に戻します。よろしいですか？')) dispatch({ type: 'app/reset' });
  };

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
        <button type="button" className="icon-btn danger header-reset" onClick={reset}>初期状態に戻す</button>
      </header>

      <main key={generation}>
        <section className="tab-panel" hidden={tab !== 'journal'}>
          <div className="pane-grid">
            <div className="pane"><JournalPanel book={book} dispatch={dispatch} /></div>
            <div className="pane"><BalancePanel book={book} /></div>
          </div>
        </section>
        <section className="tab-panel" hidden={tab !== 'accounts'}>
          <AccountsPanel book={book} dispatch={dispatch} />
        </section>
      </main>
    </>
  );
}
