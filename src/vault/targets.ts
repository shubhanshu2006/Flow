import { compatible } from './model';
import { delivery, type Field } from './messages';

interface Target { element: HTMLInputElement; route: string; field: Field; signature: string }
const targets = new Map<string, Target>();
function details(el: HTMLInputElement) {
  const labels = Array.from(el.labels ?? [], l => l.textContent?.trim()).join(' ');
  const described = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).slice(0, 4)
    .map(id => document.getElementById(id)?.textContent?.slice(0, 180)).filter(Boolean).join(' ');
  const label = [labels, el.getAttribute('aria-label'), el.name, el.id, described].filter(Boolean).join(' · ').slice(0, 240);
  const size = /(?:max(?:imum)?(?:\s+(?:file\s+)?size)?|up to|under)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(KB|MB)\b/i.exec(label);
  const limit = size ? Math.floor(Number(size[1]) * (size[2]?.toUpperCase() === 'MB' ? 1000000 : 1000)) : null;
  return { label, accept: el.accept, limit };
}
function supported(el: HTMLInputElement) {
  return el.isConnected && el.ownerDocument === document && el.type === 'file' && !el.matches(':disabled') &&
    !el.webkitdirectory && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' &&
    el.accept.length <= 512 && !el.files?.length;
}
export async function proposeAttachment() {
  targets.clear();
  const fields: Field[] = [];
  for (const el of document.querySelectorAll<HTMLInputElement>('input[type=file i]')) {
    if (!supported(el)) continue;
    const info = details(el);
    const field = { ...info, token: crypto.randomUUID(), label: info.label || 'File input' };
    fields.push(field);
    targets.set(field.token, { element: el, route: location.href, field, signature: JSON.stringify(info) });
    if (fields.length === 32) break;
  }
  if (!fields.length || new Set(fields.map(f => f.label)).size !== fields.length)
    return 'Choose the file manually. No unambiguous empty native file input is available.';
  try {
    const reply = await chrome.runtime.sendMessage({ type: 'vault.propose', fields });
    return reply?.ok ? 'Review the attachment in the Flow vault tab.' : 'Reopen Flow from the toolbar to authorize this page.';
  } catch { return 'Reopen Flow from the toolbar to authorize this page.'; }
}
export async function receiveAttachment(raw: unknown) {
  const r = delivery.parse(raw);
  const t = targets.get(r.target);
  const valid = !!t && t.route === location.href && supported(t.element) && t.signature === JSON.stringify(details(t.element));
  if (r.type === 'vault.check') return valid;
  targets.clear();
  if (!t || !valid || !compatible(r.file, t.field.accept, t.field.limit)) return 'stale';
  const f = r.file;
  if (f.bytes.length !== Math.ceil(f.size / 3) * 4) return 'stale';
  const binary = atob(f.bytes);
  if (binary.length !== f.size || btoa(binary) !== f.bytes) return 'stale';
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const file = new File([bytes], f.filename, { type: f.mime, lastModified: f.modified });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  t.element.files = transfer.files;
  t.element.dispatchEvent(new Event('input', { bubbles: true }));
  t.element.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  const retained = t.element.files?.[0];
  if (t.element.isConnected && !t.element.validity.valid && t.element.validity.customError) return 'rejected';
  return t.element.isConnected && location.href === t.route && retained === file ? 'selected' : 'uncertain';
}
