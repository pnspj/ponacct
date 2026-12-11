import { useEffect, useMemo, useState } from 'react';
import { applyTheme, buildTheme, loadPrefs, PREFS_KEY, resolveDark, savePrefs, systemPrefersDark, type Prefs } from '../theme/theme';

/**
 * Display preferences, applied to the document and saved. Shared by the app and the guide;
 * a change saved in another tab (the guide is opened in its own tab) is picked up here too.
 */
export function useThemePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs(localStorage));
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    // Fires only for writes from other tabs, so saving the same value back cannot loop.
    const onStorage = (e: StorageEvent) => e.key === PREFS_KEY && setPrefs(loadPrefs(localStorage));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const dark = prefs.brightness === 'system' ? systemDark : resolveDark(prefs.brightness);
  const theme = useMemo(() => buildTheme(prefs, dark), [prefs, dark]);
  useEffect(() => applyTheme(document.documentElement, theme), [theme]);
  useEffect(() => savePrefs(localStorage, prefs), [prefs]);

  return { prefs, setPrefs, dark };
}
