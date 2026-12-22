import { request, snapshot } from '../tables/protocol';
import { extractTables } from '../tables/extract';
import { readSource } from '../compare/read';
import { snapshot as textSnapshot } from '../compare/protocol';
import { findDates } from '../deadlines/parse';
import { z } from 'zod';

const calendarRequest = z.union([
  z.strictObject({ type: z.literal('deadlines.open') }),
  z.strictObject({ type: z.literal('deadlines.take'), id: z.uuid() }),
]);

interface Grant { source: number; documentId: string; url: string; expires: number; review: number }
export function previewBroker(kind: 'tables' | 'deadlines', enrolled: (tab: number, doc: string) => boolean) {
  const pending = new Map<string, Grant>();
  const clear = (tab: number) => {
    for (const [id,g] of pending) if (g.source === tab || g.review === tab) pending.delete(id);
  };
  chrome.tabs.onRemoved.addListener(clear);
  chrome.tabs.onUpdated.addListener((tab, change) => {
    if (change.url || change.status === 'loading')
      for (const [id,g] of pending) if (g.source === tab) pending.delete(id);
  });
  const page = chrome.runtime.getURL(kind === 'tables' ? 'export.html' : 'deadlines.html');
  return async (raw: unknown, sender: chrome.runtime.MessageSender) => {
    const tab = sender.tab?.id;
    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || tab == null) throw Error();
    const req = (kind === 'tables' ? request : calendarRequest).parse(raw);
    if (req.type === 'tables.open' || req.type === 'deadlines.open') {
      const { documentId, url } = sender;
      if (!documentId || !url || !/^https?:\/\//.test(url) || new URL(url).origin !== sender.origin ||
          !enrolled(tab, documentId)) throw Error();
      clear(tab);
      const id = crypto.randomUUID();
      const review = (await chrome.tabs.create({ url: 'about:blank' })).id;
      if (review == null) throw Error();
      pending.set(id, { source: tab, documentId, url, review, expires: Date.now() + 60000 });
      setTimeout(() => pending.delete(id), 60000);
      await chrome.tabs.update(review, { url: page + '#' + id });
      return { ok: true };
    }
    const grant = pending.get(req.id);
    if (!grant || grant.review !== tab || sender.url?.split('#')[0] !== page) throw Error();
    pending.delete(req.id);
    if (grant.expires <= Date.now() || !enrolled(grant.source, grant.documentId)) throw Error();
    const target = { tabId: grant.source, documentIds: [grant.documentId] };
    const source = new URL(grant.url);
    const clean = source.origin + source.pathname;
    if (kind === 'deadlines') {
      const [pageText] = await chrome.scripting.executeScript({ target, func: readSource, args: [grant.url, true] });
      if (pageText?.documentId !== grant.documentId) throw Error();
      const data = textSnapshot.parse(pageText.result);
      const found = findDates(data.text, data.title);
      return { source: clean, events: found.events, partial: data.partial || found.partial };
    }
    const [result] = await chrome.scripting.executeScript({
      target,
      func: extractTables, args: [grant.url],
    });
    if (result?.documentId !== grant.documentId || !result.result) throw Error();
    return snapshot.parse({ ...result.result, source: clean });
  };
}
