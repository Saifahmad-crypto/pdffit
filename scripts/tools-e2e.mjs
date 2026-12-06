import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const dist = path.join(root, 'dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sample = path.join(root, 'test-fixtures', 'sample.pdf');
const outDir = path.join(root, 'test-fixtures', 'screens');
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
  '.xml': 'application/xml',
  '.txt': 'text/plain',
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

const base = 'http://localhost:4179';

try {
  await page.goto(`${base}/tools.html`, { waitUntil: 'networkidle' });
  check((await page.locator('.tool-tab').count()) === 3, 'three tool tabs render');
  await page.screenshot({ path: path.join(outDir, '07-tools.png'), fullPage: true });

  // --- Merge ---
  await page.setInputFiles('#merge-input', [sample, sample]);
  await page.waitForFunction(
    () => document.querySelectorAll('#merge-list .merge-item').length === 2,
  );
  check(await page.locator('#merge-btn').isEnabled(), 'merge enabled with two PDFs');
  const mergeDownload = page.waitForEvent('download');
  await page.locator('#merge-btn').click();
  await page.locator('#merge-result:not(.hidden)').waitFor({ timeout: 60000 });
  await page.locator('#merge-download').click();
  const mergedPath = path.join(outDir, 'merged.pdf');
  await (await mergeDownload).saveAs(mergedPath);
  const merged = await PDFDocument.load(fs.readFileSync(mergedPath));
  check(merged.getPageCount() === 6, `merged PDF has 6 pages (${merged.getPageCount()})`);

  // --- Split ---
  await page.locator('#tab-split').click();
  await page.setInputFiles('#split-input', sample);
  await page.locator('#split-file:not(.hidden)').waitFor({ timeout: 30000 });
  check((await page.locator('#split-file-pages').textContent())?.includes('3'), 'split shows 3 pages');
  await page.locator('input[name="split-mode"][value="every"]').check();
  await page.locator('#split-every').fill('2');
  await page.locator('#split-btn').click();
  await page.locator('#split-results:not(.hidden)').waitFor({ timeout: 60000 });
  check((await page.locator('#split-list .merge-item').count()) === 2, 'split produced 2 parts');
  const partDownload = page.waitForEvent('download');
  await page.locator('#split-list .merge-item').first().locator('button').click();
  const partPath = path.join(outDir, 'split-part.pdf');
  await (await partDownload).saveAs(partPath);
  const part = await PDFDocument.load(fs.readFileSync(partPath));
  check(part.getPageCount() === 2, `first split part has 2 pages (${part.getPageCount()})`);

  const zipDownload = page.waitForEvent('download');
  await page.locator('#split-zip').click();
  const zipPath = path.join(outDir, 'split.zip');
  await (await zipDownload).saveAs(zipPath);
  const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
  check(Object.keys(zip.files).length === 2, 'split ZIP contains 2 files');

  // --- Page manager ---
  await page.locator('#tab-pages').click();
  await page.setInputFiles('#pages-input', sample);
  await page.waitForFunction(
    () => document.querySelectorAll('#page-grid .page-card').length === 3,
    { timeout: 60000 },
  );
  await page.waitForFunction(
    () => document.getElementById('pages-info')?.textContent?.trim() === '3 pages',
    { timeout: 60000 },
  );
  check(true, 'three page thumbnails rendered');

  await page.locator('#page-grid .page-card').first().getByRole('button', { name: 'Rotate 90°' }).click();
  await page.locator('#page-grid .page-card').nth(1).getByRole('button', { name: 'Delete page' }).click();
  check((await page.locator('#page-grid .page-card').count()) === 2, 'page deleted');
  await page.locator('#page-grid .page-card').nth(1).getByRole('button', { name: 'Move back' }).click();
  await page.locator('#pages-save').click();
  await page.locator('#pages-result:not(.hidden)').waitFor({ timeout: 60000 });
  const editedDownload = page.waitForEvent('download');
  await page.locator('#pages-download').click();
  const editedPath = path.join(outDir, 'edited.pdf');
  await (await editedDownload).saveAs(editedPath);
  const edited = await PDFDocument.load(fs.readFileSync(editedPath));
  check(edited.getPageCount() === 2, `edited PDF has 2 pages (${edited.getPageCount()})`);
  check(edited.getPage(1).getRotation().angle === 90, 'rotated page kept its 90° rotation');

  await page.screenshot({ path: path.join(outDir, '08-pages-tool.png'), fullPage: true });
  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ')})`);
  console.log('\nAll tool checks passed.');
} finally {
  await browser.close();
  server.close();
}
