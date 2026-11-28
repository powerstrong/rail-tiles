import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
// Base tokens, shared rules, responsive overrides, then theme overrides.
import './ui/tokens.css';
import './styles.css';
import './ui/art/art.css';
import './coverScreen.css';
import './phoneLayout.css';
import './theme.css';
import './ui/art/travel.css';
import { initializeTheme } from './theme';
import { listenForInstall } from './ui/InstallButton';

initializeTheme();
listenForInstall();
// Offline play once installed: cache what the game loads (production builds only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
