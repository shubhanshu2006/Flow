import { compatible } from './model';
import { proposal, reviewRequest, type Field } from './messages';
import { formProposal, outcomes, type Contact } from '../forms/messages';
import { z } from 'zod';

const proposals = z.union([proposal, formProposal]);

interface Plan {
  tab: number; document: string; url: string; fields: Field[] | Contact[]; expires: number; reviewTab?: number;
}
export function attachmentBroker() {
  const enrolled = new Map<number, string>();
  const plans = new Map<string, Plan>();
  const busy = new Set<number>();
  function clearTab(id: number) {
    enrolled.delete(id);
    for (const [op,p] of plans) if (p.tab === id || p.reviewTab === id) plans.delete(op);
  }
  chrome.tabs.onRemoved.addListener(clearTab);
  chrome.tabs.onUpdated.addListener((id, change) => {
    if (change.url || change.status === 'loading') {
      enrolled.delete(id);
      for (const [op,p] of plans) if (p.tab === id) plans.delete(op);
    }
  });
  async function handle(raw: unknown, sender: chrome.runtime.MessageSender) {
    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || sender.tab?.id == null) throw Error();
    const tab = sender.tab.id;
    const proposed = proposals.safeParse(raw);
    if (proposed.success) {
      if (!sender.documentId || enrolled.get(tab) !== sender.documentId || !sender.url ||
          !/^https?:\/\//.test(sender.url) || new URL(sender.url).origin !== sender.origin || busy.has(tab)) throw Error();
      for (const [id,p] of plans) if (p.tab === tab || p.expires < Date.now()) plans.delete(id);
      const op = crypto.randomUUID();
      const plan: Plan = { tab, document: sender.documentId, url: sender.url,
        fields: proposed.data.fields, expires: Date.now() + 5 * 60000 };
      plans.set(op, plan);
      const review = await chrome.tabs.create({ url: chrome.runtime.getURL('vault.html#' + op) });
      plan.reviewTab = review.id;
      return { ok: true };
    }
    const r = reviewRequest.parse(raw);
    const p = plans.get(r.op);
    if (!p || p.reviewTab !== tab || sender.url?.split('#')[0] !== chrome.runtime.getURL('vault.html') ||
        p.expires < Date.now()) throw Error();
    if (r.type === 'vault.review') return { origin: new URL(p.url).origin, fields: p.fields, expires: p.expires };
    plans.delete(r.op);
    if (r.type === 'vault.cancel') return { ok: true };
    if (busy.has(p.tab)) throw Error();
    busy.add(p.tab);
    try {
      // Recheck Chrome's current host grant and exact document before sending personal data.
      const [live] = await chrome.scripting.executeScript({ target: { tabId: p.tab, documentIds: [p.document] }, func: () => location.href });
      if (live?.documentId !== p.document || live.result !== p.url) throw Error();
      const address = { documentId: p.document };
      if (r.type === 'vault.apply') {
        if (p.expires <= Date.now() || enrolled.get(p.tab) !== p.document ||
            !r.edits.every(e => p.fields.some(f => 'key' in f && f.token === e.token && f.key === e.key && f.reason === e.reason))) throw Error();
        const result = await chrome.tabs.sendMessage(p.tab, { type: 'vault.fill', edits: r.edits }, address);
        return outcomes.length(r.edits.length).parse(result);
      }
      const target = p.fields.find(item => item.token === r.target);
      if (!target || !('accept' in target) || !compatible(r.file, target.accept, target.limit) ||
          r.file.bytes.length !== 4 * Math.ceil(r.file.size / 3)) throw Error();
      const valid = await chrome.tabs.sendMessage(p.tab, { type: 'vault.check', target: r.target }, address);
      if (valid !== true || p.expires < Date.now() || enrolled.get(p.tab) !== p.document) throw Error();
      const outcome: unknown = await chrome.tabs.sendMessage(p.tab, { type: 'vault.deliver', target: r.target, file: r.file }, address);
      if (outcome !== 'selected' && outcome !== 'uncertain' && outcome !== 'stale' && outcome !== 'rejected') throw Error();
      return { outcome };
    } finally { busy.delete(p.tab); }
  }
  return { handle, enroll: (tab: number, doc: string) => enrolled.set(tab, doc),
    isEnrolled: (tab: number, doc: string) => enrolled.get(tab) === doc };
}
