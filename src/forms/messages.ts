import { z } from 'zod';
import { keys } from './match';

export const contact = z.strictObject({
  token: z.uuid(), key: z.enum(keys), reason: z.enum(['Autocomplete', 'Label', 'Field hint', 'Radio group', 'Skill checkbox']),
});
const fields = z.array(contact).min(1).max(keys.length).refine(a => new Set(a.map(f => f.key)).size === a.length);
export type Contact = z.infer<typeof contact>;
export const formProposal = z.strictObject({ type: z.literal('vault.form'), fields });
export const formReview = z.strictObject({ origin: z.string(), expires: z.number(), fields });
export const edits = z.array(contact.extend({ value: z.string().min(1).max(8000) })
  .refine(f => f.value.trim().length > 0 && (f.key === 'Address' || f.key === 'Education' ||
    (f.value.length <= 254 && !/[\r\n]/.test(f.value)))))
  .min(1).max(keys.length).refine(a => new Set(a.map(f => f.token)).size === a.length);
export const formDelivery = z.strictObject({ type: z.literal('vault.fill'), edits });
export const outcomes = z.array(z.enum(['Filled', 'Selected locally', 'Skipped', 'Changed by site', 'Invalid'])).max(keys.length);
