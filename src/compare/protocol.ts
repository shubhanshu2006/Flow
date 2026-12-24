import { z } from 'zod';

export const request = z.union([
  z.strictObject({ type: z.literal('compare.add') }),
  z.strictObject({ type: z.literal('compare.claim'), ticket: z.uuid() }),
]);
export const source = z.strictObject({
  tab: z.int().nonnegative(), documentId: z.string().min(1).max(128),
  url: z.string().max(8192).regex(/^https?:\/\//),
});
export type Source = z.infer<typeof source>;
export const snapshot = z.strictObject({
  title: z.string().max(240), text: z.string().max(60000), partial: z.boolean(),
  facts: z.array(z.tuple([z.string().max(80), z.string().max(240)])).max(40),
});
export type Snapshot = z.infer<typeof snapshot>;
