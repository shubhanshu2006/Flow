import { request, source, type Source } from './protocol';

export function comparisonBroker(enrolled: (tab: number, document: string) => boolean) {
  const page = chrome.runtime.getURL('compare.html');
  const tickets = new Map<string, { target: number; source: Source; expires: number }>();
  return async (raw: unknown, sender: chrome.runtime.MessageSender) => {
    const tab = sender.tab?.id;
    if (sender.id !== chrome.runtime.id || tab == null || sender.frameId !== 0) throw Error();
    const req = request.parse(raw);
    if (req.type === 'compare.claim') {
      const grant = tickets.get(req.ticket);
      if (!grant || grant.target !== tab || sender.url?.split('#')[0] !== page) throw Error();
      tickets.delete(req.ticket);
      if (Date.now() >= grant.expires || !enrolled(grant.source.tab, grant.source.documentId)) throw Error();
      return grant.source;
    }
    const entry = source.parse({ tab, url: sender.url, documentId: sender.documentId });
    if (!enrolled(tab, entry.documentId) || new URL(entry.url).origin !== sender.origin) throw Error();
    const windowId = sender.tab!.windowId;
    const pages = await chrome.runtime.getContexts({ windowIds: [windowId] });
    const existing = pages.find(p => p.frameId === 0 && p.tabId >= 0 && p.documentUrl?.split('#')[0] === page);
    const target = existing?.tabId ?? (await chrome.tabs.create({ windowId, url: 'about:blank' })).id;
    if (target == null) throw Error();
    const ticket = crypto.randomUUID();
    tickets.set(ticket, { target, source: entry, expires: Date.now() + 30000 });
    setTimeout(() => tickets.delete(ticket), 30000);
    await chrome.tabs.update(target, { active: true, url: page + '#' + ticket });
    return { ok: true };
  };
}
