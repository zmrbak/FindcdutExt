import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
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

if (!executablePath) throw new Error('未找到 Edge 或 Chrome 可执行文件');

const viteBin = resolve(projectRoot, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
  cwd: projectRoot,
  stdio: ['ignore', 'pipe', 'pipe']
});

let outputBuffer = '';
let reloadTimer;
let page;
let popupPage;
let resolveReady;
const ready = new Promise((resolve) => {
  resolveReady = resolve;
});

function scheduleReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    if (!page) return;
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      if (popupPage && !popupPage.isClosed()) await popupPage.reload();
      console.log('[dev] 已同步最新代码');
    } catch (error) {
      console.error('[dev] 同步更新失败：', error);
    }
  }, 300);
}

server.stdout.on('data', (chunk) => {
  const text = chunk.toString();
  process.stdout.write(text);
  outputBuffer = (outputBuffer + text).slice(-2000);
  if (outputBuffer.includes('ready in')) {
    outputBuffer = '';
    resolveReady();
  } else if (outputBuffer.includes('hmr update') || outputBuffer.includes('page reload')) {
    outputBuffer = '';
    scheduleReload();
  }
});
server.stderr.on('data', (chunk) => process.stderr.write(chunk));
server.on('exit', (code) => {
  if (code !== 0 && code !== null) console.error(`[dev] Vite 退出，代码 ${code}`);
});

let context;
async function shutdown() {
  clearTimeout(reloadTimer);
  await context?.close().catch(() => {});
  server.kill();
  process.exit(0);
}
process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

await ready;
while (!existsSync(resolve(extensionPath, 'manifest.json'))) {
  await new Promise((resolve) => setTimeout(resolve, 100));
}

context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'findcdut-ext-dev-')), {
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
});

page = context.pages()[0] ?? (await context.newPage());
page.on('console', (message) => {
  if (message.type() === 'error') console.error(`[page] ${message.text()}`);
});
page.on('pageerror', (error) => console.error(`[pageerror] ${error.message}`));

await page.goto('https://findcdut.libsp.cn/', { waitUntil: 'domcontentloaded', timeout: 30000 });

let extensionId;
for (let attempt = 0; attempt < 50 && !extensionId; attempt += 1) {
  const worker = context.serviceWorkers()[0];
  if (worker) extensionId = new URL(worker.url()).host;
  if (!extensionId) await page.waitForTimeout(100);
}
if (extensionId) {
  popupPage = await context.newPage();
  await popupPage.goto(`chrome-extension://${extensionId}/popup/popup.html`);
}

console.log('[dev] 调试浏览器已打开，源码变更会自动同步，Ctrl+C 退出');
