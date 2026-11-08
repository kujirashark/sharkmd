import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './i18n';
import './theme/tokens.css';
import './theme/themes.css';
import 'katex/dist/katex.min.css';

// Default to light theme on first paint (paper-first product direction).
document.documentElement.setAttribute('data-theme', 'light');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
