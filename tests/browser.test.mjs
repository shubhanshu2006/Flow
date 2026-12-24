import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createServer } from 'node:http';
import { launchExtension } from './extension-context.mjs';
import { exerciseVault } from './vault-scenario.mjs';
import { exerciseTables } from './table-scenario.mjs';
import { exerciseCompare } from './compare-scenario.mjs';
import { exerciseImages } from './image-scenario.mjs';
import { exerciseDeadlines } from './deadline-scenario.mjs';

test('packaged MV3 settings, permissions and toolbar palette', { timeout: 90000 }, async t => {
  const received = [];
  let onUpload;
  function interceptNextUpload(callback) { onUpload = callback; }
  const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/upload') {
      const chunks = [];
      for await (const bytes of req) chunks.push(bytes);
      received.push(Buffer.concat(chunks));
      const callback = onUpload;
      onUpload = undefined;
      try { await callback?.(); } finally { res.end(); }
      return;
    }
    res.setHeader('content-type', 'text/html');
    res.end('<title>Fixture</title><button>Before</button><form><label>Resume<input type=file accept=".txt"></label></form><table></table><script>document.addEventListener("change", e => { if(e.target.files?.[0]) fetch("/upload", {method:"POST", body:e.target.files[0]}); });</script>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const extension = path.resolve('.output/chrome-mv3');
  const ctx = await launchExtension('', extension);
  t.after(() => ctx.close());
  ctx.setDefaultTimeout(7000);
  const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker');
  const base = worker.url().split('/').slice(0, 3).join('/');
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'scripting', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  const settingsPage = await ctx.newPage();
  await settingsPage.goto(base + '/options.html');
  await settingsPage.getByRole('combobox').selectOption('dark');
  await settingsPage.getByText('Preference saved.').waitFor();
  for (const message of [{ version: 1, type: 'open' }, { version: 2, type: 'save', theme: 'light' }]) {
    const denied = await settingsPage.evaluate(m => chrome.runtime.sendMessage(m), message);
    assert.equal(denied.ok, false);
  }
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.getByRole('button', { name: 'Before' }).focus();
  const session = await ctx.newCDPSession(page);
  const browserSession = await ctx.browser().newBrowserCDPSession();
  const { targetInfos: tabs } = await browserSession.send('Target.getTargets', { filter: [{ type: 'tab' }] });
  const targetInfo = tabs.find(tab => tab.url === page.url());
  assert.ok(targetInfo, JSON.stringify(tabs));
  const id = new URL(base).hostname;
  async function openFromToolbar(source = page) {
    // A prior review can leave its palette visible even after worker termination.
    // Wait for a fresh invocation before exercising another command.
    const previous = source.getByRole('dialog').getByRole('combobox');
    if (await previous.isVisible()) {
      await previous.press('Escape');
      await previous.waitFor({ state: 'detached' });
    }
    for (let i = 0; i < 100; i++) {
      const { targetInfos } = await browserSession.send('Target.getTargets');
      if (!targetInfos.some(target => target.url === base + '/popup.html')) break;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    const target = source === page ? targetInfo :
      (await browserSession.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(t => t.url === source.url());
    assert.ok(target);
    await browserSession.send('Extensions.triggerAction', { id, targetId: target.targetId });
    // Chrome exposes the toolbar bubble as a CDP target outside Playwright's page list.
    const popupUrl = base + '/popup.html';
    let popupTarget;
    for (let attempt = 0; attempt < 50 && !popupTarget; attempt++) {
      const { targetInfos } = await browserSession.send('Target.getTargets');
      popupTarget = targetInfos.find(target => target.url === popupUrl);
      if (!popupTarget) await new Promise(resolve => setTimeout(resolve, 40));
    }
    assert.ok(popupTarget, 'Browser action opened the popup');
    const { sessionId } = await browserSession.send('Target.attachToTarget', { targetId: popupTarget.targetId });
    const started = performance.now();
    await browserSession.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({
      id: 1, method: 'Runtime.evaluate', params: { expression: "new Promise(resolve => { const click = () => { const b = document.querySelector('button'); if (b) { b.click(); resolve(); } else requestAnimationFrame(click); }; click(); })", awaitPromise: true }
    }) });
    await source.getByRole('dialog').getByRole('combobox').waitFor();
    return performance.now() - started;
  }
  await openFromToolbar();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  assert.equal(await dialog.getByRole('option').first().innerText(), 'Inspect file inputs');
  await dialog.getByRole('combobox').fill('table');
  await dialog.getByRole('combobox').press('Enter');
  await dialog.getByText('Tables: 1', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Before');
  await exerciseDeadlines({ ctx, page, openFromToolbar, base, settingsPage });
  await exerciseImages({ ctx, page, openFromToolbar, base });
  await exerciseCompare({ ctx, page, openFromToolbar, base, settingsPage });
  await exerciseVault({ ctx, base, page, openFromToolbar, received, interceptNextUpload });
  await exerciseTables({ ctx, page, openFromToolbar, base });
  if (process.env.FLOW_BENCHMARK === '1') {
    for (const mode of ['cold', 'warm']) {
      const timings = [];
      for (let trial = 0; trial < 30; trial++) {
        if (mode === 'cold' || trial === 0) {
          await page.reload();
          await page.evaluate(() => {
            const nodes = document.createDocumentFragment();
            for (let i = document.querySelectorAll('*').length; i < 5000; i++) nodes.append(document.createElement('i'));
            document.body.append(nodes);
          });
        }
        if (mode === 'cold') {
          const { targetInfos } = await session.send('Target.getTargets');
          const current = targetInfos.find(target => target.type === 'service_worker' && target.url === worker.url());
          if (current) await session.send('Target.closeTarget', { targetId: current.targetId });
        }
        timings.push(await openFromToolbar());
        await page.getByRole('combobox').press('Escape');
        await dialog.waitFor({ state: 'detached' });
      }
      timings.sort((a, b) => a - b);
      console.log(mode, 'p95 ms', Math.round(timings[28]));
    }
  }
  const shortcuts = await settingsPage.evaluate(() => chrome.commands.getAll());
  assert.ok(shortcuts.some(command => command.name === 'open-palette' && command.shortcut));
  const restrictedPopup = await ctx.newPage();
  await restrictedPopup.goto(base + '/popup.html');
  await restrictedPopup.getByText('Open command palette').click();
  await restrictedPopup.getByRole('status').getByText(/regular HTTP or HTTPS/).waitFor();
  const { targetInfos } = await session.send('Target.getTargets');
  const sw = targetInfos.find(target => target.type === 'service_worker' && target.url === worker.url());
  assert.ok(sw);
  await session.send('Target.closeTarget', { targetId: sw.targetId });
  await settingsPage.reload();
  await settingsPage.waitForFunction(() => document.querySelector('select')?.value === 'dark');
});







