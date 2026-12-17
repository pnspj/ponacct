import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Guide } from './guide/Guide';
import { applyTheme, buildTheme, loadPrefs, resolveDark } from './theme/theme';
import './styles.css';

// Apply the saved theme before the first render so the UI never shows the default colors first.
const prefs = loadPrefs(localStorage);
applyTheme(document.documentElement, buildTheme(prefs, resolveDark(prefs.brightness)));

const isGuide = () => window.location.hash.startsWith('#guide');

// The social card exists only on the dev server (scripts/brand-images.sh); the build drops it.
const OgCard = import.meta.env.DEV ? lazy(() => import('./og/OgCard').then((m) => ({ default: m.OgCard }))) : null;

/** The guide lives in the same app (so it shares the display settings) under #guide, opened in its own tab. */
function Root() {
  const [guide, setGuide] = useState(isGuide);
  useEffect(() => {
    const onHash = () => setGuide(isGuide());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  if (OgCard && window.location.hash === '#og') {
    return (
      <Suspense>
        <OgCard />
      </Suspense>
    );
  }
  return guide ? <Guide /> : <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
