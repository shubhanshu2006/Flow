import assert from 'node:assert/strict';

async function fixture(tab) {
  const base64 = await tab.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(canvas.width,canvas.height);
    let state = 127;
    for (let i = 0; i < pixels.data.length; i += 4) {
      state = (Math.imul(1664525,state) + 1013904223) >>> 0;
      pixels.data.set([state & 255, (state >>> 8) & 255, state >>> 24, 255],i);
    }
    ctx.putImageData(pixels,0,0);
    ctx.clearRect(0,0,96,96);
    return canvas.toDataURL().split(',')[1];
  });
  return { name:'pixel-test.png', mimeType:'image/png', buffer:Buffer.from(base64,'base64') };
}

async function download(tab, control) {
  const pending = tab.waitForEvent('download');
  await control.click();
  const file = await pending;
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  if (process.env.FLOW_IMAGE_FIXTURES === '1') await file.saveAs('test-results/' + file.suggestedFilename());
  return { name:file.suggestedFilename(), bytes:Buffer.concat(chunks) };
}

export async function exerciseImages({ctx, page, openFromToolbar, base}) {
  await page.bringToFront();
  await openFromToolbar();
  const pending = ctx.waitForEvent('page');
  await page.getByRole('option',{name:'Resize and compress an image'}).click();
  const tab = await pending;
  await tab.waitForURL(base + '/images.html');
  const source = await fixture(tab);
  const input = tab.getByLabel('Choose image');
  await input.setInputFiles(source);
  const width = tab.getByLabel('Width (px)');
  const height = tab.getByLabel('Height (px)');
  const limit = tab.getByLabel('Maximum size (KB)');
  const format = tab.getByLabel('Output format');
  const create = tab.getByText('Create copy',{exact:true});
  const link = tab.getByRole('link',{name:'Download copy'});
  await width.fill('320');
  assert.equal(await height.inputValue(),'240');
  await format.selectOption('image/jpeg');
  await limit.fill('30');
  await create.click();
  await tab.getByText(/Within 30 KB/).waitFor();
  const jpeg = await download(tab,link);
  assert.equal(jpeg.name,'pixel-test-320x240.jpg');
  assert.ok(jpeg.bytes.length <= 30000 && jpeg.bytes.length > 0);
  assert.equal(jpeg.bytes.readUInt16BE(0),0xffd8);
  await limit.fill('1');
  assert.equal(await link.count(),0);
  await create.click();
  await tab.getByText(/Size limit not met/).waitFor();
  assert.equal(await link.count(),0);
  await format.selectOption('image/png');
  await create.click();
  await tab.getByText(/Size limit not met/).waitFor();
  assert.equal(await link.count(),0);
  await limit.fill('');
  await tab.getByLabel('Keep original proportions').uncheck();
  await height.fill('180');
  assert.equal(await width.inputValue(),'320');
  await create.click();
  const png = await download(tab,link);
  assert.equal(png.bytes.readUInt32BE(16),320);
  assert.equal(png.bytes.readUInt32BE(20),180);
  await format.selectOption('image/webp');
  await create.click();
  const webp = await download(tab,link);
  assert.equal(webp.bytes.toString('ascii',8,12),'WEBP');
  for (const [output,mimeType] of [[jpeg,'image/jpeg'],[webp,'image/webp']]) {
    await input.setInputFiles({name:output.name,mimeType,buffer:output.bytes});
    await tab.getByText(/Original dimensions/).waitFor();
    assert.equal(await width.inputValue(),'320');
  }
  await input.setInputFiles({...source,buffer:Buffer.from('not an image')});
  await tab.getByRole('alert').waitFor();
  assert.equal(await link.count(),0);
  await tab.close();
}

export async function exerciseVaultImages(vault) {
  const original = await fixture(vault);
  await vault.getByLabel('File (up to 5 MiB)').setInputFiles(original);
  await vault.getByRole('button',{ name:'Import file' }).click();
  const row = vault.locator('article').filter({hasText:original.name});
  await row.getByRole('button',{name:'Preview'}).click();
  await vault.getByText('Resize and compress an image',{exact:true}).click();
  await vault.getByLabel('Width (px)').fill('160');
  await vault.getByText('Create copy',{exact:true}).click();
  await vault.getByText('Save copy to vault',{exact:true}).click();
  await vault.getByRole('heading',{name:'pixel-test-160x120.png'}).waitFor();
  const unchanged = await download(vault,row.getByRole('button',{name:'Download',exact:true}));
  assert.deepEqual(unchanged.bytes,original.buffer);
  assert.match(await row.innerText(),/v1/);
}
