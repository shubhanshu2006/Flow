import { describe, expect, it } from 'vitest';
import { commands, search } from '../../src/core/commands';
import { request, settings } from '../../src/core/protocol';

const empty = { forms: 0, fields: 0, uploads: 0, tables: 0, links: 0, truncated: false };
describe('foundation', () => {
  it('exposes unique commands and ranks contextual inspections', () => {
    expect(new Set(commands.map(c => c.id)).size).toBe(commands.length);
    expect(search(empty, '').map(c => c.id)).toEqual(['summary','deadlines','images','compare']);
    expect(search(empty,'calendar')[0]?.id).toBe('deadlines');
    expect(search(empty, 'convert')[0]?.id).toBe('images');
    expect(search({ ...empty, tables: 2 }, '')[0]?.id).toBe('tables');
    expect(search({ ...empty, uploads: 1 }, 'document')[0]?.id).toBe('uploads');
    expect(search(empty, 'document')).toHaveLength(0);
  });
  it('rejects unknown versions, extra execution parameters and invalid preferences', () => {
    expect(request.safeParse({ version: 2, type: 'open' }).success).toBe(false);
    expect(request.safeParse({ version: 1, type: 'open', tabId: 4 }).success).toBe(false);
    expect(settings.safeParse({ version: 1, theme: 'remote' }).success).toBe(false);
  });
});
