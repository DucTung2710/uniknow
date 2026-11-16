import '@fontsource/noto-sans/400.css';
import '@fontsource/noto-sans/500.css';
import '@fontsource/noto-sans/600.css';
import '@fontsource/noto-sans/700.css';
import '@fontsource/noto-sans/800.css';
import '@fontsource/noto-sans/900.css';
import '@fontsource/noto-sans/400-italic.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Purge legacy Service Worker caches & keep PWA worker updated without stale UI locks
if (typeof window !== 'undefined') {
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

createRoot(document.getElementById('root')!).render(<App />);
