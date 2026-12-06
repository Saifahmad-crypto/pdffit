import { chromium } from 'playwright-core';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const chrome = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html');
  }
  res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4179, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

const consoleErrors = [];
const requestedOrigins = new Set();
page.on('request', (request) => requestedOrigins.add(new URL(request.url()).origin));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

try {
  await page.goto('http://localhost:4179/tools.html', { waitUntil: 'networkidle' });
  check(await page.locator('.tool-tabs').isVisible(), 'tool tabs renders');
  check(await page.locator('.tool-panel').count() === 6, 'six tool panels visible');
  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join('; ')})`);
  await page.locator('.nav-dropdown-trigger').click();
  check(await page.locator('.nav-dropdown-menu.show').isVisible(), 'tools dropdown opens');
  await page.locator('.nav-dropdown-item[href="./tools.html#imgcompress"]').click();
  check(await page.locator('#tool-imgcompress').isVisible(), 'hash navigation switches to image compressor');
  await page.screenshot({ path: path.join(root, 'scripts', 'screenshots', '07-tools.png'), fullPage: true });
} finally {
  await browser.close();
  server.close();
}

console.log('\nAll tool checks passed.');
