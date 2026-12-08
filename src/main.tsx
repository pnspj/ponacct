import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme, buildTheme, loadPrefs, resolveDark } from './theme/theme';
import './styles.css';

// Apply the saved theme before the first render so the UI never shows the default colors first.
const prefs = loadPrefs(localStorage);
applyTheme(document.documentElement, buildTheme(prefs, resolveDark(prefs.brightness)));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
