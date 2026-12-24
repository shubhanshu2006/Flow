import { useState } from 'react';
import type { z } from 'zod';
import { assertCurrent, type Session } from '../vault/store';
import { edits, outcomes, type formReview, type Contact } from './messages';
import { components, type Profile, type ProfileEntry } from '../vault/model';

type Section = keyof typeof components | 'Skills';
function section(key: Contact['key']): Section | undefined {
  if (key === 'Address' || key === 'Education' || key === 'Skills') return key;
  if (components.Address.some(part => part === key)) return 'Address';
  if (components.Education.some(part => part === key)) return 'Education';
}
function entries(profile: Profile, group: Section): ProfileEntry[] {
  const value = profile[group];
  return Array.isArray(value) ? value : value ? [{ id: group, text: value }] : [];
}
function saved(profile: Profile, key: Contact['key'], entry?: ProfileEntry) {
  if (key === 'Address' || key === 'Education' || key === 'Skills') return entry?.text ?? '';
  if (key === 'Full name' || key === 'Email' || key === 'Phone') {
    const value = profile[key];
    return typeof value === 'string' ? value : '';
  }
  return entry?.details?.[key] ?? '';
}

function Suggestion({ field, value }: { field: Contact; value: string }) {
  const long = field.key === 'Address' || field.key === 'Education';
  return <article>
    <label><input type="checkbox" name={field.token} disabled={!value}/> Fill {field.key}</label>
    <small>{field.reason === 'Field hint' ? 'Medium confidence' : 'High confidence'} · {field.reason} · Currently empty</small>
    {field.key === 'Skills' && <p>Check one skill matching the exact option label. Other skills stay unchanged.</p>}
    <label htmlFor={field.token}>{field.key}</label>
    {long
      ? <textarea id={field.token} disabled={!value} name={field.key} rows={4} maxLength={8000} defaultValue={value}/>
      : <input id={field.token} disabled={!value} type={field.key === 'Graduation date' ? 'date' : 'text'}
          name={field.key} maxLength={254} defaultValue={value}/>}
  </article>;
}

export type FormPlan = z.infer<typeof formReview>;
export function FormReview({ plan, session, op, active }: {
  plan: FormPlan; session: Session; op: string; active: () => boolean;
}) {
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const profile = session.catalog.profile;
  const [picked, setPicked] = useState<Partial<Record<Section, string>>>({});
  const available = plan.fields.filter(({ key }) => {
    const group = section(key);
    return group ? entries(profile, group).some(e => saved(profile, key, e).trim()) : saved(profile,key).trim();
  });
  if (result) return <p role="status">{result}</p>;
  return <section><h2>Review profile fields</h2>
    <p>Destination <strong>{plan.origin}</strong></p>
    <p>Only empty fields are eligible. The site can read selected values immediately and may save them automatically.</p>
    <form onSubmit={async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const selected = edits.safeParse(available.filter(f => data.has(f.token)).map(f => ({ ...f, value: data.get(f.key) })));
      if (!selected.success) { setError('Select at least one nonempty value. Single-line fields are limited to 254 characters.'); return; }
      setResult('Applying selected fields…');
      try {
        const response = await navigator.locks.request('flow-vault', async () => {
          await assertCurrent(session);
          if (!active() || plan.expires <= Date.now()) throw Error();
          return chrome.runtime.sendMessage({ type: 'vault.apply', op, edits: selected.data });
        });
        const statuses = outcomes.length(selected.data.length).parse(response);
        const note = statuses.includes('Selected locally')
          ? 'The site may reset these choices. Verify them on the page and select manually if needed.'
          : 'Check the page before continuing.';
        setResult(selected.data.map((f,i) => f.key + ' — ' + statuses[i]).join(' · ') + '. ' + note);
      } catch { setResult('Fill unconfirmed. Check the page before starting another review.'); }
    }}>
      {(['Address','Education','Skills'] as const).map(group => {
        const list = entries(profile, group);
        if (list.length < 2 || !available.some(f => section(f.key) === group)) return null;
        return <label key={group}>Saved {group} entry
          <select value={picked[group] ?? ''} onChange={e => setPicked({ ...picked, [group]: e.target.value })}>
            <option value="">Choose an entry</option>
            {list.map((item,i) => <option key={item.id} value={i}>{i + 1}. {(item.text || Object.values(item.details ?? {}).filter(Boolean).join(', ')).slice(0,80)}</option>)}
          </select>
        </label>;
      })}
      {available.map(f => {
        const group = section(f.key);
        const list = group ? entries(profile, group) : [];
        const index = group && list.length > 1 ? picked[group] ?? '' : '0';
        const value = saved(profile, f.key, index ? list[Number(index)] : undefined);
        if (index && !value.trim()) return <p key={f.token}>No {f.key} saved for this entry.</p>;
        return <Suggestion key={f.token + index} field={f} value={value}/>;
      })}
      {!available.length && <p>No matching saved profile values. Update your profile and try again.</p>}
      {error && <p role="alert">{error}</p>}
      {!!available.length && <button type="submit">Fill selected fields</button>}
      <button type="button" onClick={() => {
        setResult('Canceled.');
        void chrome.runtime.sendMessage({ type: 'vault.cancel', op }).catch(() => undefined);
      }}>Cancel</button>
    </form>
  </section>;
}
