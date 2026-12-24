import { z } from 'zod';

const table = z.strictObject({
  rows: z.array(z.array(z.string().max(8192)).min(1).max(100)).min(1).max(1001),
  header: z.boolean(), index: z.number().int().min(1).max(12),
}).refine(t => t.rows.length > Number(t.header) && t.rows.every(r => r.length === t.rows[0]!.length));
export type Table = z.infer<typeof table>;
export const snapshot = z.strictObject({
  tables: z.array(table).max(12), skipped: z.number().int().nonnegative(),
  source: z.string().max(4096).regex(/^https?:\/\//),
}).refine(data => {
  let count = 0, chars = 0;
  for (const t of data.tables) for (const row of t.rows) for (const cell of row) {
    if (++count > 20000 || (chars += cell.length) > 500000) return false;
  }
  return true;
});
export type Snapshot = z.infer<typeof snapshot>;
export const request = z.union([
  z.strictObject({ type: z.literal('tables.open') }),
  z.strictObject({ type: z.literal('tables.take'), id: z.uuid() }),
]);
