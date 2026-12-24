import { describe, expect, it } from 'vitest';
import { compatible, maxBytes, recommendedCategory } from '../../src/vault/model';
import { filePacket, proposal } from '../../src/vault/messages';

describe('attachment boundaries', () => {
  const pdf = { filename: 'cv.PDF', mime: 'application/pdf', size: 1 };
  it('applies extension, MIME, wildcard and byte limits', () => {
    expect(compatible(pdf, '.pdf, image/*', null)).toBe(true);
    expect(compatible(pdf, 'image/*', null)).toBe(false);
    expect(compatible({ ...pdf, size: maxBytes }, 'application/pdf', null)).toBe(true);
    for (const size of [0, maxBytes + 1]) expect(compatible({ ...pdf, size }, '', null)).toBe(false);
    expect(compatible({ ...pdf, size: 101 }, '', 100)).toBe(false);
    expect(recommendedCategory('Attach your résumé')).toBe('Resume');
  });
  it('rejects unbounded proposals and oversized file metadata', () => {
    expect(proposal.safeParse({ type: 'vault.propose', fields: [] }).success).toBe(false);
    expect(filePacket.safeParse({ ...pdf, size: maxBytes + 1, modified: 0, bytes: '' }).success).toBe(false);
  });
});
