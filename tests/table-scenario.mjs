import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';

export async function exerciseTables({ ctx, page, openFromToolbar, base }) {
  const local = page.url();
  await page.goto(new URL('/catalog?private=redacted#fragment',local).href);
  await page.evaluate(() => {
    document.body.innerHTML = `<table><tr><td>Headerless</td></tr></table>
      <table><thead><tr><th>Code</th><th>Item</th><th>Note</th><th>Ignore</th></tr></thead>
        <tbody>
          <tr><td>0012</td><td>東京 &amp; "Tea"<span hidden>secret</span></td><td>=1+1</td><td>A</td></tr>
          <tr><td>0012</td><td>東京 &amp; "Tea"</td><td>=1+1</td><td>B</td></tr>
          <tr hidden><td>secret</td><td></td><td></td><td></td></tr>
          <tr><td>0007</td><td>Fresh   fruit<input type=password value="secret"></td><td>a|b</td><td>C</td></tr>
        </tbody></table>
      <table><tr><td colspan="2">Unsupported</td></tr></table>`;
  });
  await page.bringToFront();
  await openFromToolbar();
  const pending = ctx.waitForEvent('page');
  await page.getByRole('option',{name:'Export a table'}).click();
  const tab = await pending;
  await tab.waitForURL(base + '/export.html#*');
  await tab.getByText('Headerless').waitFor();
  await tab.getByText(/Skipped 1/).waitFor();
  await tab.getByLabel('Table', { exact:true }).selectOption('1');
  await tab.locator('summary').click();
  await tab.getByLabel('Ignore').uncheck();
  await tab.getByLabel('Remove duplicate rows').check();
  await tab.getByLabel('Include source URL').check();
  await tab.getByText('Preview · 2 rows').waitFor();
  const source = new URL('/catalog', local).href;
  const rows = [['0012','東京 & "Tea"','=1+1',source],['0007','Fresh fruit','a|b',source]];
  const actual = await tab.locator('tbody tr').evaluateAll(nodes => nodes.map(r => Array.from(r.cells,c => c.textContent)));
  assert.deepEqual(actual, rows);
  await page.evaluate(() => document.body.replaceChildren());
  for (const format of ['xlsx','csv','json','md']) {
    await tab.getByLabel('File format').selectOption(format);
    const wait = tab.waitForEvent('download');
    await tab.getByRole('button',{name:/Download/}).click();
    const download = await wait;
    assert.equal(download.suggestedFilename(),'flow-table-2.' + format);
    if (process.env.FLOW_EXPORT_FIXTURES === '1') await download.saveAs('test-results/' + download.suggestedFilename());
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    const content = format === 'xlsx' ? strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']) : bytes.toString();
    assert.doesNotMatch(content,/secret|redacted|fragment|Unsupported/);
    assert.ok(content.includes('0012') && content.includes('東京') && content.includes(source));
    if (format === 'xlsx') assert.ok(content.includes('>=1+1</t>') && !content.includes('<f>'));
    if (format === 'json') assert.deepEqual(JSON.parse(content).map(Object.values),rows);
    if (format === 'csv') assert.ok(content.includes("'=1+1"));
    if (format === 'md') assert.ok(content.includes('a\\|b'));
  }
  await tab.reload();
  await tab.getByText(/Table preview unavailable/).waitFor();
  await tab.close();
  await page.goto(local);
}
