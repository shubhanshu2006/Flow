import { useEffect, useState } from 'react';
import { categories, components, profileFields, repeatable, type Category, type DocumentInfo } from './model';
import { commit, deleteFile, readFile, storeFile, type Session } from './store';
import PdfPreview from './PdfPreview';
import { ImageEditor } from '../images/Editor';
import { formats } from '../images/process';

export function Manager({ session, update }: { session: Session; update: (s: Session) => void }) {
  const [profile, setProfile] = useState(session.catalog.profile);
  const [edit, setEdit] = useState<DocumentInfo>();
  const [category, setCategory] = useState<Category>('Resume');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File>();
  const [inputKey, setInputKey] = useState(0);
  const [preview, setPreview] = useState<{ url: string; doc: DocumentInfo; file: File }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  function select(doc?: DocumentInfo) {
    setEdit(doc); setFile(undefined); setCategory(doc?.category ?? 'Resume');
    setTags(doc?.tags ?? ''); setDescription(doc?.description ?? ''); setInputKey(k => k + 1);
  }
  async function act(fn: () => Promise<void>, success: string) {
    setBusy(true); setMessage('');
    try { await fn(); setMessage(success); }
    catch (error) { setMessage(error instanceof Error && error.message.startsWith('Vault changed') ? error.message : 'Operation failed. Check the file size, storage space and vault revision.'); }
    finally { setBusy(false); }
  }
  return <fieldset disabled={busy}><legend>Vault contents</legend>
    <details><summary>Personal profile</summary>
      <form onSubmit={e => { e.preventDefault(); void act(async () => update(await commit(session, { ...session.catalog, profile })), 'Profile saved.'); }}>
        {profileFields.map(name => {
          const value = profile[name];
          if (!repeatable.has(name)) return <label key={name}>{name}<input maxLength={500} value={typeof value === 'string' ? value : ''} onChange={e => setProfile({ ...profile, [name]: e.target.value })}/></label>;
          const entries = Array.isArray(value) ? value : value ? [{ id: name, text: value }] : [];
          return <fieldset key={name}><legend>{name}</legend>
            {entries.map((entry, index) => <div key={entry.id}><label>{name} {index + 1}
              <textarea maxLength={8000} value={entry.text} onChange={e => setProfile({ ...profile,
                [name]: entries.map(item => item.id === entry.id ? { ...item, text: e.target.value } : item) })}/></label>
              {(name === 'Address' || name === 'Education') && <details>
                <summary>Individual fields for {name} {index + 1}</summary>
                {components[name].map(part => <label key={part}>{part}
                  <input type={part === 'Graduation date' ? 'date' : 'text'} maxLength={254}
                    value={entry.details?.[part] ?? ''} onChange={e => setProfile({ ...profile,
                      [name]: entries.map(item => item.id === entry.id ? { ...item,
                        details: { ...item.details, [part]: e.target.value } } : item) })}/>
                </label>)}
              </details>}
              <button type="button" onClick={() => setProfile({ ...profile, [name]: entries.filter(item => item.id !== entry.id) })}>Remove entry</button></div>)}
            <button type="button" onClick={() => setProfile({ ...profile, [name]: [...entries, { id: crypto.randomUUID(), text: '' }] })}>Add {name.toLowerCase()}</button>
          </fieldset>;
        })}
        <button>Save profile</button>
        <button type="button" onClick={() => { if (confirm('Clear the saved profile fields? Your documents will stay in the vault.')) void act(async () => {
          update(await commit(session, { ...session.catalog, profile: {} })); setProfile({});
        }, 'Profile cleared.'); }}>Clear profile</button>
      </form></details>
    <section><h2>{edit ? 'Edit document' : 'Import document'}</h2>
      <label>{edit ? 'Replacement file (optional)' : 'File (up to 5 MiB)'}<input key={inputKey} type="file" onChange={e => setFile(e.target.files?.[0])}/></label>
      <label>Category<select value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Tags<input maxLength={300} value={tags} onChange={e => setTags(e.target.value)}/></label>
      <label>Description<textarea maxLength={1000} value={description} onChange={e => setDescription(e.target.value)}/></label>
      <button disabled={!edit && !file} onClick={() => void act(async () => {
        if (file) update(await storeFile(session, file, category, tags, description, edit));
        else if (edit) {
          const catalog = structuredClone(session.catalog);
          if (category !== edit.category && catalog.defaults[edit.category] === edit.id) delete catalog.defaults[edit.category];
          Object.assign(catalog.documents.find(d => d.id === edit.id)!, { category, tags, description, updated: new Date().toISOString() });
          update(await commit(session, catalog));
        }
        setPreview(undefined); select();
      }, 'Document saved.')}>{edit ? 'Save changes' : 'Import file'}</button>
      {edit && <button onClick={() => select()}>Cancel edit</button>}
    </section>
    <section><h2>Saved documents</h2>{!session.catalog.documents.length && <p>Your vault is empty.</p>}
      {session.catalog.documents.map(doc => <article key={doc.id}><h3>{doc.filename}</h3>
        <p>{doc.category} · v{doc.version} · {doc.size} bytes{session.catalog.defaults[doc.category] === doc.id && ' · Default'}</p>
        <button onClick={() => select(doc)}>Edit</button>
        <button onClick={() => void act(async () => update(await commit(session, { ...session.catalog, defaults: { ...session.catalog.defaults, [doc.category]: doc.id } })), 'Default saved.')}>Set default</button>
        <button onClick={() => void act(async () => {
          const file = await readFile(session, doc);
          setPreview({ url: URL.createObjectURL(file), doc, file });
        }, '')}>Preview</button>
        <button onClick={() => void act(async () => {
          const blob = await readFile(session, doc);
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a'); link.href = url; link.download = doc.filename; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'Download requested.')}>Download</button>
        <button onClick={() => { if (confirm('Delete this document and all its versions?')) void act(async () => {
          update(await deleteFile(session, doc)); select(); setPreview(undefined);
        }, 'Document deleted.'); }}>Delete</button>
      </article>)}
      {preview && <aside><h3>Preview: {preview.doc.filename}</h3><p>{preview.doc.mime} · {preview.doc.size} bytes</p>
        <p>{preview.doc.tags} {preview.doc.description}</p>
        {/^(image\/(png|jpeg|webp|gif))$/.test(preview.doc.mime)
          ? <img src={preview.url} alt={preview.doc.filename} style={{ maxWidth: '100%', maxHeight: 320 }}/>
          : preview.doc.mime === 'application/pdf' ? <PdfPreview file={preview.file}/>
          : <p>Download this format to view its contents.</p>}
        {Object.hasOwn(formats, preview.doc.mime) && <details key={preview.url}>
          <summary>Resize and compress an image</summary>
          <ImageEditor file={preview.file} save={async copy => {
            setBusy(true);
            try { update(await storeFile(session, copy, preview.doc.category, preview.doc.tags, preview.doc.description)); }
            finally { setBusy(false); }
          }}/>
        </details>}
        <button onClick={() => setPreview(undefined)}>Close preview</button></aside>}
    </section><p role="status">{message}</p></fieldset>;
}
