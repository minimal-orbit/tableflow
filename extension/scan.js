// Executed once in the active tab's isolated world.
function readTables() {
  const result = [];
  let slots = 0;
  let characters = 0;
  const visible = node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible';
  const tables = Array.from(document.querySelectorAll('table')).filter(visible);
  for (const table of tables) {
    const rows = Array.from(table.rows).filter(visible);
    if (rows.length + slots > 1000000) return {large:true};
    const grid = rows.map(() => []);
    let width = 0;
    let groupEnd = 0;
    for (let r = 0; r < rows.length; r++) {
      if (r === groupEnd) {
        groupEnd++;
        while (groupEnd < rows.length && rows[groupEnd].parentElement === rows[r].parentElement) groupEnd++;
      }
      let c = 0;
      for (const cell of Array.from(rows[r].cells)) {
        if (!visible(cell)) continue;
        while (grid[r][c] !== undefined) c++;
        const end = Math.min(groupEnd, r + (cell.rowSpan || groupEnd));
        const span = cell.colSpan;
        // Bound sparse expansions before allocating untrusted spans.
        if (slots + Math.max(width,c+span)*rows.length > 1000000) return {large:true};
        const value = cell.innerText.trim().replace(/\s+/gu, ' ');
        characters += value.length;
        if (characters > 8000000) return {large:true};
        for (let i = r; i < end; i++) {
          for (let j = c; j < c+span; j++) grid[i][j] = '';
        }
        grid[r][c] = value;
        c += span;
        width = Math.max(width, c);
      }
    }
    if (!width || !grid.some(row => row.some(Boolean))) continue;
    for (const row of grid) {
      for (let i=0; i<width; i++) row[i] ??= '';
    }
    slots += width * rows.length;
    const title = table.caption?.innerText || table.getAttribute('aria-label') || grid[0].slice(0,3).filter(Boolean).join(' · ');
    result.push({title:title.slice(0,70), grid, width});
  }
  return {tables:result};
}
