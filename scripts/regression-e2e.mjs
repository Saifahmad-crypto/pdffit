import { chromium } from 'playwright-core';
import { PDFDocument } from '@cantoo/pdf-lib';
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

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

const toBytes = (text) => {
  if (!text) return 0;
  const match = text.replace(/\u00a0/g, ' ').match(/([\d.]+)\s*(KB|MB|B)/i);
  if (!match) return 0;
  const value = Number(match[1]);
  const unit = match[2].toUpperCase();
  if (unit === 'MB') return value * 1024 * 1024;
  if (unit === 'KB') return value * 1024;
  return value;
};

const sample = path.join(fixtures, 'sample.pdf');
if (!fs.existsSync(sample)) {
  throw new Error('Missing test-fixtures/sample.pdf. Run: npm run fixture');
}

// Build a 12-page document so the sample-based search path is exercised.
const source = await PDFDocument.load(fs.readFileSync(sample));
const multi = await PDFDocument.create();
for (let copy = 0; copy < 4; copy++) {
  const pages = await multi.copyPages(source, source.getPageIndices());
  for (const page of pages) multi.addPage(page);
}
const multiPath = path.join(fixtures, 'regression-multi.pdf');
fs.writeFileSync(multiPath, await multi.save());

await new Promise((resolve) => server.listen(4182, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const waitForReady = async () => {
  await page.waitForFunction(
    () => {
      const button = document.querySelector('#compress-btn');
      return button instanceof HTMLButtonElement && !button.disabled;
    },
    { timeout: 120000 },
  );
};

const runCompression = async (targetChip) => {
  await page.locator(`.chip[data-target="${targetChip}"]`).click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
};

try {
  await page.goto('http://localhost:4182/', { waitUntil: 'networkidle' });

  // 1. Sample-based search on a document larger than the sample set.
  await page.setInputFiles('#file-input', multiPath);
  await waitForReady();
  await runCompression(1048576);

  const firstAfter = toBytes(await page.locator('#after-size').textContent());
  const firstPill = await page.locator('#quality-pill').textContent();
  check(firstAfter > 0 && firstAfter <= 1048576, `12-page search fits 1 MB (${firstAfter} bytes)`);
  check(Boolean(firstPill?.trim()), '12-page search reports a quality pill');

  // 2. Reuse the worker and re-read the source after its buffer was transferred.
  await page.locator('#again-btn').click();
  await runCompression(512000);
  const secondAfter = toBytes(await page.locator('#after-size').textContent());
  check(secondAfter > 0 && secondAfter <= 512000, `second run fits 500 KB (${secondAfter} bytes)`);

  // 3. Cancel terminates the worker; a later run must recreate it.
  await page.locator('#again-btn').click();
  await page.locator('.chip[data-target="102400"]').click();
  await page.locator('#compress-btn').click();
  await page.locator('#cancel-btn').waitFor({ state: 'visible', timeout: 60000 });
  await page.locator('#cancel-btn').click();
  await page.locator('#workspace').waitFor({ state: 'hidden', timeout: 30000 });
  check(true, 'cancel stops the batch-capable compression flow');

  await page.setInputFiles('#file-input', multiPath);
  await waitForReady();
  await runCompression(1048576);
  const afterCancel = toBytes(await page.locator('#after-size').textContent());
  check(
    afterCancel > 0 && afterCancel <= 1048576,
    `a new worker handles the run after cancel (${afterCancel} bytes)`,
  );

  // 4. Impossible targets must report the real best settings, not a search bound.
  await page.setInputFiles('#file-input', sample);
  await waitForReady();
  await page.locator('.chip[data-target="custom"]').click();
  await page.locator('#custom-size').fill('10');
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });

  const missVisible = await page.locator('#result-miss').isVisible();
  check(missVisible, 'impossible target shows the smallest-version summary');
  const settings = (await page.locator('#smallest-settings').textContent()) ?? '';
  const qualityMatch = settings.match(/quality\s+(\d+)%/i);
  const dpiMatch = settings.match(/(\d+)\s*DPI/i);
  check(Boolean(dpiMatch), 'smallest result reports an actual DPI');
  check(Boolean(qualityMatch), 'smallest result reports an actual JPEG quality');
  const reportedQuality = qualityMatch ? Number(qualityMatch[1]) : 0;
  check(
    reportedQuality >= 42 && reportedQuality <= 90,
    `reported quality is within the real search range (${reportedQuality}%)`,
  );

  const shownBytes = toBytes(await page.locator('#smallest-size').textContent());
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-btn').click();
  const download = await downloadPromise;
  const saved = path.join(fixtures, 'regression-smallest.pdf');
  await download.saveAs(saved);
  const downloadedBytes = fs.statSync(saved).size;
  check(downloadedBytes > 0, `smallest version downloads (${downloadedBytes} bytes)`);
  check(
    shownBytes > 0 && Math.abs(downloadedBytes - shownBytes) <= 2 * 1024,
    `reported smallest size matches the download (${shownBytes} vs ${downloadedBytes})`,
  );

  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ')})`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

console.log('\nAll regression checks passed.');
