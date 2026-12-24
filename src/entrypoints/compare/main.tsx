import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { source, snapshot, type Source, type Snapshot } from '../../compare/protocol';
import { readSource } from '../../compare/read';
import { comparison, snippets } from '../../compare/results';
import './style.css';
import '../../ui/pages.css';

interface Entry extends Source { label: string; selected: boolean; data?: Snapshot }
type Loaded = Entry & { data: Snapshot };

function Results({ pages }: { pages: Loaded[] }) {
  const [query,setQuery] = useState('');
  const [differences,setDifferences] = useState(false);
  const rows = comparison(pages.map(p => p.data)).filter(r => !differences || r.different);
  const matches = pages.map(p => ({ page:p, hits:snippets(p.data.title + ' ' + p.data.text,query) })).filter(r => r.hits.length);
  return <>
    <h2>Search loaded tabs</h2>
    <input type="search" aria-label="Search loaded tabs" placeholder="Find a word or phrase"
      value={query} maxLength={150} onChange={e => setQuery(e.target.value)}/>
    {query.trim() && <section aria-label="Search results">
      <p role="status">{matches.length} of {pages.length} tabs match · Up to 10 hits per tab</p>
      {matches.map(({page,hits}) => <article key={page.documentId}>
        <strong>{page.data.title}</strong>
        <div>{page.label}</div>
        {hits.map((hit,i) => <p key={i}>…{hit.before}<mark>{hit.match}</mark>{hit.after}…</p>)}
      </article>)}
    </section>}
    {pages.length < 2 ? <p>Load a second tab for a side-by-side comparison.</p> : <>
      <div className="line"><h2>Compare details</h2>
        <label><input type="checkbox" checked={differences} onChange={e => setDifferences(e.target.checked)}/> Differences only</label>
      </div>
      <p>From headings, definition lists and two-column tables. A dash means no matching detail was found.</p>
      {rows.length ? <div className="grid" tabIndex={0}>
        <table><thead><tr><th>Detail</th>{pages.map(p => <th key={p.documentId}>
          {p.data.title}<small>{p.label}</small></th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.name} className={r.different ? 'different' : ''}>
            <th scope="row">{r.name}{r.different && <small>Different</small>}</th>
            {r.values.map((values,i) => <td key={i}>{values.length ? values.join(' · ') : '—'}</td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p>{differences ? 'No differences in the extracted details.' : 'No supported details found.'}</p>}
    </>}
  </>;
}

function App() {
  const [entries,setEntries] = useState<Entry[]>([]);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [lost,setLost] = useState(false);
  const sources = useRef<Entry[]>([]);
  useLayoutEffect(() => { sources.current = entries; }, [entries]);
  useEffect(() => {
    async function claim() {
      const ticket = location.hash.slice(1);
      try {
        const item = source.parse(await chrome.runtime.sendMessage({ type:'compare.claim', ticket }));
        const url = new URL(item.url);
        const live = await chrome.tabs.get(item.tab);
        if (live.url !== item.url || live.status === 'loading') throw Error();
        const label = url.origin + url.pathname;
        setEntries(prev => {
          const other = prev.filter(p => p.tab !== item.tab);
          return [...other.slice(-5), { ...item, label, selected:false }];
        });
        setNotice('Tab added. Only the six most recent sources are kept.');
      } catch { setNotice('Could not add this source. Open Flow on the original tab and add it again.'); }
    }
    function revoke(id: number) {
      const item = sources.current.find(p => p.tab === id);
      if (!item) return;
      if (item.selected) setLost(true);
      setNotice('');
      setEntries(prev => prev.filter(p => p.tab !== id));
    }
    const changed = (id: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.url || info.status === 'loading' || info.discarded) revoke(id);
    };
    const reset = () => { setEntries([]); setNotice('Access changed. Add your sources again.'); };
    window.addEventListener('hashchange', claim);
    chrome.tabs.onUpdated.addListener(changed);
    chrome.tabs.onRemoved.addListener(revoke);
    chrome.tabs.onDetached.addListener(revoke);
    chrome.permissions.onRemoved.addListener(reset);
    void claim();
    return () => {
      window.removeEventListener('hashchange', claim);
      chrome.tabs.onUpdated.removeListener(changed);
      chrome.tabs.onRemoved.removeListener(revoke);
      chrome.tabs.onDetached.removeListener(revoke);
      chrome.permissions.onRemoved.removeListener(reset);
    };
  }, []);

  const selected = entries.filter(p => p.selected);
  const loaded = entries.filter((p): p is Loaded => !!p.data);
  async function load() {
    setBusy(true);
    setNotice('');
    setLost(false);
    setEntries(prev => prev.map(p => ({ ...p, data:undefined })));
    await Promise.all(selected.map(async item => {
      try {
        const [result] = await chrome.scripting.executeScript({
          target:{ tabId:item.tab, documentIds:[item.documentId] }, func:readSource, args:[item.url],
        });
        if (result?.documentId !== item.documentId) throw Error();
        const data = snapshot.parse(result.result);
        setEntries(prev => prev.map(p => p.selected && p.documentId === item.documentId ? { ...p,data } : p));
      } catch {
        setEntries(prev => prev.filter(p => p.documentId !== item.documentId));
        setLost(true);
      }
    }));
    setBusy(false);
  }
  async function focusSource(item: Entry) {
    try {
      const tab = await chrome.tabs.get(item.tab);
      if (tab.url !== item.url) throw Error();
      await chrome.tabs.update(item.tab, {active:true});
    } catch {
      setEntries(prev => prev.filter(p => p.tab !== item.tab));
      setLost(true);
    }
  }
  return <>
    <header>FLOW · LOCAL SEARCH</header>
    <h1>Search and compare tabs</h1>
    <p>On each page in this window, open Flow and choose <strong>Add tab to search and compare</strong>.
      Select up to six sources to read their titles and visible text. Load again to refresh. Closing this view clears the snapshots.</p>
    <section aria-label="Sources">{entries.map(item => <div className="source" key={item.documentId}>
      <label><input type="checkbox" disabled={busy} checked={item.selected} onChange={() =>
        setEntries(prev => prev.map(p => p === item ? { ...p, selected:!p.selected, data:undefined } : p))}/>
        <span>{item.data?.title && <strong>{item.data.title}</strong>}{item.label}</span>
      </label>
      {item.data && <small>{item.data.partial ? 'Partial scan' : 'Loaded'}</small>}
      <button onClick={() => void focusSource(item)}>Go to tab</button>
      <button onClick={() => {
        if (item.data) setLost(true);
        setNotice('');
        setEntries(prev => prev.filter(p => p.tab !== item.tab));
      }}>Remove</button>
    </div>)}</section>
    <div className="line">
      <button className="primary" disabled={!selected.length || busy} onClick={() => void load()}>
        {busy ? 'Reading…' : 'Load selected tabs'}</button>
      <span>{selected.length} selected · {loaded.length} loaded</span>
    </div>
    <p role="status">{notice}</p>
    {lost && <p role="alert">A source was removed. Results include only the remaining tabs.</p>}
    {!!loaded.length && <Results pages={loaded}/>}
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
