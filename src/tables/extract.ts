// Injected by chrome.scripting in the isolated world. Keep this function self-contained.
export function extractTables(expectedUrl: string) {
  if (location.href !== expectedUrl) return null;
  const tables: { rows: string[][]; header: boolean; index: number }[] = [];
  let skipped = 0;
  let cellsLeft = 20000;
  let charsLeft = 500000;
  let nodesLeft = 80000;
  function visible(el: Element) {
    return !el.closest('[hidden],[aria-hidden="true" i],[inert]') &&
      el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      getComputedStyle(el).visibility === 'visible';
  }
  function cellText(cell: HTMLTableCellElement) {
    const parts: string[] = [];
    let size = 0;
    function visit(node: Node, depth: number) {
      if (--nodesLeft < 0 || depth > 48) throw Error();
      if (node instanceof Text) {
        size += node.length;
        charsLeft -= node.length;
        if (size > 8192 || charsLeft < 0) throw Error();
        parts.push(node.data);
      } else if (node instanceof Element) {
        if (node.matches('input,textarea,select,button,script,style,template,svg,canvas,iframe,[contenteditable],[role=textbox]') ||
            !visible(node)) return;
        if (node.tagName === 'BR') parts.push(' ');
        const block = getComputedStyle(node).display === 'block';
        if (block) parts.push(' ');
        for (const child of node.childNodes) visit(child, depth + 1);
        if (block) parts.push(' ');
      }
    }
    visit(cell, 0);
    return parts.join('').replace(/\s+/g, ' ').trim();
  }
  const candidates = document.getElementsByTagName('table');
  for (let i = 0; i < Math.min(candidates.length, 12); i++) {
    const table = candidates[i]!;
    try {
      if (!visible(table) || table.closest('[contenteditable]') || table.querySelector('table') ||
          table.parentElement?.closest('table') || table.rows.length > 1001) throw Error();
      const rows: string[][] = [];
      let header = false;
      for (const row of table.rows) {
        if (!visible(row)) continue;
        const width = row.cells.length;
        if (!width || width > 100 || (rows.length && width !== rows[0]!.length) ||
            (cellsLeft -= width) < 0) throw Error();
        const cells = Array.from(row.cells);
        if (cells.some(c => c.rowSpan !== 1 || c.colSpan !== 1)) throw Error();
        if (!rows.length) header = row.parentElement?.tagName === 'THEAD' || cells.every(c => c.tagName === 'TH');
        rows.push(cells.map(cellText));
      }
      if (rows.length <= Number(header) || !rows.some(r => r.some(Boolean))) throw Error();
      tables.push({ rows, header, index: i + 1 });
    } catch { skipped++; }
  }
  return { tables, skipped: skipped + Math.max(0, candidates.length - 12) };
}
