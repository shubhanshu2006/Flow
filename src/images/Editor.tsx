import { useEffect, useState } from 'react';
import { formats, ImageIssue, openImage, prepare, type Format } from './process';
import { maxBytes } from '../vault/model';
import './editor.css';

type Save = (file: File) => Promise<void>;
function message(error: unknown) {
  return error instanceof ImageIssue ? error.message : 'Could not process this file. Check its contents and format.';
}

function Preview({ file, title }: { file: File; title: string }) {
  const [url,setUrl] = useState('');
  useEffect(() => {
    const link = URL.createObjectURL(file);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [file]);
  return <figure>
    <figcaption><strong>{title}</strong> · {file.size.toLocaleString()} bytes</figcaption>
    {url && <img src={url} alt={title}/>}
    <small>{file.name}</small>
    {url && title === 'Verified copy' && <a href={url} download={file.name}>Download copy</a>}
  </figure>;
}

export function ImageEditor({ file, save }: { file: File; save?: Save }) {
  const [size,setSize] = useState<{width:number; height:number}>();
  const [problem,setProblem] = useState('');
  useEffect(() => {
    let active = true;
    setProblem('');
    setSize(undefined);
    void openImage(file).then(s => { if (active) setSize(s); }, e => { if (active) setProblem(message(e)); });
    return () => { active = false; };
  }, [file]);
  if (problem) return <p role="alert">{problem}</p>;
  if (!size) return <p role="status">Checking image…</p>;
  return <Controls original={size} file={file} save={save}/>;
}

function Controls({ original, file, save }: { original:{width:number;height:number}; file:File; save?:Save }) {
  const [width,setWidth] = useState(String(original.width));
  const [height,setHeight] = useState(String(original.height));
  const [locked,setLocked] = useState(true);
  const [type,setType] = useState(file.type as Format);
  const [quality,setQuality] = useState(90);
  const [limit,setLimit] = useState('');
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState('');
  const [saved,setSaved] = useState(false);
  const [result,setResult] = useState<Awaited<ReturnType<typeof prepare>>>();
  function invalidate() { setResult(undefined); setProblem(''); setSaved(false); }
  function resize(value:string, horizontal:boolean) {
    const ratio = original.width / original.height;
    (horizontal ? setWidth : setHeight)(value);
    if (locked && Number(value) > 0)
      (horizontal ? setHeight : setWidth)(String(Math.max(1, Math.round(Number(value) * (horizontal ? 1/ratio : ratio)))));
  }
  return <div className="image-editor">
    <p>Original dimensions · {original.width} × {original.height} px. The original stays unchanged.</p>
    <form onChange={invalidate} onSubmit={async e => {
      e.preventDefault();
      invalidate();
      setBusy(true);
      try {
        setResult(await prepare(file, { width:Number(width),height:Number(height),type,quality,
          limit:limit ? Number(limit) * 1000 : undefined }));
      } catch (error) { setProblem(message(error)); }
      finally { setBusy(false); }
    }}>
      <fieldset disabled={busy}>
        <div className="image-grid">
          <label>Width (px)<input type="number" min="1" max="8192" required value={width} onChange={e => resize(e.target.value,true)}/></label>
          <label>Height (px)<input type="number" min="1" max="8192" required value={height} onChange={e => resize(e.target.value,false)}/></label>
          <label>Output format<select value={type} onChange={e => setType(e.target.value as Format)}>
            {Object.keys(formats).map(mime => <option key={mime} value={mime}>{mime.slice(6).toUpperCase()}</option>)}
          </select></label>
          <label>Maximum size (KB)<input type="number" min="1" max="100000" placeholder="Optional" value={limit} onChange={e => setLimit(e.target.value)}/></label>
        </div>
        <label className="image-lock"><input type="checkbox" checked={locked} onChange={e => {
          setLocked(e.target.checked);
          if (e.target.checked) setHeight(String(Math.max(1,Math.round(Number(width)*original.height/original.width))));
        }}/> Keep original proportions</label>
        {type !== 'image/png' && <label>Quality · {quality}%<input type="range" min="40" max="100" value={quality}
          onChange={e => setQuality(Number(e.target.value))}/></label>}
        <p>{type === 'image/png' ? 'PNG uses lossless encoding.' : 'To meet a size limit, Flow can lower quality to 40%.'}
          {type === 'image/jpeg' && ' JPEG replaces transparency with white.'} 1 KB = 1,000 bytes.</p>
        <button className="create-copy" type="submit">{busy ? 'Processing…' : 'Create copy'}</button>
      </fieldset>
    </form>
    {problem && <p role="alert">{problem}</p>}
    <div className="image-previews">
      <Preview title="Original" file={file}/>
      {result && <Preview title="Verified copy" file={result.file}/>}
    </div>
    {result && <>
      <p role="status">{width} × {height} px · {formats[type].toUpperCase()}
        {type !== 'image/png' && ' · ' + result.quality + '% quality'}
        {limit && ' · Within ' + limit + ' KB'}
        {result.file.size >= file.size && ' · No size reduction'}</p>
      <p>{result.quality < 65 && <strong>Low quality may blur small text. </strong>}Check readability before sharing.</p>
      {save && (result.file.size > maxBytes ? <p>This copy exceeds the 5 MiB vault limit.</p> :
        <button type="button" disabled={busy || saved} onClick={async () => {
          setBusy(true);
          try { await save(result.file); setSaved(true); }
          catch { setProblem('Could not save the copy. Check storage or reopen the vault.'); }
          finally { setBusy(false); }
        }}>{saved ? 'Copy saved in vault' : 'Save copy to vault'}</button>)}
    </>}
  </div>;
}
