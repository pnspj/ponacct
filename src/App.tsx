import { useEffect, useMemo, useReducer, useState } from 'react';
import { bookReducer, presetBook, type BookAction } from './domain/book';
import { DEFAULT_VIEW, loadSaved, loadSlots, save, saveSlots, type Saved, type Slots, type View } from './domain/storage';
import type { Book } from './domain/types';
import { AccountsDialog } from './ui/AccountsDialog';
import { DataMenu } from './ui/DataMenu';
import { DisplayDialog } from './ui/DisplayDialog';
import { OpeningDialog } from './ui/OpeningDialog';
import { applyTheme, buildTheme, loadPrefs, resolveDark, savePrefs, systemPrefersDark, type Prefs } from './theme/theme';
import { JournalPanel } from './ui/JournalPanel';
import { ResultView } from './ui/ResultView';

interface AppState extends Saved {
  /** Bumped when the whole book is replaced so panels remount with empty local form state. */
  readonly generation: number;
}

type AppAction =
  | BookAction
  | { type: 'view/set'; view: Partial<View> }
  | { type: 'app/load'; book: Book };

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'view/set':
      return { ...state, view: { ...state.view, ...action.view } };
    case 'app/load':
      return { ...state, book: action.book, generation: state.generation + 1 };
    default:
      return { ...state, book: bookReducer(state.book, action) };
  }
}

const init = (): AppState => ({
  ...(loadSaved(localStorage) ?? { book: presetBook(), view: DEFAULT_VIEW }),
  generation: 0,
});

export function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, init);
  const { book, view, generation } = state;

  useEffect(() => save(localStorage, { book, view }), [book, view]);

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

  return (
    <>
      <header className="app-header">
        <h1 className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
          ponacct
        </h1>
        <div className="header-actions">
          <DisplayDialog prefs={prefs} dark={dark} onChange={setPrefs} />
          <AccountsDialog book={book} dispatch={dispatch} />
          <OpeningDialog book={book} dispatch={dispatch} />
          <DataMenu
            book={book}
            onLoad={(next) => dispatch({ type: 'app/load', book: next })}
            slots={slots}
            onSlots={setSlots}
          />
        </div>
      </header>

      <main key={generation}>
        <div className="pane-grid">
          <div className="pane pane--journal"><JournalPanel
              book={book}
              dispatch={dispatch}
              view={view}
              onView={(v) => dispatch({ type: 'view/set', view: v })}
            /></div>
          <div className="pane pane--result">
            <ResultView book={book} view={view} onView={(v) => dispatch({ type: 'view/set', view: v })} />
          </div>
        </div>
      </main>
    </>
  );
}
