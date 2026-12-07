import { chromium } from 'playwright-core';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const dist = path.join(root, 'dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.join(root, 'test-fixtures', 'scan-text');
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
await new Promise((resolve) => server.listen(4181, resolve));

async function extractText(filePath) {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const task = pdfjs.getDocument({ data, useSystemFonts: true, isEvalSupported: false });
  const doc = await task.promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
  }
  await task.destroy();
  return text;
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const base = 'http://localhost:4181';

try {
  // --- Build fixtures -------------------------------------------------------
  const textPdf = await PDFDocument.create();
  const font = await textPdf.embedFont(StandardFonts.Helvetica);
  const paragraph =
    'PDFFit compresses documents locally in the browser. Nothing is uploaded to a server. ' +
    'Text stays selectable when pages are not flattened, and the result panel reports what changed.';
  for (let pageIndex = 0; pageIndex < 60; pageIndex++) {
    const pdfPage = textPdf.addPage([612, 792]);
    pdfPage.drawText(`Chapter ${pageIndex + 1}`, { x: 50, y: 745, size: 20, font });
    for (let line = 0; line < 34; line++) {
      pdfPage.drawText(`${line + 1}. ${paragraph}`, {
        x: 50,
        y: 710 - line * 19,
        size: 9.5,
        font,
        maxWidth: 512,
        lineHeight: 11,
      });
    }
  }
  const textPath = path.join(outDir, 'text.pdf');
  fs.writeFileSync(textPath, await textPdf.save());

  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  const jpegBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 2000;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 1600, 2000);
    gradient.addColorStop(0, '#0f172a');
    gradient.addColorStop(1, '#e2e8f0');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1600, 2000);
    for (let i = 0; i < 9000; i++) {
      context.fillStyle = `rgba(${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)},0.4)`;
      context.beginPath();
      context.arc(Math.random() * 1600, Math.random() * 2000, Math.random() * 12, 0, Math.PI * 2);
      context.fill();
    }
    return canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
  });

  const scannedPdf = await PDFDocument.create();
  const scanImage = await scannedPdf.embedJpg(Buffer.from(jpegBase64, 'base64'));
  for (let pageIndex = 0; pageIndex < 3; pageIndex++) {
    const pdfPage = scannedPdf.addPage([612, 792]);
    pdfPage.drawImage(scanImage, { x: 0, y: 0, width: 612, height: 792 });
  }
  const scannedPath = path.join(outDir, 'scanned.pdf');
  fs.writeFileSync(scannedPath, await scannedPdf.save());

  const textOriginal = await extractText(textPath);
  const scannedOriginal = await extractText(scannedPath);
  console.log(`text.pdf: ${(fs.statSync(textPath).size / 1024).toFixed(1)} KB, ${textOriginal.trim().length} chars of extractable text`);
  console.log(`scanned.pdf: ${(fs.statSync(scannedPath).size / 1024).toFixed(1)} KB, ${scannedOriginal.trim().length} chars of extractable text`);
  console.log('');

  // --- Compress in the app --------------------------------------------------
  async function run(filePath, targetKb) {
    await page.goto(`${base}/`, { waitUntil: 'networkidle' });
    await page.setInputFiles('#file-input', filePath);
    await page.waitForFunction(
      () => !document.getElementById('file-sub')?.textContent?.includes('reading'),
      { timeout: 30000 },
    );
    await page.locator('.chip[data-target="custom"]').click();
    await page.locator('#custom-size').fill(String(targetKb));
    await page.locator('#compress-btn').click();
    await page.locator('#result').waitFor({ state: 'visible', timeout: 600000 });
    const before = await page.locator('#before-size').textContent();
    const after = await page.locator('#after-size').textContent();
    const pill = await page.locator('#quality-pill').textContent();
    const note = await page.locator('#quality-note').textContent();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#download-btn').click();
    const download = await downloadPromise;
    const outPath = path.join(outDir, `result-${path.basename(filePath)}`);
    await download.saveAs(outPath);
    const text = await extractText(outPath);
    return { before, after, pill, note, outPath, text };
  }

  const textSize = fs.statSync(textPath).size;
  const cases = [
    { file: textPath, target: Math.max(10, Math.floor((textSize * 0.9) / 1024)), label: 'text PDF @ 90% of size' },
    { file: textPath, target: 10, label: 'text PDF @ 10 KB (aggressive)' },
    { file: scannedPath, target: 200, label: 'scanned PDF @ 200 KB' },
  ];

  for (const testCase of cases) {
    const result = await run(testCase.file, testCase.target);
    console.log(`--- ${testCase.label} ---`);
    console.log(`  before ${result.before} → after ${result.after}`);
    console.log(`  pill: ${result.pill}`);
    console.log(`  note: ${result.note}`);
    console.log(`  extractable text after: ${result.text.trim().length} chars`);
    const saved = fs.statSync(result.outPath).size;
    console.log(`  downloaded: ${(saved / 1024).toFixed(1)} KB, ${saved <= testCase.target * 1024 ? 'fits target' : 'over target'}`);
    console.log('');
  }
} finally {
  await browser.close();
  server.close();
}
