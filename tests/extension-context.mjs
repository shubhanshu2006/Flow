import { chromium } from 'playwright';
import path from 'node:path';
import assert from 'node:assert/strict';

export async function launchExtension(dir, extension) {
  const executablePath = process.env.FLOW_EXTENSION_BROWSER;
  const loadViaApi = process.env.FLOW_LOAD_API === '1';
  const args = ['--enable-unsafe-extension-debugging'];
  if (executablePath) args.push('--headless=new');
  if (!loadViaApi) args.push('--disable-extensions-except=' + extension, '--load-extension=' + extension);
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: 'chromium', executablePath, headless: true, args,
    ignoreDefaultArgs: loadViaApi ? ['--disable-extensions'] : [],
  });
  try {
    console.log('Packaged extension browser', ctx.browser().version());
    if (loadViaApi) {
      const session = await ctx.browser().newBrowserCDPSession();
      const { extensions } = await session.send('Extensions.getExtensions');
      if (!extensions.some(e => e.enabled && path.resolve(e.path) === extension))
        await session.send('Extensions.loadUnpacked', { path: extension });
      await session.detach();
    }
    const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 10000 });
    const commands = await worker.evaluate(() => chrome.commands.getAll());
    assert.ok(commands.some(c => c.name === 'open-palette' && c.shortcut));
    return ctx;
  } catch (error) {
    await ctx.close();
    throw error;
  }
}
