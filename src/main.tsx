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

// Register Offline Service Worker (PWA Module 8)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration error in restricted preview contexts
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
