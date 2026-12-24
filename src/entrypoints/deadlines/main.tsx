import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { preview, type Preview } from '../../deadlines/parse';
import { calendar, reminders, resolve, type EventDraft } from '../../deadlines/calendar';
import './style.css';
import '../../ui/pages.css';

const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zones = [...new Set(['UTC',local,...Intl.supportedValuesOf('timeZone')])];
type Row = EventDraft & { selected: boolean };
const utcLabel = (iso: string) => iso.slice(0,16).replace('T',' ') + ' UTC';

function Review({ data }: { data: Preview }) {
  const [rows,setRows] = useState<Row[]>(() => data.events.map(({title,date,time,zone}) =>
    ({title,date,time,zone,selected:false,occurrence:'',reminder:''})));
  const [include,setInclude] = useState(false);
  const [status,setStatus] = useState('');
  const chosen = rows.filter(r => r.selected);
  const blocked = chosen.some(r => resolve(r).error);
  function update(index:number, patch:Partial<Row>) {
    setRows(prev => prev.map((r,i) => i !== index ? r : { ...r, ...patch,
      occurrence: 'date' in patch || 'time' in patch || 'zone' in patch ? '' : patch.occurrence ?? r.occurrence }));
    setStatus('');
  }
  function download() {
    try {
      const contents = calendar(chosen,include ? data.source : undefined);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([contents], {type:'text/calendar;charset=utf-8'}));
      link.download = 'flow-deadlines.ics';
      setTimeout(() => URL.revokeObjectURL(link.href),30000);
      link.click();
      setStatus('Download requested. Import the file in your calendar and verify the reminders.');
    } catch { setStatus('Could not create the calendar. Check the selected events.'); }
  }
  return <>
    <header>FLOW · CALENDAR</header>
    <h1>Review deadlines</h1>
    <p>Source · {data.source}</p>
    <p>These are possible dates, including dates that may not be deadlines. Check each excerpt, title and time. Only checked events go into the file.</p>
    {data.partial && <p className="warning">Partial scan. Some dates may be missing.</p>}
    {!rows.length ? <p role="status">No supported dates found. Try a page with English month names or dates such as 2027-01-25.</p> :
    <>
      <datalist id="zones">{zones.map(zone => <option key={zone} value={zone}/>)}</datalist>
      {rows.map((row,i) => {
        const result = resolve(row);
        const original = data.events[i]!;
        return <article key={i} aria-label={'Event ' + (i + 1)}>
          <label className="check"><input type="checkbox" checked={row.selected}
            onChange={e => update(i,{selected:e.target.checked})}/> Include event {i+1}</label>
          <blockquote>{original.excerpt}</blockquote>
          {original.notice && <p className="warning">Source note · {original.notice}</p>}
          <label>Event title<input value={row.title} maxLength={160} onChange={e => update(i,{title:e.target.value})}/></label>
          <div className="fields">
            <label>Date<input type="date" min="1900-01-01" max="2199-12-31" value={row.date}
              onChange={e => update(i,{date:e.target.value})}/></label>
            <label>Time (blank for all day)<input type="time" value={row.time}
              onChange={e => update(i,{time:e.target.value})}/></label>
            <label>Reminder<select aria-label="Reminder" value={row.reminder}
              onChange={e => update(i,{reminder:e.target.value as Row['reminder']})}>
              {Object.entries(reminders).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
          </div>
          {row.time && <>
            <div className="zone">
              <label>Time zone<input list="zones" value={row.zone} placeholder="Asia/Kolkata or +05:30" maxLength={80}
                onChange={e => update(i,{zone:e.target.value})}/></label>
              <button onClick={() => update(i,{zone:local})}>Use {local}</button>
            </div>
            {result.choices.length > 1 && <label>Repeated time<select aria-label="Repeated time" value={row.occurrence}
              onChange={e => update(i,{occurrence:e.target.value})}>
              <option value="">Choose an occurrence</option>
              {result.choices.map(t => <option key={t} value={t}>{utcLabel(t)}</option>)}
            </select></label>}
          </>}
          {result.error ? <p className="warning">{result.error}</p> :
            <p className="valid">{result.utc ? 'Calendar time · ' + utcLabel(result.utc) : 'All day · ' + row.date}
              {!row.time && row.reminder && ' · Reminder measured from midnight'}</p>}
        </article>;
      })}
      <footer>
        <label className="check"><input type="checkbox" checked={include} onChange={e => {
          setInclude(e.target.checked); setStatus('');
        }}/> Include source link without query or fragment</label>
        <p>Check the path for private details. Reminders depend on your calendar app. Flow does not send notifications.</p>
        <button className="primary" disabled={!chosen.length || blocked} onClick={download}>Download calendar (.ics)</button>
        <span>{chosen.length} selected{blocked && ' · Check the highlighted details'}</span>
        {status && <p role="status">{status}</p>}
      </footer>
    </>}
  </>;
}
const root = createRoot(document.getElementById('root')!);
root.render(<p>Finding dates…</p>);
void chrome.runtime.sendMessage({type:'deadlines.take', id:location.hash.slice(1)}).then(raw => {
  root.render(<Review data={preview.parse(raw)}/>);
}).catch(() => root.render(<p>Preview unavailable. Open Flow on the original page and choose Find deadlines again.</p>));
