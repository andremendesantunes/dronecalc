import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// On phones, .stack tables show each cell with its column name.
new MutationObserver(() => {
  for (const c of document.querySelectorAll<HTMLTableCellElement>('.stack td:not([data-l])')) {
    const t = c.closest('table');
    c.dataset.l = t?.rows[0]?.cells[c.cellIndex]?.textContent ?? '';
  }
}).observe(document.body, { childList: true, subtree: true });
