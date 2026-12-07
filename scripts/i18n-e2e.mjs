import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('test-fixtures', 'screens');
fs.mkdirSync(outDir, { recursive: true });

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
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
await new Promise((resolve) => server.listen(4176, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

const base = 'http://localhost:4176';

try {
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });

  // MPA navigation present
  for (const href of ['about.html', 'privacy.html', 'faq.html']) {
    check((await page.locator(`.site-nav a[href="./${href}"]`).count()) === 1, `nav link ${href}`);
  }
  const languages = await page.locator('#lang-select option').count();
  check(languages === 16, `language options populated (${languages})`);

  // Japanese
  await page.selectOption('#lang-select', 'ja');
  await page.waitForFunction(() => document.documentElement.lang === 'ja', { timeout: 5000 });
  check((await page.locator('h1').textContent())?.includes('PDF'), 'hero translated to Japanese');

  // Urdu RTL
  await page.selectOption('#lang-select', 'ur');
  await page.waitForFunction(() => document.documentElement.dir === 'rtl', { timeout: 5000 });
  check((await page.getAttribute('html', 'dir')) === 'rtl', 'Urdu switches to RTL');

  // Hindi
  await page.locator('#lang-select').selectOption('hi');
  await page.waitForTimeout(200);
  const hindiTitle = await page.locator('h1').innerText();
  check(hindiTitle.includes('फ़िट'), `hero translated to Hindi (${hindiTitle})`);
  check((await page.locator('html').getAttribute('lang')) === 'hi', 'html lang = hi');
  await page.screenshot({ path: path.join(outDir, 'i18n-hi.png') });

  // Arabic + RTL
  await page.locator('#lang-select').selectOption('ar');
  await page.waitForTimeout(200);
  check((await page.locator('html').getAttribute('dir')) === 'rtl', 'Arabic switches to RTL');
  check((await page.locator('.dropzone-title').innerText()).includes('PDF'), 'dropzone translated to Arabic');
  await page.screenshot({ path: path.join(outDir, 'i18n-ar.png') });

  // Persistence
  await page.reload({ waitUntil: 'networkidle' });
  check((await page.locator('#lang-select').inputValue()) === 'ar', 'language persists after reload');
  check((await page.locator('html').getAttribute('dir')) === 'rtl', 'RTL persists after reload');

  // Content page in Arabic, then switch to Chinese
  await page.goto(`${base}/about.html`, { waitUntil: 'networkidle' });
  check((await page.locator('.nav-link.active').innerText()).length > 0, 'active nav item on About page');
  check((await page.title()).includes('PDFFit'), `About title set (${await page.title()})`);
  await page.locator('#lang-select').selectOption('zh');
  await page.waitForTimeout(200);
  check((await page.locator('html').getAttribute('lang')) === 'zh', 'html lang = zh on About page');
  check((await page.locator('.page-title').innerText()).includes('PDFFit'), 'About heading translated to Chinese');
  await page.screenshot({ path: path.join(outDir, 'i18n-about-zh.png') });

  // FAQ page
  await page.goto(`${base}/faq.html`, { waitUntil: 'networkidle' });
  check((await page.locator('.faq-item').count()) === 19, 'FAQ has nineteen items');
  await page.locator('.faq-item').nth(1).locator('summary').click();
  check(await page.locator('.faq-item').nth(1).evaluate((el) => el.open), 'FAQ item expands');

  // Privacy page
  await page.goto(`${base}/privacy.html`, { waitUntil: 'networkidle' });
  check((await page.locator('.prose h2').count()) === 2, 'Privacy page has two sections');

  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ')})`);
  console.log('\nAll i18n/MPA checks passed.');
} finally {
  await browser.close();
  server.close();
}
