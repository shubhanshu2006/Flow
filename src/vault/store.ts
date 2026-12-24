import Dexie, { type Table } from 'dexie';
import { checkFileHeader } from './file-check';
import { maxBytes, type Catalog, type Category, type DocumentInfo } from './model';

interface Cipher { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }
interface Header { id: string; salt: Uint8Array<ArrayBuffer>; wrapped: Cipher; generation: string }
interface RecordRow extends Cipher { id: string; revision: number }
const db = new Dexie('flow-personal-vault') as Dexie & { header: Table<Header, string>; records: Table<RecordRow, string> };
db.version(1).stores({ header: 'id', records: 'id' });
const enc = new TextEncoder();
const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const algorithm = (iv: Uint8Array<ArrayBuffer>, id: string) => ({ name: 'AES-GCM', iv, additionalData: enc.encode(id) });
async function encrypt(key: CryptoKey, bytes: BufferSource, id: string): Promise<Cipher> {
  const iv = random(12);
  return { iv, data: await crypto.subtle.encrypt(algorithm(iv, id), key, bytes) };
}
function decrypt(key: CryptoKey, record: Cipher, id: string) {
  return crypto.subtle.decrypt(algorithm(record.iv, id), key, record.data);
}
async function wrappingKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export const exists = async () => !!(await db.header.get('v1'));
export interface Session { key: CryptoKey; generation: string; revision: number; catalog: Catalog }
function catalogRow(key: CryptoKey, catalog: Catalog, revision: number) {
  return encrypt(key, enc.encode(JSON.stringify(catalog)), 'catalog/' + revision);
}
export async function unlock(password: string, create: boolean): Promise<Session> {
  const header = await db.header.get('v1');
  if (create) {
    if (header || password.length < 12) throw Error('Use a new passphrase of at least 12 characters for an empty vault.');
    const generation = crypto.randomUUID();
    const salt = random(16);
    const raw = random(32);
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const wrapped = await encrypt(await wrappingKey(password, salt), raw, generation);
    raw.fill(0);
    const catalog: Catalog = { profile: {}, documents: [], defaults: {} };
    const cipher = await catalogRow(key, catalog, 1);
    await db.transaction('rw', db.header, db.records, async () => {
      await db.header.add({ id: 'v1', salt, wrapped, generation });
      await db.records.add({ id: 'catalog', revision: 1, ...cipher });
    });
    return { generation, key, revision: 1, catalog };
  }
  if (!header) throw Error('Vault unavailable.');
  const bytes = await decrypt(await wrappingKey(password, header.salt), header.wrapped, header.generation);
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  new Uint8Array(bytes).fill(0);
  const row = await db.records.get('catalog');
  if (!row) throw Error('Vault unavailable.');
  const catalog = JSON.parse(new TextDecoder().decode(await decrypt(key, row, 'catalog/' + row.revision))) as Catalog;
  return { key, generation: header.generation, revision: row.revision, catalog };
}
export async function assertCurrent(s: Session) {
  if ((await db.header.get('v1'))?.generation !== s.generation || (await db.records.get('catalog'))?.revision !== s.revision)
    throw Error('Vault changed in another tab. Lock and unlock to refresh.');
}
export async function commit(s: Session, catalog: Catalog, payload?: RecordRow, remove: string[] = []) {
  const revision = s.revision + 1;
  const cipher = await catalogRow(s.key, catalog, revision);
  await navigator.locks.request('flow-vault', () => db.transaction('rw', db.header, db.records, async () => {
    await assertCurrent(s);
    if (payload) await db.records.add(payload);
    await db.records.bulkDelete(remove);
    await db.records.put({ id: 'catalog', revision, ...cipher });
  }));
  return { ...s, catalog, revision };
}
export async function storeFile(s: Session, file: File, category: Category, tags: string, description: string, previous?: DocumentInfo) {
  if (!file.size || file.size > maxBytes || file.name.length > 255 || file.type.length > 128)
    throw Error('Choose a non-empty file up to 5 MiB with a standard filename and type.');
  const now = new Date().toISOString();
  const capacity = await navigator.storage.estimate();
  if (capacity.quota !== undefined && capacity.usage !== undefined && capacity.quota - capacity.usage < file.size)
    throw Error('Insufficient local storage. Free some space and try again.');
  await checkFileHeader(file);
  const doc: DocumentInfo = { id: previous?.id ?? crypto.randomUUID(), filename: file.name, size: file.size,
    mime: file.type || 'application/octet-stream', modified: file.lastModified, category, tags, description,
    version: (previous?.version ?? 0) + 1, created: previous?.created ?? now, updated: now };
  const id = doc.id + '/' + doc.version;
  const payload = await encrypt(s.key, await file.arrayBuffer(), id);
  const catalog = structuredClone(s.catalog);
  if (previous && category !== previous.category && catalog.defaults[previous.category] === doc.id) delete catalog.defaults[previous.category];
  catalog.documents = [...catalog.documents.filter(d => d.id !== doc.id), doc];
  return commit(s, catalog, { id, revision: doc.version, ...payload });
}
export async function readFile(s: Session, doc: DocumentInfo) {
  await assertCurrent(s);
  const id = doc.id + '/' + doc.version;
  const row = await db.records.get(id);
  if (!row) throw Error('File unavailable.');
  const bytes = await decrypt(s.key, row, id);
  if (bytes.byteLength !== doc.size) throw Error('File size mismatch.');
  return new File([bytes], doc.filename, { type: doc.mime, lastModified: doc.modified });
}
export function deleteFile(s: Session, doc: DocumentInfo) {
  const catalog = structuredClone(s.catalog);
  catalog.documents = catalog.documents.filter(d => d.id !== doc.id);
  if (catalog.defaults[doc.category] === doc.id) delete catalog.defaults[doc.category];
  return commit(s, catalog, undefined, Array.from({ length: doc.version }, (_, i) => doc.id + '/' + (i + 1)));
}
export async function resetVault() {
  await navigator.locks.request('flow-vault', () => db.transaction('rw', db.header, db.records, async () => {
    await db.header.clear(); await db.records.clear();
  }));
}

export async function changePassphrase(s: Session, current: string, replacement: string) {
  if (replacement.length < 12) throw Error('Use at least 12 characters.');
  await navigator.locks.request('flow-vault', async () => {
    await assertCurrent(s);
    const old = await db.header.get('v1');
    if (!old) throw Error('Vault unavailable.');
    const raw = await decrypt(await wrappingKey(current, old.salt), old.wrapped, old.generation);
    const salt = random(16);
    try {
      const wrapped = await encrypt(await wrappingKey(replacement, salt), raw, old.generation);
      await db.header.put({ ...old, salt, wrapped });
    } finally { new Uint8Array(raw).fill(0); }
  });
}
