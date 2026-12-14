// oramara/frontend/src/lib/fitTables.js
// Keeps admin tables inside the screen at every size. A table that is wider than the box it sits in
// gets the class is-stacked, which turns each row into a short list of "label  value" lines
// (styles.css), so nothing ever scrolls sideways. Labels come from the table's own header row.
// It watches the page, so tables that appear later (tabs, dropdowns opening, new data) are handled too.
import { useEffect } from 'react';

const ARROWS = /[▲▼↑↓▴▾⇅]/g;

// Copies each column's header text onto its cells as data-th, so the stacked view can show it
function labelCells(table) {
  const head = table.tHead?.rows[table.tHead.rows.length - 1];
  const names = [];
  if (head) {
    for (const th of head.cells) {
      const text = th.textContent.replace(ARROWS, '').trim();
      for (let i = 0; i < (th.colSpan || 1); i++) names.push(text);
    }
  }
  table.classList.toggle('fit-nohead', names.length === 0);
  for (const body of table.tBodies) {
    for (const row of body.rows) {
      let col = 0;
      for (const cell of row.cells) {
        const span = cell.colSpan || 1;
        const name = span === 1 ? names[col] : '';
        if (name) cell.setAttribute('data-th', name);
        else cell.removeAttribute('data-th');
        cell.classList.toggle('fit-full', span > 1);
        // A bare number as the row title reads better with its column name, so "3" shows as "Year 3"
        cell.classList.toggle('fit-prefix', col === 0 && Boolean(name) && /^\d+$/.test(cell.textContent.trim()));
        col += span;
      }
    }
  }
}

// True when the table, laid out as a normal table, is wider than its box or runs past the page
function overflows(table, pageRight) {
  const box = table.parentElement;
  const width = table.getBoundingClientRect().width;
  if (box && width > box.clientWidth + 1) return true;
  return table.getBoundingClientRect().right > pageRight + 1;
}

export function fitTables(root) {
  if (!root) return;
  const tables = [...root.querySelectorAll('table')].filter((t) => !t.closest('[data-fit="off"]'));
  if (!tables.length) return;
  const style = getComputedStyle(root);
  const pageRight = root.getBoundingClientRect().right - parseFloat(style.paddingRight || 0);

  // Write every label first, then lay every table out normally and read, then write the result,
  // so the browser only works out the layout once for all of them
  tables.forEach(labelCells);
  tables.forEach((t) => t.classList.remove('is-stacked'));
  const stack = tables.map((t) => t.offsetParent !== null && overflows(t, pageRight));
  tables.forEach((t, i) => t.classList.toggle('is-stacked', stack[i]));
}

// Runs fitTables on the element in ref whenever its width changes or its contents change
export function useFitTables(ref) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitTables(root));
    };
    let lastWidth = 0;
    const resize = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w !== lastWidth) {
        lastWidth = w;
        run();
      }
    });
    resize.observe(root);
    const changes = new MutationObserver(run);
    changes.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['open'] });
    // Fonts arriving can change widths after the first pass
    document.fonts?.ready.then(run);
    run();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      changes.disconnect();
    };
  }, [ref]);
}
