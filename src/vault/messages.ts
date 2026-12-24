import { z } from 'zod';
import { maxBytes } from './model';
import { edits } from '../forms/messages';

const token = z.uuid();
export const field = z.object({ token, label: z.string().max(240), accept: z.string().max(512), limit: z.number().int().positive().nullable() }).strict();
export type Field = z.infer<typeof field>;
export const filePacket = z.object({ filename: z.string().min(1).max(255), mime: z.string().max(128),
  size: z.number().int().positive().max(maxBytes), modified: z.number().int().nonnegative(),
  bytes: z.string().max(4 * Math.ceil(maxBytes / 3)) }).strict();
export const proposal = z.object({ type: z.literal('vault.propose'), fields: z.array(field).min(1).max(32) }).strict();
export const reviewRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('vault.apply'), op: token, edits }),
  z.object({ type: z.literal('vault.review'), op: token }).strict(),
  z.object({ type: z.literal('vault.cancel'), op: token }).strict(),
  z.object({ type: z.literal('vault.approve'), op: token, target: token, file: filePacket }).strict(),
]);
export const delivery = z.discriminatedUnion('type', [
  z.object({ type: z.literal('vault.check'), target: token }).strict(),
  z.object({ type: z.literal('vault.deliver'), target: token, file: filePacket }).strict(),
]);
export const reviewInfo = z.object({ origin: z.string(), fields: z.array(field), expires: z.number() }).strict();
export type Review = z.infer<typeof reviewInfo>;
export async function encodeFile(file: File) {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('File could not be read.'));
    reader.readAsDataURL(file);
  });
  return { filename: file.name, mime: file.type, size: file.size, modified: file.lastModified, bytes: url.slice(url.indexOf(',') + 1) };
}
