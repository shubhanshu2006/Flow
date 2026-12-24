import assert from 'node:assert/strict';

export async function exerciseCompare({ ctx, page, openFromToolbar, base, settingsPage }) {
  const local = page.url();
  const second = await ctx.newPage();
  const unrelated = await ctx.newPage();
  async function setup(tab, name, price) {
    await tab.goto(new URL('/' + name + '?key=private#section', local).href);
    await tab.evaluate(({name, price}) => {
      document.title = name + ' listing';
      document.body.innerHTML = `<h1>City bike</h1>
        <dl><dt>Color</dt><dd>Blue</dd></dl>
        <table><tr><th>Price</th><td>${price}</td></tr></table>
        <p>${name} delivery available</p>
        <p hidden>excluded</p><form><p>excluded</p><input value="excluded"></form>
        <textarea>excluded</textarea><div contenteditable>excluded</div>
        <iframe srcdoc="<p>excluded</p>"></iframe>`;
    }, {name, price});
  }
  await setup(page,'North','100');
  await setup(second,'South','200');
  await setup(unrelated,'Unrelated','300');
  const denied = await settingsPage.evaluate(() => chrome.runtime.sendMessage({ type:'compare.add' }));
  assert.equal(denied.ok, false);
  async function add(tab) {
    await tab.bringToFront();
    await openFromToolbar(tab);
    await tab.getByRole('option',{name:'Add tab to search and compare'}).click();
  }
  const pending = ctx.waitForEvent('page');
  await add(page);
  const review = await pending;
  await review.waitForURL(base + '/compare.html#*');
  const box = name => review.getByRole('checkbox', { name: new RegExp('/' + name) });
  await box('North').waitFor();
  const used = await review.evaluate(ticket => chrome.runtime.sendMessage({ type:'compare.claim', ticket }),
    new URL(review.url()).hash.slice(1));
  assert.equal(used.ok, false);
  await add(second);
  await box('South').waitFor();
  assert.equal(await review.getByRole('checkbox').count(), 2);
  assert.equal(await review.locator(':checked').count(), 0);
  assert.doesNotMatch(await review.locator('body').innerText(), /Unrelated|private|section|listing/);
  const load = review.getByText('Load selected tabs', {exact:true});
  await box('North').check();
  await load.click();
  await review.getByText('1 selected · 1 loaded').waitFor();
  const search = review.getByRole('searchbox');
  await search.fill('delivery');
  await review.getByText(/1 of 1 tabs match/).waitFor();
  await box('South').check();
  await load.click();
  await review.getByText('2 selected · 2 loaded').waitFor();
  await search.fill('delivery');
  await review.getByText(/2 of 2 tabs match/).waitFor();
  await search.fill('excluded');
  await review.getByText(/0 of 2 tabs match/).waitFor();
  await search.fill('south delivery');
  await review.getByText(/1 of 2 tabs match/).waitFor();
  const price = review.getByRole('row').filter({ hasText:'Price' });
  assert.deepEqual(await price.locator('td').allTextContents(), ['100','200']);
  await review.getByText('Color', {exact:true}).waitFor();
  await review.getByLabel('Differences only').check();
  assert.equal(await review.getByText('Color', {exact:true}).count(), 0);
  assert.equal(await price.count(), 1);
  assert.doesNotMatch(await review.locator('body').innerText(), /Unrelated|private|section|300/);
  await review.getByText('Go to tab', {exact:true}).first().click();
  await page.waitForFunction(() => document.visibilityState === 'visible');
  await page.getByRole('dialog').waitFor({state:'detached'});
  await review.bringToFront();
  await second.goto(new URL('/changed',local).href);
  await review.getByRole('alert').waitFor();
  await review.getByText('1 selected · 1 loaded').waitFor();
  await review.getByText(/0 of 1 tabs match/).waitFor();
  assert.doesNotMatch(await review.locator('body').innerText(), /South|200/);
  await page.evaluate(() => document.body.append('X'.repeat(61000) + 'beyond-limit'));
  await load.click();
  await review.getByText('Partial scan').waitFor();
  await search.fill('beyond-limit');
  await review.getByText(/0 of 1 tabs match/).waitFor();
  await box('North').uncheck();
  assert.equal(await search.count(), 0);
  await box('North').check();
  await load.click();
  await review.getByText('Partial scan').waitFor();
  await review.getByText('Remove', {exact:true}).click();
  await review.getByText('0 selected · 0 loaded').waitFor();
  assert.equal(await search.count(), 0);
  await review.close();
  await second.close();
  await unrelated.close();
  await page.goto(local);
}
