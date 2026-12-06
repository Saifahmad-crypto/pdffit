import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function noisyPng(width, height) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  const pixels = crypto.randomBytes(width * height * 3);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    pixels.copy(raw, row + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 1 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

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
  check((await page.locator('.tool-tab').count()) === 6, 'six tool tabs render');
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

  // --- Page manager: advanced per-page levels ---
  const toBytes = (text) => {
    const match = text.match(/([\d.]+)\s*(KB|MB|B)/);
    if (!match) return NaN;
    const value = parseFloat(match[1]);
    return match[2] === 'MB' ? value * 1024 * 1024 : match[2] === 'KB' ? value * 1024 : value;
  };

  await page.setInputFiles('#pages-input', sample);
  await page.waitForFunction(
    () => document.querySelectorAll('#page-grid .page-card').length === 3,
    { timeout: 60000 },
  );
  await page.waitForFunction(
    () => document.getElementById('pages-info')?.textContent?.trim() === '3 pages',
    { timeout: 60000 },
  );
  await page.locator('#pages-advanced-toggle').check();
  await page.locator('#pages-advanced').waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => (document.getElementById('pages-estimate')?.textContent ?? '').includes('~'),
    { timeout: 60000 },
  );
  const lightEstimate = await page.locator('#pages-estimate').textContent();
  console.log('light estimate:', lightEstimate);

  await page.locator('#page-grid .page-card').first().click();
  check(
    (await page.locator('#pages-selected-info').textContent()) === '1 selected',
    'page selection works in advanced mode',
  );
  await page.locator('#pages-level-chips .chip[data-level="strong"]').click();
  check(
    (await page.locator('#page-grid .page-card').first().locator('.page-level-badge').textContent()) === 'S',
    'assigned level badge shows on the page',
  );

  const lightBytes = toBytes(lightEstimate);
  await page.locator('#pages-default-level').selectOption('extreme');
  await page.waitForFunction(
    (limit) => {
      const text = document.getElementById('pages-estimate')?.textContent ?? '';
      if (!text.includes('~') || text.includes('Estimating')) return false;
      const match = text.match(/([\d.]+)\s*(KB|MB|B)/);
      if (!match) return false;
      const value = parseFloat(match[1]);
      const bytes = match[2] === 'MB' ? value * 1024 * 1024 : match[2] === 'KB' ? value * 1024 : value;
      return bytes < limit;
    },
    lightBytes * 0.6,
    { timeout: 180000 },
  );
  const extremeEstimate = await page.locator('#pages-estimate').textContent();
  console.log('extreme estimate:', extremeEstimate);
  check(
    toBytes(extremeEstimate) < lightBytes,
    'estimate updates when the default level changes',
  );

  await page.locator('#pages-save').click();
  await page.locator('#pages-result:not(.hidden)').waitFor({ timeout: 300000 });
  const advancedInfo = await page.locator('#pages-result-info').textContent();
  const advancedDownload = page.waitForEvent('download');
  await page.locator('#pages-download').click();
  const advancedPath = path.join(outDir, 'advanced-pages.pdf');
  await (await advancedDownload).saveAs(advancedPath);
  const advancedDoc = await PDFDocument.load(fs.readFileSync(advancedPath));
  check(advancedDoc.getPageCount() === 3, `advanced save keeps 3 pages (${advancedDoc.getPageCount()})`);
  check(
    fs.statSync(advancedPath).size < fs.statSync(sample).size,
    `advanced save is smaller than the original (${advancedInfo})`,
  );

  await page.screenshot({ path: path.join(outDir, '08-pages-tool.png'), fullPage: true });

  // --- Images to PDF ---
  const noisePath = path.join(root, 'test-fixtures', 'noise.png');
  fs.writeFileSync(noisePath, noisyPng(900, 1200));
  const iconPath = path.join(root, 'public', 'icon-512.png');

  await page.locator('#tab-img2pdf').click();
  await page.setInputFiles('#imgpdf-input', [iconPath, noisePath]);
  await page.waitForFunction(
    () => document.querySelectorAll('#imgpdf-list .merge-item').length === 2,
  );
  check(true, 'two images listed');
  await page.locator('#imgpdf-page-size').selectOption('a4');
  await page.locator('#imgpdf-margin').fill('10');
  await page.locator('#imgpdf-btn').click();
  await page.locator('#imgpdf-result:not(.hidden)').waitFor({ timeout: 60000 });
  const imgPdfDownload = page.waitForEvent('download');
  await page.locator('#imgpdf-download').click();
  const imgPdfPath = path.join(outDir, 'images.pdf');
  await (await imgPdfDownload).saveAs(imgPdfPath);
  const imgPdfBytes = fs.readFileSync(imgPdfPath);
  const imgPdf = await PDFDocument.load(imgPdfBytes);
  check(imgPdf.getPageCount() === 2, `images PDF has 2 pages (${imgPdf.getPageCount()})`);
  const { width, height } = imgPdf.getPage(0).getSize();
  check(
    Math.abs(Math.min(width, height) - 595.28) < 1 && Math.abs(Math.max(width, height) - 841.89) < 1,
    `A4 page size (${Math.round(width)}x${Math.round(height)})`,
  );

  await page.locator('#imgpdf-chips .chip[data-target="204800"]').click();
  await page.locator('#imgpdf-compress-btn').click();
  await page.waitForFunction(
    () => (document.getElementById('imgpdf-compress-note')?.textContent?.length ?? 0) > 0,
    { timeout: 300000 },
  );
  console.log('compress note:', await page.locator('#imgpdf-compress-note').textContent());
  const compressedDownload = page.waitForEvent('download');
  await page.locator('#imgpdf-download').click();
  const compressedPath = path.join(outDir, 'images-compressed.pdf');
  await (await compressedDownload).saveAs(compressedPath);
  const compressedBytes = fs.readFileSync(compressedPath);
  await PDFDocument.load(compressedBytes);
  check(
    compressedBytes.length < imgPdfBytes.length,
    `compressed result is smaller (${imgPdfBytes.length} -> ${compressedBytes.length})`,
  );

  // --- PDF to images ---
  await page.locator('#tab-pdf2img').click();
  await page.setInputFiles('#pdf2img-input', sample);
  await page.locator('#pdf2img-file:not(.hidden)').waitFor({ timeout: 30000 });
  await page.locator('#pdf2img-format').selectOption('png');
  await page.locator('#pdf2img-dpi').selectOption('72');
  await page.locator('#pdf2img-btn').click();
  await page.waitForFunction(
    () => document.querySelectorAll('#pdf2img-list .image-card').length === 3,
    { timeout: 120000 },
  );
  check(true, 'three page images exported');

  const imgZipDownload = page.waitForEvent('download');
  await page.locator('#pdf2img-zip').click();
  const imgZipPath = path.join(outDir, 'pages-images.zip');
  await (await imgZipDownload).saveAs(imgZipPath);
  const imgZip = await JSZip.loadAsync(fs.readFileSync(imgZipPath));
  check(Object.keys(imgZip.files).length === 3, 'PDF-to-image ZIP contains 3 files');

  const firstImageDownload = page.waitForEvent('download');
  await page.locator('#pdf2img-list .image-card').first().locator('button').click();
  const firstImage = await firstImageDownload;
  check(firstImage.suggestedFilename().endsWith('.png'), `page image name (${firstImage.suggestedFilename()})`);

  await page.screenshot({ path: path.join(outDir, '09-image-tools.png'), fullPage: true });

  // --- Image compressor ---
  await page.locator('#tab-imgcompress').click();
  await page.setInputFiles('#imgc-input', [iconPath, noisePath]);
  await page.waitForFunction(
    () => document.querySelectorAll('#imgc-list .imgc-item').length === 2,
  );
  check((await page.locator('#imgc-chips .chip').count()) === 5, 'five image target presets');
  await page.locator('#imgc-chips .chip[data-target="20480"]').click();
  await page.locator('#imgc-btn').click();
  await page.waitForFunction(
    () => {
      const statuses = [...document.querySelectorAll('#imgc-list .batch-status')].map(
        (element) => element.textContent ?? '',
      );
      return statuses.length === 2 && statuses.every((text) => !/Compressing|Queued/.test(text));
    },
    { timeout: 300000 },
  );
  const imageStatuses = await page.locator('#imgc-list .batch-status').allTextContents();
  console.log('image compressor statuses:', imageStatuses);
  check(
    imageStatuses.every((text) => text === 'Done.' || text === 'Target not reached'),
    'each image finished or warned about the target',
  );
  const imageSizes = await page.locator('#imgc-list .imgc-meta span:last-child').allTextContents();
  console.log('image compressor sizes:', imageSizes);
  check(imageSizes.every((text) => text.includes('→')), 'image rows show before → after sizes');
  const firstKb = Number((imageSizes[0].match(/→\s*([\d.]+)\s*KB/) ?? [])[1]);
  check(firstKb > 0 && firstKb <= 20.5, `smooth image fits 20 KB (${imageSizes[0]})`);
  check(await page.locator('#imgc-preview').isVisible(), 'before/after preview is shown');

  const jpgDownload = page.waitForEvent('download');
  await page.locator('#imgc-list .imgc-item').first().locator('button').first().click();
  const jpg = await jpgDownload;
  const jpgPath = path.join(outDir, 'compressed-image.jpg');
  await jpg.saveAs(jpgPath);
  const jpgBytes = fs.readFileSync(jpgPath);
  check(jpgBytes[0] === 0xff && jpgBytes[1] === 0xd8, 'downloaded image is a JPEG');
  check(jpg.suggestedFilename().endsWith('.jpg'), `JPEG name (${jpg.suggestedFilename()})`);

  const jpgZipDownload = page.waitForEvent('download');
  await page.locator('#imgc-zip').click();
  const jpgZipPath = path.join(outDir, 'compressed-images.zip');
  await (await jpgZipDownload).saveAs(jpgZipPath);
  const jpgZip = await JSZip.loadAsync(fs.readFileSync(jpgZipPath));
  check(Object.keys(jpgZip.files).length === 2, 'image compressor ZIP has 2 files');

  await page.locator('#imgc-chips .chip[data-target="custom"]').click();
  check(await page.locator('#imgc-custom').isVisible(), 'custom target input is revealed');

  // An impossible target must warn but still offer the smallest result.
  await page.locator('#imgc-custom-size').fill('1');
  await page.setInputFiles('#imgc-input', noisePath);
  await page.waitForFunction(
    () => document.querySelectorAll('#imgc-list .imgc-item').length === 3,
  );
  await page.locator('#imgc-btn').click();
  await page.waitForFunction(
    () => {
      const status = document.querySelectorAll('#imgc-list .batch-status')[2]?.textContent ?? '';
      return status.length > 0 && !/Compressing|Queued/.test(status);
    },
    { timeout: 300000 },
  );
  const warnStatus = await page.locator('#imgc-list .batch-status').nth(2).textContent();
  check(warnStatus === 'Target not reached', `impossible target is reported (${warnStatus})`);
  check(
    await page.locator('#imgc-list .imgc-item').nth(2).locator('button').first().isEnabled(),
    'smallest result is still downloadable after a miss',
  );

  await page.screenshot({ path: path.join(outDir, '10-image-compressor.png'), fullPage: true });
  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ')})`);
  console.log('\nAll tool checks passed.');
} finally {
  await browser.close();
  server.close();
}
