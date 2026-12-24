import assert from 'node:assert/strict';
import { delimiter } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { build } from 'vite';

// Exercise the DOM engine independently of extension loading and toolbar CDP APIs.
const [bundle] = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, target: 'chrome120',
    lib: { entry: 'src/forms/targets.ts', name: 'FlowForms', formats: ['iife'] } },
});
const binaries = process.env.FLOW_FORM_BROWSERS?.split(delimiter).filter(Boolean) ?? [];
for (const [index, executablePath] of [undefined, ...binaries].entries()) {
  test('Profile form DOM compatibility ' + (index || 'bundled'), async t => {
    const browser = await chromium.launch({ executablePath, channel: executablePath ? undefined : 'chromium' });
    t.after(() => browser.close());
    t.diagnostic('Browser ' + browser.version());
    const page = await browser.newPage();
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: `
      <form>
        <label>Full name<input autocomplete="name"></label>
        <label>Email<input type="email"></label>
        <label>Phone<input type="tel"></label>
        <label>City<select><option value="">Choose</option><option value="p">Pune</option></select></label>
        <div role="combobox"><input autocomplete="name"></div>
        <input role="combobox" autocomplete="email">
        <input list="cities" autocomplete="address-level2"><datalist id="cities"></datalist>
        <input aria-readonly="true" name="phone">
        <div aria-disabled="true"><input name="email"></div>
        <input aria-autocomplete="list" name="phone">
        <input type="password" autocomplete="name" value="synthetic-secret">
        <input autocomplete="one-time-code" name="phone" value="synthetic-otp">
        <input aria-label="Card number" autocomplete="email" value="synthetic-payment">
        <input type="hidden" name="email">
        <div contenteditable="true"><input name="email"></div>
        <iframe srcdoc="<input name='email'>"></iframe>
        <div id="host"></div>
      </form>` }));
    await page.goto('https://fixture.invalid/');
    await page.addScriptTag({ content: bundle.output[0].code });
    const result = await page.evaluate(async () => {
      const messages = [];
      const events = [];
      const form = document.querySelector('form');
      const sensitive = [...form.querySelectorAll('input[value^="synthetic-"]')];
      for (const el of sensitive) {
        Object.defineProperty(el, 'value', { configurable: true,
          get() { throw Error('Read of excluded field'); },
          set() { throw Error('Write to excluded field'); },
        });
      }
      const shadow = document.querySelector('#host').attachShadow({ mode: 'open' });
      shadow.innerHTML = '<input name="email">';
      form.onsubmit = e => { e.preventDefault(); events.push('submit'); };
      form.oninput = e => events.push(e.target.type);
      // Only the transport is substituted. No vault or personal profile is opened.
      window.chrome ??= {};
      window.chrome.runtime = { sendMessage: async packet => { messages.push(packet); return { ok: true }; } };
      await window.FlowForms.proposeForm();
      const fields = messages[0]?.fields ?? [];
      const sample = { 'Full name': 'Test Person', Email: 'test@example.test', Phone: '12345', City: 'Pune' };
      // Recheck eligibility even when a native field becomes a widget after review.
      form.querySelector('input[type=tel]').setAttribute('role', 'combobox');
      const outcomes = await window.FlowForms.receiveForm({ type: 'vault.fill',
        edits: fields.map(field => ({ ...field, value: sample[field.key] })) });
      for (const el of sensitive) delete el.value;
      if (sensitive.length !== 3) throw Error('Missing sensitive input fixture');
      return { messages, events, outcomes, city: form.querySelector('select').value,
        untouched: [...form.querySelectorAll('input')].slice(2).every(el => el.value === el.defaultValue),
        frame: form.querySelector('iframe').contentDocument.querySelector('input').value,
        shadow: shadow.querySelector('input').value };
    });
    assert.equal(result.messages.length, 1);
    const [packet] = result.messages;
    assert.equal(packet.type, 'vault.form');
    assert.deepEqual(packet.fields.map(field => field.key), ['Full name','Email','Phone','City']);
    for (const field of packet.fields) assert.deepEqual(Object.keys(field).sort(), ['key','reason','token']);
    assert.equal(JSON.stringify(packet).includes('synthetic-'), false);
    assert.deepEqual(result.outcomes, ['Filled','Filled','Skipped','Filled']);
    assert.deepEqual(result.events, ['text','email','select-one']);
    assert.equal(result.city, 'p');
    assert.ok(result.untouched);
    assert.equal(result.frame, '');
    assert.equal(result.shadow, '');
  });
}
