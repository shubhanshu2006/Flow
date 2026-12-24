import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { snapshot, type Snapshot, type Table } from '../../tables/protocol';
import { headings, project, serialize, type Format } from '../../tables/data';
import { workbook } from '../../tables/workbook';
import './style.css';
import '../../ui/pages.css';

const formats = {
  xlsx: 'Excel (.xlsx)', csv: 'CSV (.csv)', json: 'JSON (.json)', md: 'Markdown (.md)',
};
const types = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', json: 'application/json', md: 'text/markdown',
};

function Editor({ table, source }: { table: Table; source: string }) {
  const [header, setHeader] = useState(table.header);
  const [hidden, setHidden] = useState<number[]>([]);
  const [dedupe, setDedupe] = useState(false);
  const [includeSource, setIncludeSource] = useState(false);
  const [format, setFormat] = useState<Format>('xlsx');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const names = headings(table, header);
  const selected = names.map((_,i) => i).filter(i => !hidden.includes(i));
  const data = project(table, header, selected, dedupe, includeSource ? source : undefined);
  const start = page * 25;
  function download() {
    try {
      const payload = format === 'xlsx' ? new Uint8Array(workbook(data)) : serialize(data, format);
      const blob = new Blob([payload], { type: types[format] });
      if (!blob.size) throw Error();
      const link = document.createElement('a');
      link.download = 'flow-table-' + table.index + '.' + format;
      link.href = URL.createObjectURL(blob);
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      link.click();
      setStatus('Download requested. Check your browser downloads.');
    } catch { setStatus('Could not create the file. Try fewer columns or another format.'); }
  }
  return <div onChange={() => { setPage(0); setStatus(''); }}>
    <section className="options">
      <label><input type="checkbox" checked={header} disabled={table.rows.length === 1}
        onChange={e => setHeader(e.target.checked)}/> First row contains headings</label>
      <label><input type="checkbox" checked={dedupe} onChange={e => setDedupe(e.target.checked)}/> Remove duplicate rows</label>
      <label><input type="checkbox" checked={includeSource} onChange={e => setIncludeSource(e.target.checked)}/> Include source URL</label>
    </section>
    <details><summary>Columns · {selected.length} of {names.length} selected</summary>
      <div className="options">{names.map((name,i) => <label key={i}>
        <input type="checkbox" checked={!hidden.includes(i)} onChange={e =>
          setHidden(e.target.checked ? hidden.filter(n => n !== i) : [...hidden,i])}/>{name}
      </label>)}</div>
    </details>
    {selected.length ? <>
      <section className="line"><h2>Preview · {data.rows.length} rows</h2>
        <div>{start + 1}–{Math.min(start + 25,data.rows.length)}
          <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
          <button disabled={start + 25 >= data.rows.length} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </section>
      <div className="scroll" tabIndex={0}>
        <table><thead><tr>{data.columns.map((c,i) => <th key={i}>{c}</th>)}</tr></thead>
          <tbody>{data.rows.slice(start,start + 25).map((row,i) => <tr key={i}>
            {row.map((cell,j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>
      </div>
    </> : <p>Select at least one column.</p>}
    <footer>
      <section className="line">
        <div><label htmlFor="format">File format</label><select id="format" value={format} onChange={e => setFormat(e.target.value as Format)}>
          {Object.entries(formats).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select></div>
        <button className="primary" disabled={!selected.length || !data.rows.length} onClick={download}>Download {formats[format]}</button>
      </section>
      <p>{format === 'csv' ? 'CSV prefixes formula-like cells with an apostrophe. Use Excel format to preserve leading zeros.' :
        'Values are exported as text. Review the preview for private information before downloading.'}</p>
      <p role="status">{status}</p>
    </footer>
  </div>;
}

function ExportPage({ data }: { data: Snapshot }) {
  const [index, setIndex] = useState(0);
  const table = data.tables[index];
  return <>
    <header>FLOW · LOCAL EXPORT</header>
    <h1>Export a table</h1>
    <p className="source">Source · {data.source}</p>
    <p>This snapshot contains visible text with normalized spacing. Form controls are omitted.</p>
    {data.skipped > 0 && <p role="note">Skipped {data.skipped} hidden, empty, complex or over-limit tables.</p>}
    {table ? <><label htmlFor="tables">Table</label><select id="tables" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {data.tables.map((item,i) => <option key={item.index} value={i}>
        Table {item.index} · {item.rows.length} rows · {item.rows[0]!.length} columns
      </option>)}
    </select>
    <Editor key={table.index} table={table} source={data.source}/></> :
    <p>No supported table found. Try a visible table with a regular grid and no merged cells.</p>}
  </>;
}

const root = createRoot(document.getElementById('root')!);
root.render(<p>Reading tables…</p>);
void chrome.runtime.sendMessage({ type: 'tables.take', id: location.hash.slice(1) }).then(raw => {
  root.render(<ExportPage data={snapshot.parse(raw)}/>);
}).catch(() => root.render(<p>Table preview unavailable. Reopen Flow on the original page and choose Export a table.</p>));
