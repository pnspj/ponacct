import { useEffect, type MouseEvent } from 'react';
import { DisplayDialog } from '../ui/DisplayDialog';
import { useThemePrefs } from '../ui/useThemePrefs';
import { Badges } from './sections/Badges';
import { Basics } from './sections/Basics';
import { Colors } from './sections/Colors';
import { Features } from './sections/Features';
import { Quick } from './sections/Quick';
import { Study } from './sections/Study';

const SECTIONS = [
  { id: 'quick', title: '時間のない人へ' },
  { id: 'badges', title: 'バッジの読み方' },
  { id: 'basics', title: 'ponacct の基本' },
  { id: 'features', title: 'ponacct の機能' },
  { id: 'colors', title: '自分の色で覚える' },
  { id: 'study', title: '簿記の課題に使う' },
] as const;

/** Section links are `#guide/<id>`: they stay on the guide route and scroll to the section. */
const sectionOf = (hash: string) => (hash.startsWith('#guide/') ? hash.slice('#guide/'.length) : null);

const scrollTo = (id: string, smooth: boolean) =>
  document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });

/** The guide: how to use ponacct for bookkeeping practice, drawn with the reader's own colors. */
export function Guide() {
  const { prefs, setPrefs, dark } = useThemePrefs();

  useEffect(() => {
    const previous = document.title;
    document.title = 'ガイド｜ponacct';
    // Opened (or reloaded) on a section link: go there once the page is drawn.
    const initial = sectionOf(window.location.hash);
    if (initial) scrollTo(initial, false);
    return () => {
      document.title = previous;
    };
  }, []);

  // One handler for every in-guide link (table of contents and cross references).
  const onClick = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest('a');
    const id = link && sectionOf(link.getAttribute('href') ?? '');
    if (!id || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    window.history.replaceState(null, '', `#guide/${id}`);
    scrollTo(id, true);
  };

  return (
    <>
      <header className="app-header">
        <h1 className="logo">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
          ponacct <span className="logo-sub">ガイド</span>
        </h1>
        <div className="header-actions">
          <DisplayDialog prefs={prefs} dark={dark} onChange={setPrefs} />
          <a className="icon-btn header-btn" href="./">アプリを開く</a>
        </div>
      </header>

      <main className="guide" onClick={onClick}>
        <p className="guide-lead">
          ponacct は、仕訳を入力すると、勘定科目の分類と増減が色と形でわかり、5要素のバランスと帳票にすぐ反映される、複式簿記の学習アプリです。このガイドでは、簿記の課題に ponacct をどう使えるかを紹介します。図はあなたの表示設定の色で描かれます。
        </p>
        <nav className="guide-toc" aria-label="目次">
          <ol>
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#guide/${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <Quick />
        <Badges />
        <Basics />
        <Features />
        <Colors prefs={prefs} dark={dark} onPrefs={setPrefs} />
        <Study />

        <footer className="guide-footer">
          <a href="./terms.html" target="_blank" rel="noopener">利用規約・制限事項</a>
          <a href="https://github.com/pnspj/ponacct" target="_blank" rel="noopener">GitHub</a>
        </footer>
      </main>
    </>
  );
}
