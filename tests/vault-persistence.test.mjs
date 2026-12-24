import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launchExtension } from './extension-context.mjs';

function fixturePdf() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> /Contents 4 0 R >>',
    '<< /Length 0 >>\nstream\n\nendstream'];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body,i) => { offsets.push(pdf.length); pdf += (i+1) + ' 0 obj\n' + body + '\nendobj\n'; });
  const start = pdf.length;
  pdf += 'xref\n0 5\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10,'0') + ' 00000 n \n').join('');
  return Buffer.from(pdf + 'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
}

test('encrypted PDF survives browser relaunch and passphrase change', { timeout: 60000 }, async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'flow-phase2-'));
  const extension = path.resolve('.output/chrome-mv3');
  const launch = () => launchExtension(dir, extension);
  let ctx = await launch();
  t.after(async () => { await ctx.close(); if (path.dirname(dir) === path.resolve(tmpdir()) && path.basename(dir).startsWith('flow-phase2-')) await rm(dir, { recursive: true, force: true }); });
  const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker');
  const url = worker.url().replace(/background\.js$/, 'vault.html');
  let tab = await ctx.newPage();
  const initial = 'original synthetic phrase';
  const next = 'replacement synthetic phrase';
  const bytes = fixturePdf();
  await tab.goto(url);
  await tab.getByLabel('Vault passphrase').fill(initial);
  await tab.getByText('Create vault', { exact:true }).click();
  await tab.getByLabel('File (up to 5 MiB)').setInputFiles({ name:'synthetic.pdf', mimeType:'application/pdf', buffer: bytes });
  await tab.getByText('Import file', { exact:true }).click();
  await tab.getByRole('heading',{ name:'synthetic.pdf' }).waitFor();
  // A failed replacement must preserve the prior metadata and bytes.
  await tab.getByRole('button', { name: 'Edit', exact: true }).click();
  await tab.getByLabel('Replacement file (optional)').setInputFiles({ name:'synthetic.pdf', mimeType:'application/pdf', buffer:Buffer.from('invalid PDF') });
  await tab.getByText('Save changes', { exact:true }).click();
  await tab.getByText(/Operation failed/).waitFor();
  await tab.getByText('Cancel edit', { exact:true }).click();
  // Chromium's extension storage does not reliably honor the CDP origin quota override.
  // Inject a low-capacity estimate and separately abort a real IndexedDB write below.
  await tab.evaluate(() => Object.defineProperty(navigator.storage, 'estimate', {
    configurable: true, value: async () => ({ quota: 1024, usage: 1000 }),
  }));
  await tab.getByLabel('File (up to 5 MiB)').setInputFiles({ name:'too-large.txt', mimeType:'text/plain', buffer:Buffer.alloc(1024 * 1024, 65) });
  await tab.getByText('Import file', { exact:true }).click();
  await tab.getByText(/Operation failed/).waitFor();
  assert.equal(await tab.getByRole('heading', { name:'too-large.txt' }).count(), 0);
  await tab.evaluate(() => { delete navigator.storage.estimate; });
  await tab.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'records' && args[0]?.id === 'catalog') {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
      }
      return put.apply(this, args);
    };
  });
  await tab.getByText('Import file', { exact:true }).click();
  await tab.getByText(/Operation failed/).waitFor();
  await tab.getByText('Change passphrase', { exact:true }).click();
  await tab.getByLabel('Current passphrase').fill(initial);
  await tab.getByLabel('New passphrase').fill(next);
  await tab.getByText('Save new passphrase', { exact:true }).click();
  await tab.getByText('Unlock vault', { exact:true }).waitFor();
  await ctx.close();
  ctx = await launch();
  tab = await ctx.newPage(); tab.setDefaultTimeout(8000);
  await tab.goto(url);
  await tab.getByLabel('Vault passphrase').fill(initial);
  await tab.getByText('Unlock vault', { exact:true }).click();
  await tab.getByText(/Could not unlock/).waitFor();
  await tab.getByLabel('Vault passphrase').fill(next);
  await tab.getByText('Unlock vault', { exact:true }).click();
  await tab.getByRole('button', { name:'Preview' }).click();
  assert.equal(await tab.getByRole('heading', { name:'too-large.txt' }).count(), 0);
  await tab.getByText('Page 1 of 1', { exact:true }).waitFor();
  const download = tab.waitForEvent('download');
  await tab.getByRole('button', { name:'Download', exact:true }).click();
  const stream = await (await download).createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.deepEqual(Buffer.concat(chunks), bytes);

  // Flip one ciphertext byte. The next preview must fail authenticated decryption.
  await tab.getByText('Close preview').click();
  await tab.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('flow-personal-vault');
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('records','readwrite');
      const cursor = tx.objectStore('records').openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        if (c.key === 'catalog') { c.continue(); return; }
        const record = c.value; new Uint8Array(record.data)[0] ^= 1; c.update(record);
      };
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
    }; open.onerror = () => reject(open.error);
  }));
  await tab.getByRole('button', { name:'Preview' }).click();
  await tab.getByText(/Operation failed/).waitFor();
});
