import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { changePassphrase, exists, resetVault, unlock, type Session } from '../../vault/store';
import { AttachmentReview } from '../../vault/Review';
import { Manager } from '../../vault/Manager';
import '../../ui/pages.css';
import './vault.css';

function Vault() {
  const [present, setPresent] = useState<boolean>();
  const [session, setSession] = useState<Session>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const expiry = useRef(0);
  const op = location.hash.slice(1);
  useEffect(() => { void exists().then(setPresent, () => setMessage('Local storage unavailable.')); }, []);
  useEffect(() => {
    if (!session) return;
    const extend = () => {
      if (Date.now() >= expiry.current) location.reload();
      else expiry.current = Date.now() + 5 * 60000;
    };
    const timer = window.setInterval(() => { if (Date.now() >= expiry.current) location.reload(); }, 1000);
    document.addEventListener('visibilitychange', extend);
    window.addEventListener('keydown', extend); window.addEventListener('pointerdown', extend);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', extend);
      window.removeEventListener('keydown', extend); window.removeEventListener('pointerdown', extend); };
  }, [session]);
  return <div className={session ? "vault" : "vault locked"}><header><span>Flow</span><h1>Personal vault</h1></header>
    {!session ? <><p>{present ? 'Unlock this tab to use your local profile and documents.' : 'Choose a passphrase of at least 12 characters for this device. Losing it requires erasing the vault.'}</p>
      <form onSubmit={async e => {
        e.preventDefault(); if (present === undefined || busy) return;
        const form = e.currentTarget;
        const pass = String(new FormData(form).get('password')); form.reset(); setBusy(true);
        try { const value = await unlock(pass, !present); expiry.current = Date.now() + 5 * 60000; setSession(value); setPresent(true); setMessage(''); }
        catch { setMessage('Could not unlock or create the vault. Check your passphrase and reload if another tab changed the vault.'); }
        finally { setBusy(false); }
      }}><label>Vault passphrase<input name="password" type="password" autoComplete={present ? 'current-password' : 'new-password'} required minLength={present ? 1 : 12}/></label>
      <button disabled={busy || present === undefined}>{present ? 'Unlock vault' : 'Create vault'}</button></form>
      {present && <details><summary>Erase local vault</summary><button onClick={async () => {
        if (prompt('Permanently erase the profile and all document versions? Type ERASE to confirm.') !== 'ERASE') return;
        try { await resetVault(); location.reload(); } catch { setMessage('Could not erase the vault.'); }
      }}>Erase profile and documents</button></details>}</> : <>
      <button onClick={() => { expiry.current = 0; location.reload(); }}>Lock this tab</button>
      {!op && <details><summary>Change passphrase</summary><form onSubmit={async e => {
        e.preventDefault(); const data = new FormData(e.currentTarget); e.currentTarget.reset();
        try { await changePassphrase(session, String(data.get('old')), String(data.get('next'))); location.reload(); }
        catch { setMessage('Passphrase change failed. Check the current passphrase and try again.'); }
      }}><label>Current passphrase<input type="password" name="old" required autoComplete="current-password"/></label>
      <label>New passphrase<input type="password" name="next" minLength={12} required autoComplete="new-password"/></label>
      <button>Save new passphrase</button></form></details>}
      {op ? <AttachmentReview session={session} op={op} active={() => Date.now() < expiry.current}/>
        : <Manager session={session} update={setSession}/>}
    </>}
    <p role="status">{message}</p></div>;
}
createRoot(document.getElementById('root')!).render(<Vault/>);
