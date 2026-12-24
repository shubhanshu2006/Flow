import assert from 'node:assert/strict';
import { exerciseVaultImages } from './image-scenario.mjs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';

async function sampleMemory(ctx) {
  const session = await ctx.browser().newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  await session.detach();
  const ids = processInfo.map(p => p.id).filter(id => Number.isSafeInteger(id) && id > 0);
  assert.ok(ids.length);
  const monitor = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $targets = Get-Process -Id ${ids.join(',')} -ErrorAction Stop
    $timer = [Diagnostics.Stopwatch]::StartNew()
    while ($timer.ElapsedMilliseconds -lt 30000) {
      $total = 0
      foreach ($item in $targets) {
        $item.Refresh()
        if (!$item.HasExited) { $total += $item.PrivateMemorySize64 }
      }
      [Console]::WriteLine($total)
      [Threading.Thread]::Sleep(10)
    }
  `], { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  const samples = [];
  const lines = createInterface({ input: monitor.stdout });
  lines.on('line', line => samples.push(Number(line)));
  await Promise.race([once(lines, 'line'), once(monitor, 'exit').then(() => {
    throw Error('Memory sampler exited before first sample');
  })]);
  return () => {
    monitor.kill();
    assert.ok(samples.length > 1 && samples.every(n => n > 0));
    console.log('Chromium private MiB (baseline, sampled peak, samples)',
      Math.round(samples[0] / 2 ** 20), Math.round(Math.max(...samples) / 2 ** 20), samples.length);
  };
}

export async function exerciseVault({ ctx, base, page, openFromToolbar, received, interceptNextUpload }) {
  const passphrase = 'disposable fixture passphrase';
  const data = Buffer.from('Flow synthetic CV only.');
  const vault = await ctx.newPage();
  await vault.goto(base + '/vault.html');
  await vault.getByLabel('Vault passphrase').fill(passphrase);
  await vault.getByRole('button', { name: 'Create vault' }).click();
  await vault.getByText('Personal profile', { exact: true }).click();
  await vault.getByLabel('Full name').fill('Synthetic Example');
  await vault.getByLabel('Email', { exact: true }).fill('fixture@example.test');
  await vault.getByLabel('Phone', { exact: true }).fill('5550100');
  await vault.getByRole('button', { name: 'Add skills', exact: true }).click();
  await vault.getByLabel('Skills 1').fill('TypeScript');
  for (const [field, entries] of Object.entries({
    Address: ['First street', 'Second street\nUnit 3'],
    Education: ['First school', 'Second school'],
  })) {
    for (const [i, text] of entries.entries()) {
      await vault.getByRole('button', { name: 'Add ' + field.toLowerCase(), exact: true }).click();
      await vault.getByLabel(field + ' ' + (i + 1)).fill(text);
      const details = vault.locator('details').filter({ has: vault.getByText('Individual fields for ' + field + ' ' + (i + 1), { exact: true }) }).last();
      await details.locator('summary').click();
      if (field === 'Address') {
        await details.getByLabel('City').fill(i ? 'Pune' : 'Chennai');
        await details.getByLabel('Country').fill('India');
        await details.getByLabel('Postal code').fill(i ? '012345' : '600001');
        await details.getByLabel('State').fill('Maharashtra');
      } else {
        await details.getByLabel('Graduation date').fill(i ? '2025-06-10' : '2020-01-01');
      }
      await details.locator('summary').click();
    }
  }
  await vault.getByRole('button', { name: 'Save profile' }).click();
  await vault.getByText('Profile saved.').waitFor();
  async function importFile(name, bytes) {
    await vault.getByLabel('File (up to 5 MiB)').setInputFiles({ name, mimeType: 'text/plain', buffer: bytes });
    await vault.getByRole('button', { name: 'Import file' }).click();
    await vault.getByRole('heading', { name, exact: true }).waitFor();
  }
  const maxBytes = 5 * 1024 * 1024;
  for (const size of [0, maxBytes + 1]) {
    const name = `invalid-${size}.txt`;
    await vault.getByLabel('File (up to 5 MiB)').setInputFiles({
      name, mimeType: 'text/plain', buffer: Buffer.alloc(size),
    });
    await vault.getByRole('button', { name: 'Import file' }).click();
    await vault.getByText(/Operation failed/).waitFor();
    assert.equal(await vault.getByRole('heading', { name }).count(), 0);
    await vault.reload();
    await vault.getByLabel('Vault passphrase').fill(passphrase);
    await vault.getByRole('button', { name: 'Unlock vault' }).click();
    await vault.getByLabel('File (up to 5 MiB)').waitFor();
    assert.equal(await vault.getByRole('heading', { name }).count(), 0);
  }
  await importFile('old.txt', Buffer.from('old'));
  await importFile('fixture.txt', data);
  const row = vault.locator('article').filter({ has: vault.getByRole('heading', { name: 'fixture.txt' }) });
  await row.getByText('Set default').click();
  await vault.getByText('Default saved.').waitFor();
  await vault.getByRole('button', { name: 'Lock this tab' }).click();
  await vault.getByLabel('Vault passphrase').fill('wrong passphrase');
  await vault.getByRole('button', { name: 'Unlock vault' }).click();
  await vault.getByText(/Could not unlock/).waitFor();
  await vault.getByLabel('Vault passphrase').fill(passphrase);
  await vault.getByRole('button', { name: 'Unlock vault' }).click();
  await row.waitFor();
  await vault.getByText('Personal profile', { exact: true }).click();
  assert.equal(await vault.getByLabel('Full name').inputValue(), 'Synthetic Example');

  async function review() {
    await page.bringToFront();
    await openFromToolbar();
    const pending = ctx.waitForEvent('page');
    await page.getByRole('option', { name: 'Attach a saved document' }).click();
    const tab = await pending;
    await tab.getByLabel('Vault passphrase').fill(passphrase);
    await tab.getByText('Unlock vault', { exact: true }).click();
    await tab.getByRole('button', { name: 'Approve attachment' }).waitFor();
    assert.match(await tab.getByLabel('Document', { exact: true }).locator('option:checked').innerText(), /fixture.txt/);
    return tab;
  }
  const canceled = await review();
  const impersonation = await vault.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }),
    new URL(canceled.url()).hash.slice(1));
  assert.equal(impersonation.ok, false);
  await canceled.getByRole('button', { name: 'Cancel' }).click();
  await canceled.getByText('Canceled.').waitFor();
  await canceled.close();
  assert.deepEqual(received, []);
  const stale = await review();
  await page.locator('input[type=file]').evaluate(el => el.replaceWith(el.cloneNode()));
  await stale.getByText('Approve attachment').click();
  await stale.getByText(/unconfirmed|field changed/i).waitFor();
  await stale.close();
  assert.deepEqual(received, []);
  const navigated = await review();
  await page.goto(new URL('/another-form', page.url()).href);
  await navigated.getByText('Approve attachment').click();
  await navigated.getByText(/unconfirmed|field changed/i).waitFor();
  assert.equal(await page.locator('input[type=file]').evaluate(el => el.files.length), 0);
  assert.deepEqual(received, []);
  await navigated.close();
  const changed = await review();
  await row.getByText('Edit', { exact: true }).click();
  const boundary = Buffer.alloc(maxBytes, 65);
  await vault.getByLabel('Replacement file (optional)').setInputFiles({ name: 'fixture.txt', mimeType: 'text/plain', buffer: boundary });
  await vault.getByRole('button', { name: 'Save changes' }).click();
  await row.getByText(/v2/).waitFor();
  await changed.getByText('Approve attachment').click();
  await changed.getByText(/unconfirmed/i).waitFor();
  assert.deepEqual(received, []);
  await changed.close();

  const approved = await review();
  const op = new URL(approved.url()).hash.slice(1);
  assert.equal(await page.locator('input[type=file]').evaluate(el => el.files.length), 0);
  assert.deepEqual(received, []);
  const finish = process.env.FLOW_MEMORY === '1' ? await sampleMemory(ctx) : undefined;
  const started = performance.now();
  try {
    await approved.getByRole('button', { name: 'Approve attachment' }).click();
    await approved.getByText('File selected in the field. Upload acceptance is unverified.').waitFor();
    console.log('5 MiB approval to verified local selection (ms):', Math.round(performance.now() - started));
  } finally { finish?.(); }
  assert.equal(received.length, 1);
  assert.deepEqual(received[0], boundary);
  const used = await approved.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }), op);
  assert.equal(used.ok, false);
  await approved.close();
  await page.locator('input[type=file]').evaluate(el => { el.value = ''; el.addEventListener('change', () => { el.value = ''; }, { once: true }); });
  const clears = await review();
  await clears.getByText('Approve attachment').click();
  await clears.getByText(/Attachment unconfirmed/).waitFor();
  await clears.close();
  const lost = await review();
  const cdp = await ctx.newCDPSession(page);
  const { targetInfos } = await cdp.send('Target.getTargets');
  const service = targetInfos.find(t => t.type === 'service_worker' && t.url.startsWith(base));
  await cdp.send('Target.closeTarget', { targetId: service.targetId });
  const before = received.length;
  await lost.getByText('Approve attachment').click();
  await lost.getByText(/Attachment unconfirmed/).waitFor();
  assert.equal(received.length, before);
  await lost.close();
  await page.locator('input[type=file]').evaluate(el => {
    el.addEventListener('change', event => {
      event.stopPropagation();
      el.setCustomValidity('Unsupported document');
    }, { once: true });
  });
  const rejected = await review();
  await rejected.getByText('Approve attachment').click();
  await rejected.getByText(/site marked the file field invalid/).waitFor();
  assert.equal(received.length, before);
  await rejected.close();
  await page.reload();
  // Keep the change handler on the stack until the receiver stops the worker.
  // This avoids racing the content script's delayed selection check.
  await page.locator('input[type=file]').evaluate(el => {
    el.addEventListener('change', event => {
      event.stopPropagation();
      const request = new XMLHttpRequest();
      request.open('POST', '/upload', false);
      request.send(el.files[0]);
    }, { once: true });
  });
  const interrupted = await review();
  const interruptedOp = new URL(interrupted.url()).hash.slice(1);
  const control = await ctx.newCDPSession(interrupted);
  const targets = await control.send('Target.getTargets');
  const worker = targets.targetInfos.find(t => t.type === 'service_worker' && t.url.startsWith(base));
  assert.ok(worker);
  let stopped;
  interceptNextUpload(async () => {
    stopped = await control.send('Target.closeTarget', { targetId: worker.targetId });
  });
  await interrupted.getByText('Approve attachment').click();
  await interrupted.getByText(/Attachment unconfirmed/).waitFor({ timeout: 10000 });
  assert.equal(await page.locator('input[type=file]').evaluate(el => el.files.length), 1);
  assert.ok(stopped?.success);
  const replay = await interrupted.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }), interruptedOp);
  assert.equal(replay.ok, false);
  assert.equal(received.length, before + 1);
  assert.deepEqual(received[before], boundary);
  await interrupted.close();
  await page.reload();
  await row.getByRole('button', { name: 'Preview' }).click();
  await vault.getByText('Preview: fixture.txt').waitFor();
  vault.once('dialog', d => d.accept());
  await row.getByRole('button', { name: 'Delete' }).click();
  await row.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    document.body.innerHTML = `<form>
      <label>Full name<input autocomplete="name"></label>
      <label>Email<input type="email"></label>
      <input name="phone">
      <input type="password" autocomplete="email">
      <input autocomplete="one-time-code" aria-label="Phone">
      <input autocomplete="cc-name" aria-label="Full name">
      <input name="email" value="Existing">
      <input hidden name="phone">
      <button>Submit</button></form>`;
    document.querySelector('form').onsubmit = e => { e.preventDefault(); document.title = 'Submitted'; };
  });
  async function contactReview(count = 3) {
    await page.bringToFront();
    await openFromToolbar();
    const pending = ctx.waitForEvent('page');
    await page.getByRole('option', { name: 'Fill profile fields' }).click();
    const tab = await pending;
    await tab.getByLabel('Vault passphrase').fill(passphrase);
    await tab.getByText('Unlock vault', { exact: true }).click();
    await tab.getByText('Review profile fields').waitFor();
    if (count !== null) assert.equal(await tab.getByRole('checkbox').count(), count);
    assert.equal(await tab.locator('input:checked').count(), 0);
    return tab;
  }
  const cancelForm = await contactReview();
  const formOp = new URL(cancelForm.url()).hash.slice(1);
  const wrongTab = await vault.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }), formOp);
  assert.equal(wrongTab.ok, false);
  await cancelForm.getByLabel('Fill Email').check();
  await cancelForm.getByText('Cancel', { exact: true }).click();
  await cancelForm.getByText('Canceled.').waitFor();
  const canceledPlan = await cancelForm.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }), formOp);
  assert.equal(canceledPlan.ok, false);
  await cancelForm.close();
  assert.equal(await page.locator('form input[type=email]').inputValue(), '');
  const widget = await contactReview();
  await widget.getByLabel('Fill Phone').check();
  const phone = page.locator('input[name=phone]:visible');
  await phone.evaluate(el => el.setAttribute('role', 'combobox'));
  await widget.getByText('Fill selected fields').click();
  await widget.getByText(/Phone — Skipped/).waitFor({ timeout: 5000 });
  assert.equal(await phone.inputValue(), '');
  await widget.close();
  await phone.evaluate(el => el.removeAttribute('role'));
  const switched = await contactReview();
  await switched.getByLabel('Fill Phone').check();
  await phone.evaluate(el => el.autocomplete = 'one-time-code');
  await switched.getByText('Fill selected fields').click();
  await switched.getByText(/Phone — Skipped/).waitFor({ timeout: 5000 });
  assert.equal(await phone.inputValue(), '');
  await switched.close();
  await phone.evaluate(el => el.removeAttribute('autocomplete'));
  const preview = await contactReview();
  await preview.getByLabel('Full name', { exact: true }).fill('Edited Example');
  await preview.getByLabel('Fill Full name').check();
  await preview.getByLabel('Fill Email').check();
  await page.getByLabel('Email', { exact: true }).fill('manual@example.test');
  await preview.getByText('Fill selected fields').click();
  await preview.getByText(/Full name — Filled.*Email — Skipped/).waitFor({ timeout: 5000 });
  const consumed = await preview.evaluate(op => chrome.runtime.sendMessage({ type: 'vault.review', op }),
    new URL(preview.url()).hash.slice(1));
  assert.equal(consumed.ok, false);
  await preview.close();
  const values = () => page.locator('form input').evaluateAll(nodes => nodes.map(n => n.value));
  assert.deepEqual(await values(), ['Edited Example','manual@example.test','','','','','Existing','']);
  await page.locator('form').evaluate(form => form.reset());
  const rerender = await contactReview();
  for (const box of await rerender.getByRole('checkbox').all()) await box.check();
  await page.evaluate(() => {
    const [name, email, phone] = document.querySelectorAll('input');
    name.replaceWith(name.cloneNode());
    email.oninput = () => setTimeout(() => { email.value = ''; }, 10);
    phone.onchange = () => phone.setCustomValidity('Unsupported');
  });
  await rerender.getByText('Fill selected fields').click();
  await rerender.getByText(/Skipped.*Changed by site.*Invalid/).waitFor({ timeout: 5000 });
  assert.equal(await page.title(), 'Fixture');
  await rerender.close();
  await page.reload();
  const { build } = await import('vite');
  const [fixture] = await build({ configFile: false, logLevel: 'error', mode: 'production',
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, lib: { entry: 'tests/controlled-form.jsx', name: 'Fixture', formats: ['iife'] } },
  });
  await page.evaluate(() => document.body.replaceChildren());
  await page.addScriptTag({ content: fixture.output[0].code });
  await page.getByText('Step 1').waitFor();
  const first = await contactReview(2);
  const address = first.getByLabel('Fill Address');
  assert.ok(await address.isDisabled());
  await first.getByLabel('Saved Address entry').selectOption('0');
  await address.check();
  await first.getByLabel('Saved Address entry').selectOption('1');
  assert.equal(await address.isChecked(), false);
  await address.check();
  await first.getByLabel('Fill Email').check();
  await first.getByText('Fill selected fields').click();
  await first.getByText(/Address — Filled.*Email — Changed by site/).waitFor({ timeout: 5000 });
  await first.close();
  const state = async () => JSON.parse(await page.locator('output').textContent());
  assert.deepEqual(await state(), { address: 'Second street\nUnit 3', education: '', submits: 0 });
  await page.getByRole('combobox').press('Escape');
  await page.getByText('Next', { exact: true }).click();
  await page.getByText('Step 2').waitFor();
  const second = await contactReview(1);
  await second.getByLabel('Saved Education entry').selectOption('1');
  await second.getByLabel('Education', { exact: true }).fill('Edited school');
  await second.getByLabel('Fill Education').check();
  await second.getByText('Fill selected fields').click();
  await second.getByText(/Education — Filled/).waitFor({ timeout: 5000 });
  assert.deepEqual(await state(), { address: 'Second street\nUnit 3', education: 'Edited school', submits: 0 });
  assert.equal(await page.getByLabel('Consent').isChecked(), false);
  assert.deepEqual(await values(), ['', '', '', 'on']);
  await second.close();
  await page.getByRole('combobox').press('Escape');
  for (const step of [3, 4]) {
    await page.getByText('Next', { exact: true }).click();
    await page.getByText('Step ' + step).waitFor();
    const controlled = await contactReview(2);
    await controlled.getByLabel('Saved Address entry').selectOption('1');
    await controlled.getByLabel('Fill Country').check();
    await controlled.getByLabel('Fill Skills').check();
    await controlled.getByText('Fill selected fields').click();
    await controlled.getByText(/Country — Selected locally.*Skills — Selected locally.*may reset/).waitFor({ timeout: 5000 });
    await controlled.close();
    const selectedValues = () => page.locator('form input:checked').evaluateAll(nodes => nodes.map(n => n.value));
    assert.deepEqual(await selectedValues(), ['IN','ts']);
    await page.getByRole('combobox').press('Escape');
    await page.getByText('Rerender', { exact: true }).click();
    const retained = step === 3;
    assert.deepEqual(JSON.parse(await page.locator('pre').textContent()), {
      country: retained ? 'IN' : '', skill: retained ? 'ts' : '', renders: 1, clicks: 0,
    });
    assert.deepEqual(await selectedValues(), retained ? ['IN','ts'] : []);
    assert.equal((await state()).submits, 0);
  }
  await page.reload();
  await page.evaluate(() => {
    document.body.innerHTML = `<form>
      <label>City<input autocomplete="address-level2"></label>
      <label>Postal code<input autocomplete="postal-code"></label>
      <label>Country<select autocomplete="country"><option value="">Choose</option><option value="IN">India</option></select></label>
      <label>State<select><option value="">Choose</option><option value="a">Maharashtra</option><option value="b">Maharashtra</option></select></label>
      <label>Graduation date<input type="date" min="2022-01-01"></label>
      <label>Verification code<input autocomplete="postal-code"></label>
    </form>`;
  });
  const parts = await contactReview(5);
  await parts.getByLabel('Saved Address entry').selectOption('0');
  await parts.getByLabel('Fill City').check();
  await parts.getByLabel('Fill Postal code').check();
  await parts.getByLabel('Saved Address entry').selectOption('1');
  assert.equal(await parts.locator('input:checked').count(), 0);
  await parts.getByLabel('Saved Education entry').selectOption('0');
  for (const box of await parts.getByRole('checkbox').all()) await box.check();
  await parts.getByText('Fill selected fields').click();
  await parts.getByText(/City — Filled.*Postal code — Filled.*Country — Filled.*State — Skipped.*Graduation date — Skipped/).waitFor({ timeout: 5000 });
  assert.deepEqual(await values(), ['Pune','012345','','']);
  assert.deepEqual(await page.locator('form select').evaluateAll(nodes => nodes.map(n => n.value)), ['IN','']);
  await parts.close();
  const date = await contactReview(2);
  await date.getByLabel('Saved Education entry').selectOption('1');
  await date.getByLabel('Fill Graduation date').check();
  await date.getByText('Fill selected fields').click();
  await date.getByText(/Graduation date — Filled/).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('input[type=date]').inputValue(), '2025-06-10');
  await date.close();
  await page.locator('form select').first().selectOption('');
  const changedOptions = await contactReview(2);
  await changedOptions.getByLabel('Saved Address entry').selectOption('1');
  await changedOptions.getByLabel('Fill Country').check();
  await page.locator('form select').first().evaluate(select => {
    select.options[1].value = 'different';
  });
  await changedOptions.getByText('Fill selected fields').click();
  await changedOptions.getByText(/Country — Skipped/).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('form select').first().inputValue(), '');
  await changedOptions.close();
  await page.reload();
  async function groups() {
    await page.evaluate(() => {
      document.body.innerHTML = `<form>
        <fieldset><legend>Country</legend>
          <label><input type="radio" name="country" value="CA">Canada</label>
          <label><input type="radio" name="country" value="IN">India</label>
        </fieldset>
        <fieldset><legend>Technical skills</legend>
          <label><input type="checkbox" name="skills[]" value="js">JavaScript</label>
          <label><input type="checkbox" name="skills[]" value="ts">TypeScript</label>
        </fieldset>
        <fieldset><legend>Consent</legend>
          <label><input type="checkbox" name="consent" value="legal">Accept terms</label>
          <label><input type="checkbox" name="consent" value="ads">Marketing</label>
        </fieldset>
        <fieldset><legend>State</legend>
          <label><input type="radio" name="state" value="first" checked>First</label>
          <label><input type="radio" name="state" value="second">Maharashtra</label>
        </fieldset></form>`;
    });
    const tab = await contactReview(2);
    await tab.getByLabel('Saved Address entry').selectOption('1');
    await tab.getByLabel('Fill Country').check();
    await tab.getByLabel('Fill Skills').check();
    return tab;
  }
  const checked = () => page.locator('form input:checked').evaluateAll(nodes => nodes.map(n => n.value));
  const groupReview = await groups();
  assert.deepEqual(await checked(), ['first']);
  await groupReview.getByText('Fill selected fields').click();
  await groupReview.getByText(/Country — Selected locally.*Skills — Selected locally/).waitFor({ timeout: 5000 });
  assert.deepEqual(await checked(), ['IN','ts','first']);
  await groupReview.close();
  await page.reload();
  const staleGroup = await groups();
  await page.getByRole('combobox').press('Escape');
  await page.getByLabel('Canada').check();
  await page.getByLabel('TypeScript').evaluate(input => input.replaceWith(input.cloneNode()));
  await staleGroup.getByText('Fill selected fields').click();
  await staleGroup.getByText(/Country — Skipped.*Skills — Skipped/).waitFor({ timeout: 5000 });
  assert.deepEqual(await checked(), ['CA','first']);
  await staleGroup.close();
  await page.reload();
  if (process.env.FLOW_PRACTICE === '1') {
    const local = page.url();
    for (const [url, selector] of [
      ['https://www.qa-practice.com/elements/input/email', '#id_email'],
      ['https://testautomationpractice.blogspot.com/', '#email'],
    ]) {
      // Only fetch the public markup. Block scripts, submissions and subsequent traffic.
      let loaded = false;
      const guard = async route => {
        const req = route.request();
        if (loaded || req.url() !== url || req.method() !== 'GET' || !req.isNavigationRequest())
          return route.abort();
        loaded = true;
        const response = await route.fetch({ maxRedirects: 0 });
        await route.fulfill({ response, headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': "default-src 'none'; form-action 'none'; base-uri 'none'",
        } });
      };
      await page.route('**/*', guard);
      try {
        assert.equal((await page.goto(url)).status(), 200);
        const input = page.locator(selector);
        assert.equal(await input.inputValue(), '');
        await page.evaluate(() => {
          document.addEventListener('submit', event => {
            event.preventDefault();
            document.documentElement.dataset.submitted = 'yes';
          }, true);
        });
        const review = await contactReview(null);
        await review.getByText(new URL(url).origin, { exact: true }).waitFor();
        await review.getByLabel('Fill Email').check();
        await review.getByText('Fill selected fields').click();
        await review.getByText(/Email — Filled/).waitFor({ timeout: 5000 });
        assert.equal(await input.inputValue(), 'fixture@example.test');
        assert.equal(await page.locator('html').getAttribute('data-submitted'), null);
        assert.equal(page.url(), url);
        await review.close();
        console.log('Practice markup passed', new URL(url).hostname);
      } finally {
        await page.goto('about:blank');
        await page.unroute('**/*', guard);
      }
    }
    await page.goto(local);
  }
  await exerciseVaultImages(vault);
  await vault.close();
}
