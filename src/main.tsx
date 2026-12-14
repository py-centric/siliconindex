import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './web-guidance.css';
import './index.css';
import App from './App.tsx';
import { trackCookielessEvent } from './utils/pcAnalytics.ts';

trackCookielessEvent('siliconindex', 'pageview');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <footer className="web-footer">
      Built by PyCentric | SiliconIndex Hardware Intelligence | Zero-CDN Sovereign Static SPA
    </footer>
  </StrictMode>,
);
