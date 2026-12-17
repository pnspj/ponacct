import { useEffect, useLayoutEffect, useState } from 'react';
import { saveWelcomed } from '../domain/storage';
import { DisplayDialog } from '../ui/DisplayDialog';
import { useThemePrefs } from '../ui/useThemePrefs';
import { Landing } from './Landing';
import { GROUPS, PAGES, pageHref, parseRoute, type GuidePage } from './pages';
import { GuideFooter } from './parts';

const BASE_TITLE = 'ponacct ガイド';

function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return { hash, ...parseRoute(hash) };
}

/** The sidebar: every page by group, the current one marked. */
function Sidebar({ current, open, onClose }: { current: GuidePage; open: boolean; onClose: () => void }) {
  return (
    <>
      <nav className={`guide-nav${open ? ' is-open' : ''}`} aria-label="ガイドの目次">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.pages.map((p) => (
                <li key={p.id}>
                  <a href={pageHref(p.id)} aria-current={p.id === current.id ? 'page' : undefined}>
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      {open && <div className="guide-nav-backdrop" onClick={onClose} />}
    </>
  );
}

/** Previous and next page in sidebar order; before the first page comes the landing page. */
function Pager({ current }: { current: GuidePage }) {
  const i = PAGES.indexOf(current);
  const prev = PAGES[i - 1];
  const next = PAGES[i + 1];
  return (
    <nav className="guide-pager" aria-label="前後のページ">
      <a className="guide-pager-prev" href={prev ? pageHref(prev.id) : '#guide'}>
        <span>前へ</span>
        {prev ? prev.title : 'ガイドのトップ'}
      </a>
      {next && (
        <a className="guide-pager-next" href={pageHref(next.id)}>
          <span>次へ</span>
          {next.title}
        </a>
      )}
    </nav>
  );
}

/** The guide: a landing page and short pages with a sidebar, drawn with the reader's own colors. */
export function Guide() {
  const { prefs, setPrefs, dark } = useThemePrefs();
  const { hash, page, heading } = useRoute();
  const [navOpen, setNavOpen] = useState(false);

  // Whoever reached the guide needs no welcome pointing them here.
  useEffect(() => saveWelcomed(localStorage), []);

  useEffect(() => {
    const previous = document.title;
    return () => {
      document.title = previous;
    };
  }, []);

  // Each link starts at the top of its page, or at the heading it names.
  useLayoutEffect(() => {
    setNavOpen(false);
    document.title = page ? `${page.title}｜${BASE_TITLE}` : BASE_TITLE;
    const target = heading ? document.getElementById(heading) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash, page, heading]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  return (
    <>
      <header className="app-header guide-header">
        {page && (
          <button type="button" className="icon-btn guide-menu-btn" aria-label="目次" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>
            ☰
          </button>
        )}
        <a className="logo guide-logo" href="#guide">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={22} height={22} />
          ponacct <span className="logo-sub">ガイド</span>
        </a>
        <div className="header-actions">
          <DisplayDialog prefs={prefs} dark={dark} onChange={setPrefs} />
          <a className="icon-btn header-btn" href="./">アプリを開く</a>
        </div>
      </header>

      {page ? (
        <div className="guide-shell">
          <Sidebar current={page} open={navOpen} onClose={() => setNavOpen(false)} />
          <main className="guide-main">
            <article className="guide-article">
              <p className="guide-kicker">{page.group}</p>
              <h1>{page.title}</h1>
              <page.Body prefs={prefs} dark={dark} onPrefs={setPrefs} />
            </article>
            <Pager current={page} />
            <GuideFooter />
          </main>
        </div>
      ) : (
        <Landing />
      )}
    </>
  );
}
