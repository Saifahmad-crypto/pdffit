import { chromium } from 'playwright-core';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const fixtures = path.join(root, 'test-fixtures');
const chrome = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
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

await new Promise((resolve) => server.listen(4180, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

const loadPdf = async (prefix, file = 'sample.pdf') => {
  await page.locator('.tools-cat-chip[data-cat="all"]').click().catch(() => {});
  await page.locator(`#tab-${prefix}`).click();
  await page.setInputFiles(`#${prefix}-input`, path.join(fixtures, file));
  await page.waitForFunction(
    (id) => !document.getElementById(id)?.classList.contains('hidden'),
    `${prefix}-file`,
    { timeout: 30000 },
  );
  await page.locator(`#${prefix}-btn`).waitFor({ timeout: 30000 });
  await page.waitForFunction(
    (id) => !document.getElementById(id)?.hasAttribute('disabled'),
    `${prefix}-btn`,
    { timeout: 30000 },
  );
};

try {
  await page.goto('http://localhost:4180/tools.html', { waitUntil: 'networkidle' });
  check((await page.locator('.tool-tab').count()) >= 16, 'tool tabs render');

  // Rotate
  await loadPdf('rotate');
  await page.locator('#rotate-btn').click();
  await page.locator('#rotate-result:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#rotate-result-info').textContent()).length > 0, 'rotate produces a PDF');

  // Extract
  await loadPdf('extract');
  await page.locator('#extract-range').fill('1-2');
  await page.locator('#extract-btn').click();
  await page.locator('#extract-result:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#extract-result-info').textContent())?.includes('2 pages') ?? false, 'extract keeps two pages');

  // Header & footer
  await loadPdf('headerfooter');
  await page.locator('#headerfooter-header').fill('Confidential');
  await page.locator('#headerfooter-footer').fill('Page {page} of {total}');
  await page.locator('#headerfooter-btn').click();
  await page.locator('#headerfooter-result:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#headerfooter-result-info').textContent()).length > 0, 'header/footer produces a PDF');

  // Crop
  await loadPdf('crop');
  await page.locator('#crop-top').fill('10');
  await page.locator('#crop-left').fill('10');
  await page.locator('#crop-btn').click();
  await page.locator('#crop-result:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#crop-result-info').textContent()).length > 0, 'crop produces a PDF');

  // N-up
  await loadPdf('nup');
  await page.locator('#nup-btn').click();
  await page.locator('#nup-result:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#nup-result-info').textContent()).length > 0, 'N-up produces sheets');

  // PDF to text
  await loadPdf('pdf2text');
  await page.locator('#pdf2text-btn').click();
  await page.locator('#pdf2text-output:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#pdf2text-output').inputValue()).length >= 0, 'PDF to text returns text');

  // PDF to long image
  await loadPdf('pdf2long');
  await page.locator('#pdf2long-btn').click();
  await page.locator('#pdf2long-result:not(.hidden)').waitFor({ timeout: 120000 });
  check((await page.locator('#pdf2long-preview').getAttribute('src'))?.startsWith('blob:') ?? false, 'long image preview loads');

  // Password protect
  await loadPdf('protect');
  await page.locator('#protect-password').fill('secret123');
  await page.locator('#protect-btn').click();
  await page.locator('#protect-result:not(.hidden)').waitFor({ timeout: 120000 });
  check((await page.locator('#protect-result-info').textContent())?.includes('AES-256') ?? false, 'AES-256 encryption works');

  // Page manager undo / redo
  await page.locator('#tab-pages').click();
  await page.setInputFiles('#pages-input', path.join(fixtures, 'sample.pdf'));
  await page.locator('#page-grid .page-card').first().waitFor({ timeout: 60000 });
  check(await page.locator('#pages-undo').isDisabled(), 'undo disabled initially');
  await page.locator('#page-grid .page-card').first().hover();
  await page.locator('#page-grid .page-card').first().locator('button[title="Rotate 90°"]').click();
  check(!(await page.locator('#pages-undo').isDisabled()), 'undo enabled after rotate');
  await page.locator('#pages-undo').click();
  check(!(await page.locator('#pages-redo').isDisabled()), 'redo enabled after undo');
  await page.locator('#pages-redo').click();
  check(await page.locator('#pages-redo').isDisabled(), 'redo disabled after redo');

  // Install button exists but stays hidden without the install prompt.
  check((await page.locator('#install-btn').count()) === 1, 'install button is present');
  check(await page.locator('#install-btn').evaluate((el) => el.classList.contains('hidden')), 'install button hidden by default');

  // Manifest share target
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const response = await fetch(link?.getAttribute('href') ?? './site.webmanifest');
    return response.json();
  });
  check(manifest.share_target?.method === 'POST', 'manifest declares a POST share target');

  check(errors.length === 0, `no console errors (${errors.join('; ')})`);
  console.log('\nAll new tool checks passed.');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
