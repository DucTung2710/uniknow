import '@fontsource/noto-sans/vietnamese-400.css';
import '@fontsource/noto-sans/vietnamese-500.css';
import '@fontsource/noto-sans/vietnamese-600.css';
import '@fontsource/noto-sans/vietnamese-700.css';
import '@fontsource/noto-sans/vietnamese-800.css';
import '@fontsource/noto-sans/vietnamese-900.css';
import '@fontsource/noto-sans/vietnamese-400-italic.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-500.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans/latin-800.css';
import '@fontsource/noto-sans/latin-900.css';
import '@fontsource/noto-sans/latin-400-italic.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { getCanonicalAppUrl } from './utils/canonicalAppUrl';

const canonicalUrl = typeof window !== 'undefined' ? getCanonicalAppUrl(window.location.href) : null;
if (canonicalUrl) window.location.replace(canonicalUrl);

// Purge legacy Service Worker caches & keep PWA worker updated without stale UI locks
if (typeof window !== 'undefined' && !canonicalUrl) {
  if ('caches' in window) {
    window.caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('g10_universe_'))
            .map((k) => window.caches.delete(k))
        )
      )
      .catch(() => undefined);
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => {
          // Ignore registration error in restricted preview contexts
        });
    });
  }
}

if (!canonicalUrl) createRoot(document.getElementById('root')!).render(<App />);
