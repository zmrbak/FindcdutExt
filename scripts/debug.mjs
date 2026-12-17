import { chromium } from 'playwright';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const extensionPath = resolve(projectRoot, 'dist');
const executablePath =
  process.env.DEBUG_BROWSER ||
  [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].find(existsSync);

if (!executablePath) throw new Error('未找到 Chrome 或 Edge 可执行文件');
if (!existsSync(resolve(extensionPath, 'manifest.json'))) {
  throw new Error('未找到 dist/manifest.json，请先运行 npm run build');
}

const logs = [];
const context = await chromium.launchPersistentContext(
  mkdtempSync(join(tmpdir(), 'findcdut-ext-debug-')),
  {
    executablePath,
    headless: false,
    chromiumSandbox: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--enable-unsafe-extension-debugging',
      '--no-first-run',
      '--no-default-browser-check',
      '--start-maximized'
    ],
    viewport: null
  }
);

const page = context.pages()[0] ?? (await context.newPage());
page.on('console', (message) => logs.push(`[console.${message.type()}] ${message.text()}`));
page.on('pageerror', (error) => logs.push(`[pageerror] ${error.message}`));
page.on('requestfailed', (request) => {
  logs.push(`[requestfailed] ${request.url()} ${request.failure()?.errorText ?? ''}`);
});

const cdp = await context.newCDPSession(page);
const { targetInfos } = await cdp.send('Target.getTargets');
const extensionTargets = targetInfos
  .filter((target) => target.url.startsWith('chrome-extension://'))
  .map((target) => ({ type: target.type, url: target.url }));

try {
  await page.goto('https://findcdut.libsp.cn/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(5000);
} catch (error) {
  logs.push(`[goto] ${error.message}`);
}

const state = await page.evaluate(() => ({
  url: location.href,
  title: document.title,
  launcherInjected: !!document.querySelector('.fc-ext-launcher'),
  panelInjected: !!document.querySelector('.fc-ext-panel'),
  styleInjected: !!document.getElementById('fc-ext-style'),
  bodyTextSample: (document.body?.innerText ?? '').slice(0, 200)
}));

if (state.launcherInjected) {
  await page.click('.fc-ext-launcher');
  state.panelVisibleAfterClick = await page.locator('.fc-ext-panel').isVisible();
}

const screenshotPath = resolve(projectRoot, 'debug-screenshot.png');
await page.screenshot({ path: screenshotPath });

console.log(
  JSON.stringify(
    {
      state,
      extensionTargets,
      serviceWorkers: context.serviceWorkers().map((worker) => worker.url()),
      screenshotPath,
      logs: logs.slice(0, 40)
    },
    null,
    2
  )
);

await context.close();
