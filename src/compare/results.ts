import type { Snapshot } from './protocol';

export function snippets(text: string, query: string) {
  const term = query.trim().replace(/\s+/g,' ');
  if (!term) return [];
  const pattern = new RegExp(term.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), 'giu');
  const hits = [];
  for (const m of text.matchAll(pattern)) {
    const start = m.index;
    const end = start + m[0].length;
    hits.push({ before: text.slice(Math.max(0,start - 65),start), match: m[0], after: text.slice(end,end + 90) });
    if (hits.length === 10) break;
  }
  return hits;
}

export function comparison(pages: Snapshot[]) {
  const fields = new Map<string, { name: string; values: string[][] }>();
  pages.forEach((page,i) => {
    for (const [name,value] of page.facts) {
      const key = name.toLowerCase();
      const row = fields.get(key) ?? { name, values: pages.map(() => [] as string[]) };
      if (!row.values[i]!.includes(value)) row.values[i]!.push(value);
      fields.set(key,row);
    }
  });
  return Array.from(fields.values(), ({name,values}) => ({
    name, values, different: new Set(values.map(v => JSON.stringify(v))).size > 1,
  }));
}
