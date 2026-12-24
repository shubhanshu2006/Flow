import type { Table } from './protocol';

export function headings(table: Table, header: boolean) {
  const used = new Set<string>();
  return table.rows[0]!.map((cell, i) => {
    const base = (header && cell.trim()) || 'Column ' + (i + 1);
    let title = base;
    for (let n = 2; used.has(title); n++) title = base + ' (' + n + ')';
    used.add(title);
    return title;
  });
}

export function project(table: Table, header: boolean, selected: number[], dedupe: boolean, source?: string) {
  const names = headings(table, header);
  const columns = selected.map(i => names[i]!);
  if (source) {
    let name = 'Source URL';
    for (let n = 2; columns.includes(name); n++) name = 'Source URL (' + n + ')';
    columns.push(name);
  }
  const rows: string[][] = [];
  const seen = new Set<string>();
  for (const row of table.rows.slice(Number(header))) {
    const values = selected.map(i => row[i]!);
    if (dedupe) {
      const key = JSON.stringify(values);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (source) values.push(source);
    rows.push(values);
  }
  return { columns, rows };
}

export type Dataset = ReturnType<typeof project>;
export type Format = 'xlsx' | 'csv' | 'json' | 'md';

function csv(cell: string) {
  const safe = /^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(cell) ? "'" + cell : cell;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function markdown(cell: string) {
  return cell.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\|\x60*_[\]~]/g, '\\$&').replace(/[\r\n]+/g, ' ');
}

export function serialize({ columns, rows }: Dataset, format: Exclude<Format, 'xlsx'>) {
  if (format === 'json') {
    if (JSON.stringify(columns).length * rows.length > 4000000) throw Error('Repeated headers too large');
    return JSON.stringify(rows.map(row =>
      Object.fromEntries(columns.map((key,i) => [key, row[i]]))), null, 2);
  }
  if (format === 'csv') return '\uFEFF' + [columns, ...rows].map(r => r.map(csv).join(',')).join('\r\n') + '\r\n';
  const line = (r: string[]) => '| ' + r.map(markdown).join(' | ') + ' |';
  return [line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n') + '\n';
}
