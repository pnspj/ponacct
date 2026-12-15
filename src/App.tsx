import { useEffect, useMemo, useReducer, useState } from 'react';
import { bookReducer, presetBook, type BookAction } from './domain/book';
import {
  defaultView,
  loadMode,
  loadSaved,
  loadSlots,
  save,
  saveMode,
  saveSlots,
  type Saved,
  type Slots,
  type View,
} from './domain/storage';
import { MODE_LABEL, MODES, type Book, type Mode } from './domain/types';
import { AccountsDialog } from './ui/AccountsDialog';
import { DataMenu } from './ui/DataMenu';
import { DisplayDialog } from './ui/DisplayDialog';
import { ModeContext } from './ui/mode';
import { OpeningDialog } from './ui/OpeningDialog';
import { TrialDialog } from './ui/TrialDialog';
import { applyTheme, buildTheme, loadPrefs, resolveDark, savePrefs, systemPrefersDark, type Prefs } from './theme/theme';
import { JournalPanel } from './ui/JournalPanel';
import { ResultView } from './ui/ResultView';
import { TitleInput } from './ui/TitleInput';

/** The page title from index.html, shown while the data has no name. */
const BASE_TITLE = document.title;

interface AppState {
  readonly mode: Mode;
  /** Each mode's own book and screen state; switching modes only changes which one is shown. */
  readonly saved: Readonly<Record<Mode, Saved>>;
  /** Bumped when the shown book is replaced so panels remount with empty local form state. */
  readonly generation: number;
}

type AppAction =
  | BookAction
  | { type: 'view/set'; view: Partial<View> }
  | { type: 'app/mode'; mode: Mode }
  /** Replace one mode's book (sample, save slot, reset) and show that mode. */
  | { type: 'app/load'; mode: Mode; book: Book }
  /** Replace the books a file brought and show its mode. */
  | { type: 'app/import'; books: { readonly normal: Book; readonly closing?: Book }; mode: Mode };

function appReducer(state: AppState, action: AppAction): AppState {
  const put = (mode: Mode, patch: Partial<Saved>): AppState['saved'] => ({ ...state.saved, [mode]: { ...state.saved[mode], ...patch } });
  const current = state.saved[state.mode];
  switch (action.type) {
    case 'view/set':
      return { ...state, saved: put(state.mode, { view: { ...current.view, ...action.view } }) };
    case 'app/mode':
      return action.mode === state.mode ? state : { ...state, mode: action.mode, generation: state.generation + 1 };
    case 'app/load':
      return { mode: action.mode, saved: put(action.mode, { book: action.book }), generation: state.generation + 1 };
    case 'app/import': {
      const normal = { ...state.saved.normal, book: action.books.normal };
      const closing = action.books.closing ? { ...state.saved.closing, book: action.books.closing } : state.saved.closing;
      return { mode: action.mode, saved: { normal, closing }, generation: state.generation + 1 };
    }
    default:
      return { ...state, saved: put(state.mode, { book: bookReducer(current.book, action) }) };
  }
}

const init = (): AppState => {
  const of = (mode: Mode): Saved => loadSaved(localStorage, mode) ?? { book: presetBook(mode), view: defaultView(mode) };
  return { mode: loadMode(localStorage), saved: { normal: of('normal'), closing: of('closing') }, generation: 0 };
};

export function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, init);
  const { mode, saved, generation } = state;
  const { book, view } = saved[mode];

  useEffect(() => save(localStorage, saved.normal, 'normal'), [saved.normal]);
  useEffect(() => save(localStorage, saved.closing, 'closing'), [saved.closing]);
  useEffect(() => saveMode(localStorage, mode), [mode]);

  const [slots, setSlots] = useState<Slots>(() => loadSlots(localStorage));
  useEffect(() => saveSlots(localStorage, slots), [slots]);

  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs(localStorage));
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const dark = prefs.brightness === 'system' ? systemDark : resolveDark(prefs.brightness);
  const theme = useMemo(() => buildTheme(prefs, dark), [prefs, dark]);
  useEffect(() => applyTheme(document.documentElement, theme), [theme]);
  useEffect(() => savePrefs(localStorage, prefs), [prefs]);

  const onView = (v: Partial<View>) => dispatch({ type: 'view/set', view: v });
  const onTitle = (title: string) => dispatch({ type: 'book/title', title });

  // The browser tab tells pieces of work apart too.
  useEffect(() => {
    document.title = book.title ? `${book.title}｜ponacct` : BASE_TITLE;
  }, [book.title]);

  return (
    <ModeContext.Provider value={mode}>
      <header className="app-header">
        <h1 className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
          ponacct
        </h1>
        {/* Left: what belongs to the current mode. Right: what all modes share. */}
        <div className={`mode-group mode-group--${mode}`}>
          <div className="seg mode-switch" role="group" aria-label="モード">
            {MODES.map((m) => (
              <button key={m} type="button" aria-pressed={m === mode} onClick={() => dispatch({ type: 'app/mode', mode: m })}>
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
          <AccountsDialog key={`accounts-${mode}`} book={book} dispatch={dispatch} />
          {mode === 'normal' ? <OpeningDialog book={book} dispatch={dispatch} /> : <TrialDialog book={book} dispatch={dispatch} />}
          <TitleInput key={`title-${mode}-${generation}`} title={book.title} onChange={onTitle} />
        </div>
        <div className="header-actions">
          <DisplayDialog prefs={prefs} dark={dark} onChange={setPrefs} />
          <DataMenu
            mode={mode}
            books={{ normal: saved.normal.book, closing: saved.closing.book }}
            onLoad={(m, next) => dispatch({ type: 'app/load', mode: m, book: next })}
            onTitle={onTitle}
            onImport={(books, m) => dispatch({ type: 'app/import', books, mode: m })}
            slots={slots}
            onSlots={setSlots}
          />
        </div>
      </header>

      <main key={`${mode}-${generation}`}>
        <div className="pane-grid">
          <div className="pane pane--journal">
            <JournalPanel book={book} dispatch={dispatch} view={view} onView={onView} />
          </div>
          <div className="pane pane--result">
            <ResultView book={book} view={view} onView={onView} />
          </div>
        </div>
      </main>
    </ModeContext.Provider>
  );
}
