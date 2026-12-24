import { useEffect, useState } from 'react';
import { compatible, recommendedCategory } from './model';
import { encodeFile, reviewInfo, type Review } from './messages';
import { readFile, type Session } from './store';
import { FormReview, type FormPlan } from '../forms/Review';
import { formReview } from '../forms/messages';

export function AttachmentReview({ op, session, active }: { op: string; session: Session; active: () => boolean }) {
  const [plan, setPlan] = useState<Review>();
  const [form, setForm] = useState<FormPlan>();
  const [target, setTarget] = useState('');
  const [choice, setChoice] = useState('');
  const [done, setDone] = useState(false);
  const [result, setResult] = useState('Loading destination…');
  useEffect(() => {
    void chrome.runtime.sendMessage({ type: 'vault.review', op }).then(raw => {
      const contact = formReview.safeParse(raw);
      if (contact.success) { setForm(contact.data); return; }
      const info = reviewInfo.safeParse(raw);
      if (!info.success) throw Error();
      setPlan(info.data); setTarget(info.data.fields[0]!.token); setResult('');
    }).catch(() => setResult('Review expired. Open Flow on the destination page to start again.'));
  }, [op]);
  if (form) return <FormReview plan={form} session={session} op={op} active={active}/>;
  const field = plan?.fields.find(f => f.token === target);
  const category = recommendedCategory(field?.label ?? '');
  const score = (doc: Session['catalog']['documents'][number]) =>
    Number(doc.category === category) * 2 + Number(session.catalog.defaults[doc.category] === doc.id);
  const candidates = session.catalog.documents.filter(doc => field && compatible(doc, field.accept, field.limit)).sort((a,b) => score(b) - score(a));
  const doc = candidates.find(d => d.id === choice) ?? candidates[0];
  async function approve() {
    if (done || !field || !doc || !plan) return;
    setDone(true);
    try {
      const reply = await navigator.locks.request('flow-vault', async () => {
        const file = await encodeFile(await readFile(session, doc));
        if (!active() || plan.expires <= Date.now()) return undefined;
        return chrome.runtime.sendMessage({ type: 'vault.approve', op, target, file });
      });
      setResult(reply?.outcome === 'selected' ? 'File selected in the field. Upload acceptance is unverified.'
        : reply?.outcome === 'rejected' ? 'The site marked the file field invalid. Check the page for its requirements.'
        : reply?.outcome === 'stale' ? 'The field changed. Start a new review.'
        : 'Attachment unconfirmed. Check the destination before trying again.');
    } catch { setResult('Attachment unconfirmed. Check the destination and reopen the palette if needed.'); }
  }
  return <section><h2>Review attachment</h2>{plan && !done && <>
    <p>Destination <strong>{plan.origin}</strong></p>
    <label>Upload field<select value={target} onChange={e => { setTarget(e.target.value); setChoice(''); }}>
      {plan.fields.map(f => <option key={f.token} value={f.token}>{f.label}</option>)}</select></label>
    <p>Accepted formats: {field?.accept || 'Unspecified'}. {field?.limit ? 'Detected limit: ' + field.limit + ' bytes.' : 'Site size limit unknown.'}</p>
    <label>Document<select aria-label="Document" value={doc?.id ?? ''} onChange={e => setChoice(e.target.value)}>
      {candidates.map(d => <option key={d.id} value={d.id}>{d.filename} · v{d.version} · {d.size} bytes · {d.category}</option>)}</select></label>
    {!doc && <p>No compatible documents. Import one in the vault and reopen the palette.</p>}
    <p>The site can upload the file immediately and controls where it goes afterward.</p>
    <button disabled={!doc} onClick={approve}>Approve attachment</button>
    <button onClick={async () => { setDone(true); setResult('Canceled.'); await chrome.runtime.sendMessage({ type: 'vault.cancel', op }).catch(() => undefined); }}>Cancel</button>
  </>}<p role="status">{result}</p></section>;
}
